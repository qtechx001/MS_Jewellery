const assert = require('node:assert/strict');
const test = require('node:test');
const { pool } = require('../src/config/db');
const {
  getBillingCustomer,
  getBillingPaymentHistory,
  mapSelectedProducts,
  normalizeBilling,
  normalizeBillingCustomerImport,
  normalizeBillingFollowUp,
  postBillingCustomersImport
} = require('../src/controllers/billingController');

test('billing customer lookup includes outstanding bills and total balance', async () => {
  const originalExecute = pool.execute;
  pool.execute = async (query, values) => {
    if (query.includes('FROM users')) {
      return [[{
        user_id: 24,
        name: 'Existing Customer',
        phone: '9876543210',
        alternate_phone: '9123456789',
        email: 'customer@example.com',
        address: '12 Gold Street',
        role: 'user',
        status: 'Active'
      }]];
    }

    assert.match(query, /FROM billings b/);
    assert.ok(values.includes(24));
    return [[
      { invoice_no: 'MS-20261207-009', balance_due: '1000.25', created_at: '2026-12-07 10:00:00' },
      { invoice_no: 'MS-20261206-008', balance_due: '500.00', created_at: '2026-12-06 10:00:00' }
    ]];
  };

  try {
    const response = { json(body) { this.body = body; return this; } };
    let forwardedError;
    await getBillingCustomer(
      { query: { phone: '9876543210' } },
      response,
      (error) => { forwardedError = error; }
    );

    assert.equal(forwardedError, undefined);
    assert.equal(response.body.customer.name, 'Existing Customer');
    assert.equal(response.body.customer.alternate_phone, '9123456789');
    assert.equal(response.body.outstanding_balance, 1500.25);
    assert.deepEqual(response.body.due_bills.map((bill) => bill.invoice_no), [
      'MS-20261207-009',
      'MS-20261206-008'
    ]);
  } finally {
    pool.execute = originalExecute;
  }
});

test('returns the saved payment history for a bill', async () => {
  const originalExecute = pool.execute;
  pool.execute = async (query) => {
    if (query.includes('SELECT id, total_amount, initial_paid_amount')) {
      return [[{
        id: 42,
        total_amount: 150000,
        initial_paid_amount: 50000,
        payment_method: 'Cash',
        created_at: '2026-12-01 09:00:00'
      }]];
    }
    if (query.includes('FROM billing_payments')) {
      return [[{
        id: 3,
        payment_kind: 'PAYMENT',
        amount: '25000.00',
        payment_method: 'UPI',
        payment_date: '2026-12-02',
        created_at: '2026-12-02 10:00:00'
      }]];
    }
    throw new Error(`Unexpected payment history query: ${query}`);
  };

  try {
    const response = {
      status(statusCode) { this.statusCode = statusCode; return this; },
      json(body) { this.body = body; return this; }
    };
    let forwardedError;
    await getBillingPaymentHistory(
      { params: { id: '42' } },
      response,
      (error) => { forwardedError = error; }
    );
    assert.equal(forwardedError, undefined);
    assert.equal(response.body[0].balance_after, 100000);
    assert.equal(response.body[1].balance_after, 75000);
  } finally {
    pool.execute = originalExecute;
  }
});

test('validates customer imports and rejects duplicate phone numbers', () => {
  const valid = normalizeBillingCustomerImport([{
    name: 'Customer One',
    phone: '+91 98765 43210',
    alternate_phone: '98765 11111',
    email: 'ONE@example.com',
    address: '12 Gold Street'
  }]);
  assert.equal(valid.error, undefined);
  assert.deepEqual(valid.customers, [{
    name: 'Customer One',
    phone: '+91 98765 43210',
    alternate_phone: '98765 11111',
    email: 'one@example.com',
    address: '12 Gold Street'
  }]);

  const duplicate = normalizeBillingCustomerImport([
    { name: 'Customer One', phone: '9876543210' },
    { name: 'Customer Two', phone: '+91 98765 43210' }
  ]);
  assert.match(duplicate.error, /appears more than once/);
  const invalidAlternatePhone = normalizeBillingCustomerImport([{
    name: 'Customer One',
    phone: '9876543210',
    alternate_phone: 'bad-number'
  }]);
  assert.match(invalidAlternatePhone.error, /valid alternate mobile number/);
});

test('imports customer profiles and reports created, updated, skipped, and omitted-email counts', async () => {
  const originalGetConnection = pool.getConnection;
  const statements = [];
  let committed = false;
  pool.getConnection = async () => ({
    beginTransaction: async () => {},
    execute: async (query, values) => {
      statements.push({ query, values });
      if (query.includes('SELECT user_id, name, phone, alternate_phone, email, address, role, status')) return [[]];
      if (query.includes('SELECT user_id FROM users WHERE email = ? LIMIT 1')) return [[]];
      if (query.includes('INSERT INTO users')) return [{ insertId: 25 }];
      throw new Error(`Unexpected customer import query: ${query}`);
    },
    commit: async () => { committed = true; },
    rollback: async () => {},
    release: () => {}
  });

  try {
    const response = { json(body) { this.body = body; return this; } };
    let forwardedError;
    await postBillingCustomersImport({
      body: {
        customers: [{
          name: 'New Customer',
          phone: '9876543210',
          email: 'new@example.com',
          address: 'Market road'
        }]
      }
    }, response, (error) => { forwardedError = error; });

    assert.equal(forwardedError, undefined);
    assert.equal(committed, true);
    assert.deepEqual(response.body, {
      created_count: 1,
      updated_count: 0,
      skipped_count: 0,
      email_omitted_count: 0
    });
    assert.equal(statements.filter(({ query }) => query.includes('INSERT INTO users')).length, 1);
  } finally {
    pool.getConnection = originalGetConnection;
  }
});

const billingInput = (overrides = {}) => ({
  customers: [{
    name: 'A Customer',
    phone: '9876543210',
    email: 'a@example.com',
    address: '12 Gold Street'
  }],
  products: [
    { product_name: 'Gold chain', category: 'Chain', purity: '22K', price: 10000 },
    { product_name: 'Gold ring', category: 'Ring', purity: '18K', price: 5000 }
  ],
  exchanges: [],
  payment_type: 'FULL_PAYMENT',
  ...overrides
});

const currentRates = {
  rates: [
    { metal_type: 'Gold', purity: '916', rate_per_gram: 1000, rate_per_unit: 1000, rate_unit: 'gram' },
    { metal_type: 'Silver', purity: '999', rate_per_gram: 80, rate_per_unit: 80, rate_unit: 'gram' }
  ]
};
const exchangeItem = (overrides = {}) => ({
  product_name: 'Old chain',
  category: 'Chain',
  metal_type: 'Gold',
  purity: '22K',
  weight: 4,
  wastage_weight: 2,
  credit_amount: 2000,
  ...overrides
});

test('normalizes valid billing follow-up date, time, and note', () => {
  const result = normalizeBillingFollowUp({
    follow_up_date: '2026-10-21',
    follow_up_time: '10:30',
    note: '  Call the customer  '
  });
  assert.equal(result.error, undefined);
  assert.deepEqual(result.followUp, {
    follow_up_date: '2026-10-21',
    follow_up_time: '10:30',
    note: 'Call the customer'
  });
});

test('rejects invalid billing follow-up date, time, and note', () => {
  assert.match(normalizeBillingFollowUp({ follow_up_date: '2026-02-30' }).error, /valid follow-up date/i);
  assert.match(normalizeBillingFollowUp({ follow_up_date: '2026-10-21', follow_up_time: '25:00' }).error, /valid follow-up time/i);
  assert.match(normalizeBillingFollowUp({ follow_up_date: '2026-10-21', note: 'x'.repeat(1001) }).error, /1000 characters/i);
});

test('defaults GST to 0% for full-payment billing totals', () => {
  const result = normalizeBilling(billingInput());
  assert.equal(result.error, undefined);
  assert.equal(result.billing.sub_total, 15000);
  assert.equal(result.billing.gst_amount, 0);
  assert.equal(result.billing.total_amount, 15000);
  assert.equal(result.billing.payment_method, 'Cash');
  assert.equal(Object.hasOwn(result.billing, 'manual_bill_no'), false);
});

test('accepts a trimmed unique manual bill number and rejects invalid values', () => {
  const result = normalizeBilling(billingInput({ manual_bill_no: '  SHOP-2026-001  ' }));
  assert.equal(result.error, undefined);
  assert.equal(result.billing.manual_bill_no, 'SHOP-2026-001');
  assert.equal(normalizeBilling(billingInput({ manual_bill_no: null })).billing.manual_bill_no, null);

  const invalid = normalizeBilling(billingInput({ manual_bill_no: 'x'.repeat(101) }));
  assert.match(invalid.error, /manual bill no\. must be 100 characters or fewer/i);
  assert.match(normalizeBilling(billingInput({ manual_bill_no: 123 })).error, /manual bill no\. must be text/i);
});

test('stores a valid payment method and rejects unsupported methods', () => {
  const result = normalizeBilling(billingInput({ payment_method: 'UPI' }));
  assert.equal(result.error, undefined);
  assert.equal(result.billing.payment_method, 'UPI');
  assert.match(normalizeBilling(billingInput({ payment_method: 'Crypto' })).error, /payment method/i);
});

test('preserves each customer address in the saved billing payload', () => {
  const result = normalizeBilling(billingInput());
  assert.equal(result.billing.customers[0].address, '12 Gold Street');
});

test('preserves an optional alternate mobile and rejects invalid values', () => {
  const result = normalizeBilling(billingInput({
    customers: [{
      name: 'A Customer',
      phone: '9876543210',
      alternate_phone: '+91 91234 56789',
      email: 'a@example.com',
      address: '12 Gold Street'
    }]
  }));
  assert.equal(result.billing.customers[0].alternate_phone, '+91 91234 56789');

  const invalid = normalizeBilling(billingInput({
    customers: [{
      name: 'A Customer',
      phone: '9876543210',
      alternate_phone: 'not a phone',
      email: 'a@example.com',
      address: '12 Gold Street'
    }]
  }));
  assert.match(invalid.error, /alternate phone is invalid/i);
});

test('resolves manual billing names from the bilingual product-name catalog', () => {
  const result = mapSelectedProducts([{
    manual_entry: true,
    product_name_id: 7,
    product_name: 'Forged name',
    product_name_ta: 'தவறான பெயர்',
    category: 'Necklace',
    metal_type: 'Gold',
    purity: '22K',
    gross_weight: 10,
    stone_weight: 1,
    net_gold_weight: 9,
    making_charge: 5,
    wastage: 2,
    rate_per_gram: 1000
  }], [], new Map([[7, {
    id: 7,
    name_en: 'Gold Necklace',
    name_ta: 'தங்க நெக்லஸ்',
    status: 'Active'
  }]]), { requireProductNameId: true, requireActiveProductNames: true });

  assert.equal(result.error, undefined);
  assert.equal(result.products[0].product_name, 'Gold Necklace');
  assert.equal(result.products[0].product_name_ta, 'தங்க நெக்லஸ்');
  assert.equal(result.products[0].product_name_id, 7);
});

test('requires a phone number for every bill customer', () => {
  const input = billingInput();
  input.customers[0].phone = '';
  assert.match(normalizeBilling(input).error, /customers 1 phone is required/i);
});

test('calculates GST on products before applying exchange credit', () => {
  const result = normalizeBilling(billingInput({
    payment_type: 'EXCHANGE_GOLD',
    gst_rate: 3,
    exchanges: [exchangeItem()]
  }), currentRates);
  assert.equal(result.error, undefined);
  assert.equal(result.billing.sub_total, 15000);
  assert.equal(result.billing.exchanges[0].metal_type, 'Gold');
  assert.equal(result.billing.exchanges[0].weight, 4);
  assert.equal(result.billing.exchanges[0].wastage_weight, 2);
  assert.equal(result.billing.exchanges[0].net_weight, 2);
  assert.equal(result.billing.exchanges[0].credit_amount, 2000);
  assert.equal(result.billing.gst_amount, 450);
  assert.equal(result.billing.total_amount, 13450);
});

test('rejects wastage above exchange weight', () => {
  const invalid = normalizeBilling(billingInput({
    payment_type: 'EXCHANGE_GOLD',
    exchanges: [exchangeItem({ weight: 2, wastage_weight: 3 })]
  }), currentRates);
  assert.match(invalid.error, /wastage weight cannot exceed/i);
});

test('generates an exchange item name when none is provided', () => {
  const unnamedItem = exchangeItem({ product_name: '' });
  const result = normalizeBilling(billingInput({
    payment_type: 'EXCHANGE_GOLD',
    exchanges: [unnamedItem]
  }), currentRates);
  assert.equal(result.error, undefined);
  assert.equal(result.billing.exchanges[0].product_name, 'Gold 22K exchange item');
});

test('accepts a custom exchange product name without a category and preserves its Tamil name', () => {
  const result = normalizeBilling(billingInput({
    payment_type: 'EXCHANGE_GOLD',
    exchanges: [exchangeItem({
      product_name: 'Temple necklace',
      product_name_ta: 'கோவில் நெக்லஸ்',
      category: ''
    })]
  }), currentRates);

  assert.equal(result.error, undefined);
  assert.equal(result.billing.exchanges[0].product_name, 'Temple necklace');
  assert.equal(result.billing.exchanges[0].product_name_ta, 'கோவில் நெக்லஸ்');
  assert.equal(result.billing.exchanges[0].category, '');
});

test('preserves manual exchange credit with a selected metal purity', () => {
  const result = normalizeBilling(billingInput({
    payment_type: 'EXCHANGE_GOLD',
    exchanges: [exchangeItem({ metal_type: 'Silver', purity: '999', weight: 5, wastage_weight: 1, credit_amount: 320 })]
  }), currentRates);
  assert.equal(result.error, undefined);
  assert.equal(result.billing.exchanges[0].net_weight, 4);
  assert.equal(result.billing.exchanges[0].credit_amount, 320);
  assert.equal(result.billing.exchanges[0].weight_unit, 'gram');
});

test('derives exchange rate from the manual amount and net weight', () => {
  const result = normalizeBilling(billingInput({
    payment_type: 'EXCHANGE_GOLD',
    exchanges: [exchangeItem({ rate_per_unit: 1250, credit_amount: 1750 })]
  }), currentRates);
  assert.equal(result.error, undefined);
  assert.equal(result.billing.exchanges[0].rate_per_unit, 875);
  assert.equal(result.billing.exchanges[0].credit_amount, 1750);
});

test('accepts a manual exchange amount without purity or rate', () => {
  const result = normalizeBilling(billingInput({
    payment_type: 'EXCHANGE_GOLD',
    exchanges: [exchangeItem({ purity: '', rate_per_unit: null, credit_amount: 900 })]
  }), currentRates);
  assert.equal(result.error, undefined);
  assert.equal(result.billing.exchanges[0].purity, '');
  assert.equal(result.billing.exchanges[0].rate_per_unit, 450);
  assert.equal(result.billing.exchanges[0].credit_amount, 900);
});

test('requires a positive manual exchange amount', () => {
  const result = normalizeBilling(billingInput({
    payment_type: 'EXCHANGE_GOLD',
    exchanges: [exchangeItem({ credit_amount: '' })]
  }), currentRates);
  assert.match(result.error, /exchange amount is required/i);
});

test('rejects invalid manually entered exchange rates', () => {
  const result = normalizeBilling(billingInput({
    payment_type: 'EXCHANGE_GOLD',
    exchanges: [exchangeItem({ rate_per_unit: -1 })]
  }), currentRates);
  assert.match(result.error, /rate/i);
});

test('accepts a custom GST rate and calculates the GST amount and total', () => {
  const result = normalizeBilling(billingInput({ gst_rate: 3.33 }));
  assert.equal(result.error, undefined);
  assert.equal(result.billing.gst_amount, 499.5);
  assert.equal(result.billing.total_amount, 15499.5);
});

test('calculates inclusive GST without adding tax on top of the bill total', () => {
  const result = normalizeBilling(billingInput({ gst_rate: 18, tax_mode: 'inclusive' }));
  assert.equal(result.error, undefined);
  assert.equal(result.billing.tax_mode, 'inclusive');
  assert.equal(result.billing.gst_amount, 2288.14);
  assert.equal(result.billing.total_amount, 15000);
});

test('defaults cash collected to the total and rejects collection above the total', () => {
  const fullPayment = normalizeBilling(billingInput({ gst_rate: 18 }));
  assert.equal(fullPayment.billing.paid_amount, 17700);
  assert.equal(fullPayment.billing.balance_due, 0);

  const overpaid = normalizeBilling(billingInput({ paid_amount: 17700.01, gst_rate: 18 }));
  assert.match(overpaid.error, /cash collected cannot exceed/i);
});

test('rejects unsupported tax modes', () => {
  assert.match(normalizeBilling(billingInput({ tax_mode: 'somewhere-else' })).error, /tax mode/i);
});

test('applies discount before GST and exchange credit after tax', () => {
  const result = normalizeBilling(billingInput({
    discount_amount: 1000,
    gst_rate: 3,
    payment_type: 'EXCHANGE_GOLD',
    exchanges: [exchangeItem()]
  }), currentRates);
  assert.equal(result.error, undefined);
  assert.equal(result.billing.discount_amount, 1000);
  assert.equal(result.billing.gst_amount, 420);
  assert.equal(result.billing.total_amount, 12420);
});

test('rejects discounts above subtotal but returns cash for excess exchange credit', () => {
  assert.match(normalizeBilling(billingInput({ discount_amount: 15001 })).error, /discount/i);
  const result = normalizeBilling(billingInput({
    discount_amount: 14000,
    payment_type: 'EXCHANGE_GOLD',
    exchanges: [exchangeItem({ weight: 10, wastage_weight: 2, credit_amount: 8000 })]
  }), currentRates);
  assert.equal(result.error, undefined);
  assert.equal(result.billing.cash_refund_amount, 7000);
  assert.equal(result.billing.total_amount, 0);
});

test('records exchange value above the full bill subtotal as a cash refund', () => {
  const result = normalizeBilling(billingInput({
    products: [{ product_name: 'Gold chain', category: 'Chain', purity: '22K', price: 10000 }],
    payment_type: 'EXCHANGE_GOLD',
    gst_rate: 3,
    exchanges: [exchangeItem({ weight: 50, wastage_weight: 0, credit_amount: 50000 })]
  }), currentRates);

  assert.equal(result.error, undefined);
  assert.equal(result.billing.exchanges[0].credit_amount, 50000);
  assert.equal(result.billing.cash_refund_amount, 39700);
  assert.equal(result.billing.gst_amount, 300);
  assert.equal(result.billing.total_amount, 0);
  assert.equal(result.billing.paid_amount, 0);
  assert.equal(result.billing.balance_due, 0);
});

test('calculates GST on discounted product value when exchange credit exceeds the bill', () => {
  const result = normalizeBilling(billingInput({
    products: [{ product_name: 'Gold chain', category: 'Chain', purity: '22K', price: 77316 }],
    discount_amount: 316,
    payment_type: 'EXCHANGE_GOLD',
    gst_rate: 6,
    exchanges: [exchangeItem({ weight: 700, wastage_weight: 0, credit_amount: 700000 })]
  }), currentRates);

  assert.equal(result.error, undefined);
  assert.equal(result.billing.gst_amount, 4620);
  assert.equal(result.billing.total_amount, 0);
  assert.equal(result.billing.cash_refund_amount, 618380);
});

test('applies exchange credit after inclusive GST is calculated', () => {
  const result = normalizeBilling(billingInput({
    payment_type: 'EXCHANGE_GOLD',
    gst_rate: 18,
    tax_mode: 'inclusive',
    exchanges: [exchangeItem()]
  }), currentRates);

  assert.equal(result.error, undefined);
  assert.equal(result.billing.gst_amount, 2288.14);
  assert.equal(result.billing.total_amount, 13000);
});

test('rejects invalid GST rates', () => {
  assert.match(normalizeBilling(billingInput({ gst_rate: -1 })).error, /GST rate/i);
  assert.match(normalizeBilling(billingInput({ gst_rate: 101 })).error, /GST rate/i);
  assert.match(normalizeBilling(billingInput({ gst_rate: 'not-a-number' })).error, /GST rate/i);
});

test('accepts exchange equal to subtotal and still requires an exchange item', () => {
  const exact = normalizeBilling(billingInput({
    payment_type: 'EXCHANGE_GOLD',
    exchanges: [exchangeItem({ weight: 15, wastage_weight: 0, credit_amount: 15000 })]
  }), currentRates);
  assert.equal(exact.error, undefined);
  assert.equal(exact.billing.cash_refund_amount, 0);
  assert.equal(exact.billing.total_amount, 0);
  assert.match(normalizeBilling(billingInput({ payment_type: 'EXCHANGE_GOLD' })).error, /at least one exchange/i);
});

test('uses catalog details and catalog price instead of client-submitted product values', () => {
  const selected = mapSelectedProducts([{
    product_id: 12,
    product_name: 'Forged product',
    category: 'Forged category',
    purity: '24K',
    price: 1
  }], [{
    id: 12,
    name: 'Catalog necklace',
    category: 'Necklace',
    purity: '22K',
    gross_weight: 8.25,
    net_gold_weight: 7.5,
    making_charge_type: 'Fixed Amount',
    making_charge: 1200,
    gold_rate_per_gram: 7200,
    offer_price: 12000,
    final_selling_price: 12500,
    mrp: 15000,
    status: 'Active'
  }]);
  assert.deepEqual(selected, {
    products: [{
      product_id: 12,
      product_name: 'Catalog necklace',
      category: 'Necklace',
      purity: '22K',
      gross_weight: 8.25,
      net_gold_weight: 7.5,
      making_charge_type: 'Fixed Amount',
      making_charge: 1200,
      rate_per_gram: 7200,
      gold_value: null,
      mrp: 15000,
      offer_type: 'None',
      offer_price: 12000,
      discount_amount: 0,
      tax_amount: 0,
      price: 12500
    }]
  });
});

test('calculates and saves manually entered product prices from weights and percentage charges', () => {
  const manualProduct = {
    manual_entry: true,
    product_name: 'Handmade ring',
    category: 'Ring',
    metal_type: 'Gold',
    purity: '22K',
    gross_weight: 10,
    stone_weight: 2,
    net_gold_weight: 8,
    making_charge_type: 'Percentage',
    making_charge: 10,
    wastage_type: 'Percentage',
    wastage: 2,
    rate_per_gram: 1000,
    price: 1
  };
  const selected = mapSelectedProducts([manualProduct], []);
  assert.equal(selected.error, undefined);
  assert.equal(selected.products[0].price, 8960);

  const result = normalizeBilling(billingInput({ products: selected.products }));
  assert.equal(result.error, undefined);
  assert.equal(result.billing.sub_total, 8960);
  assert.equal(result.billing.products[0].manual_entry, true);
  assert.equal(result.billing.products[0].metal_type, 'Gold');
  assert.equal(result.billing.products[0].gross_weight, 10);
  assert.equal(result.billing.products[0].stone_weight, 2);
  assert.equal(result.billing.products[0].net_gold_weight, 8);
  assert.equal(result.billing.products[0].price, 8960);
});

test('allows an optional category and fixed-amount making charge and wastage', () => {
  const selected = mapSelectedProducts([{
    manual_entry: true,
    product_name: 'Gold Necklace',
    metal_type: 'Gold',
    purity: '22K',
    gross_weight: 10,
    stone_weight: 2,
    net_gold_weight: 8,
    making_charge_type: 'Fixed Amount',
    making_charge: 500,
    wastage_type: 'Fixed Amount',
    wastage: 250,
    rate_per_gram: 1000
  }], []);

  assert.equal(selected.error, undefined);
  assert.equal(selected.products[0].category, '');
  assert.equal(selected.products[0].making_charge_type, 'Fixed Amount');
  assert.equal(selected.products[0].wastage_type, 'Fixed Amount');
  assert.equal(selected.products[0].price, 8750);
});

test('allows a manually entered bill product without purity', () => {
  const selected = mapSelectedProducts([{
    manual_entry: true,
    product_name: 'Custom pendant',
    metal_type: 'Gold',
    purity: '',
    gross_weight: 10,
    stone_weight: 0,
    net_gold_weight: 10,
    making_charge_type: 'Fixed Amount',
    making_charge: 0,
    wastage_type: 'Fixed Amount',
    wastage: 0,
    rate_per_gram: 1000
  }], []);

  assert.equal(selected.error, undefined);
  assert.equal(selected.products[0].purity, '');

  const result = normalizeBilling(billingInput({ products: selected.products }));
  assert.equal(result.error, undefined);
  assert.equal(result.billing.products[0].purity, '');
});

test('allows a custom manual product name and includes coolie in fixed-amount pricing', () => {
  const selected = mapSelectedProducts([{
    manual_entry: true,
    product_name: 'Custom pendant',
    metal_type: 'Gold',
    purity: '22K',
    gross_weight: 10,
    stone_weight: 2,
    net_gold_weight: 8,
    coolie_charge: 300,
    making_charge: 500,
    wastage: 250,
    rate_per_gram: 1000
  }], [], new Map(), { requireActiveProductNames: true });

  assert.equal(selected.error, undefined);
  assert.equal(selected.products[0].product_name_id, null);
  assert.equal(selected.products[0].product_name, 'Custom pendant');
  assert.equal(selected.products[0].coolie_charge, 300);
  assert.equal(selected.products[0].making_charge_type, 'Fixed Amount');
  assert.equal(selected.products[0].wastage_type, 'Fixed Amount');
  assert.equal(selected.products[0].price, 9050);
});

test('uses a validated estimated item total override in the bill subtotal', () => {
  const selected = mapSelectedProducts([{
    manual_entry: true,
    product_name: 'Custom pendant',
    metal_type: 'Gold',
    purity: '22K',
    gross_weight: 10,
    stone_weight: 2,
    net_gold_weight: 8,
    coolie_charge: 300,
    making_charge_type: 'Fixed Amount',
    making_charge: 500,
    wastage_type: 'Fixed Amount',
    wastage: 250,
    rate_per_gram: 1000,
    price_override: 8800
  }], []);

  assert.equal(selected.error, undefined);
  assert.equal(selected.products[0].price_override, 8800);
  assert.equal(selected.products[0].price, 8800);

  const result = normalizeBilling(billingInput({ products: selected.products }));
  assert.equal(result.error, undefined);
  assert.equal(result.billing.sub_total, 8800);

  const invalidOverride = mapSelectedProducts([{
    ...selected.products[0],
    price_override: -1
  }], []);
  assert.match(invalidOverride.error, /price override must be a valid non-negative amount/i);
});

test('rejects manual products when net weight does not match gross weight less stone weight', () => {
  const result = mapSelectedProducts([{
    manual_entry: true,
    product_name: 'Handmade ring',
    category: 'Ring',
    metal_type: 'Gold',
    purity: '22K',
    gross_weight: 10,
    stone_weight: 2,
    net_gold_weight: 9,
    making_charge: 10,
    wastage: 2,
    rate_per_gram: 1000
  }], []);
  assert.match(result.error, /net weight must equal gross weight minus stone weight/i);
});

test('rejects products that are missing from or inactive in the catalog', () => {
  assert.match(mapSelectedProducts([{ product_id: 99 }], []).error, /no longer active/i);
  assert.match(mapSelectedProducts([{ product_id: 12 }], [{
    id: 12, name: 'Inactive', category: 'Ring', purity: '18K', status: 'Inactive'
  }]).error, /no longer active/i);
});
