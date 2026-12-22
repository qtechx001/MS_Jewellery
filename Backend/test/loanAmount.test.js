const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const test = require('node:test');
const { pool } = require('../src/config/db');
const { calculateLoanAmount, calculateMetalValuation, normalizeLoan, postLoan } = require('../src/controllers/loanController');
const { isManualBillNoTaken } = require('../src/modules/loanModule');

test('accepts a manually entered loan amount without tying it to the gold valuation', () => {
  const input = {
    customer_id: '1',
    jewellery_type: 'Bangle',
    gold_purity: '22K',
    metal_type: 'Gold',
    gross_weight: '10',
    stone_weight: '0',
    principal_amount: '4200',
    loan_amount_mode: 'manual',
    interest_type: 'simple',
    interest_rate: '12',
    interest_frequency: 'monthly',
    interest_calculation_start_date: '2026-10-17',
    day_count_convention: 'actual_365',
    loan_date: '2026-10-17',
    maturity_date: '2027-10-17',
    payment_frequency: 'monthly',
    loan_status: 'Active',
    manual_bill_no: '  MANUAL-42  ',
    invest_shop: '  Main Branch  '
  };
  const { loan, error } = normalizeLoan(input);

  assert.equal(error, undefined);
  assert.equal(loan.principal_amount, '4200.0000');
  assert.equal(loan.manual_bill_no, 'MANUAL-42');
  assert.equal(loan.invest_shop, 'Main Branch');
  assert.equal(loan.first_month_interest_collected, 0);
  assert.equal(loan.first_month_interest_collected_until, null);

  const collectedFirstMonth = normalizeLoan({
    ...input,
    first_month_interest_collected: 'true'
  });
  assert.equal(collectedFirstMonth.error, undefined);
  assert.equal(collectedFirstMonth.loan.first_month_interest_collected, 1);
  assert.equal(collectedFirstMonth.loan.first_month_interest_collected_until, '2026-11-17');

  const tooLongManualBill = normalizeLoan({ ...input, manual_bill_no: 'x'.repeat(101) });
  assert.equal(tooLongManualBill.error, 'Manual Bill No must be 100 characters or fewer');
  const tooLongInvestShop = normalizeLoan({ ...input, invest_shop: 'x'.repeat(151) });
  assert.equal(tooLongInvestShop.error, 'Invest Shop must be 150 characters or fewer');

  const blankOptionalFields = normalizeLoan({ ...input, manual_bill_no: '   ', invest_shop: '' });
  assert.equal(blankOptionalFields.error, undefined);
  assert.equal(blankOptionalFields.loan.manual_bill_no, null);
  assert.equal(blankOptionalFields.loan.invest_shop, null);
});

test('normalizes multiple pledged product names and supports legacy jewellery type payloads', () => {
  const baseLoan = {
    customer_id: '1',
    jewellery_type: 'Bangle',
    gold_purity: '22K',
    metal_type: 'Gold',
    gross_weight: '10',
    stone_weight: '0',
    principal_amount: '60000',
    gold_rate_per_gram: '12000',
    loan_amount_mode: 'manual',
    interest_type: 'simple',
    interest_rate: '12',
    interest_frequency: 'monthly',
    interest_calculation_start_date: '2026-10-17',
    day_count_convention: 'actual_365',
    loan_date: '2026-10-17',
    maturity_date: '2027-10-17',
    payment_frequency: 'monthly',
    loan_status: 'Active'
  };
  const result = normalizeLoan({
    ...baseLoan,
    pledged_products: [' Gold Baby Chain ', 'Gold Baby Ring']
  });

  assert.equal(result.error, undefined);
  assert.equal(result.loan.jewellery_type, 'Gold Baby Chain, Gold Baby Ring');
  assert.deepEqual(JSON.parse(result.loan.pledged_products), ['Gold Baby Chain', 'Gold Baby Ring']);
  const manualTotal = normalizeLoan({
    ...baseLoan,
    gold_rate_per_gram: '',
    gold_total_value: '123456',
    gold_valuation_override: ''
  });
  assert.equal(manualTotal.error, undefined);
  assert.equal(manualTotal.loan.gold_total_value, '123456.00');
  assert.equal(manualTotal.loan.gold_rate_per_gram, '12345.60');
  assert.equal(manualTotal.loan.gold_valuation, '123456.00');
  assert.equal(manualTotal.loan.gold_valuation_override, null);
  const overriddenValuation = normalizeLoan({
    ...baseLoan,
    gold_total_value: '123456',
    gold_valuation_override: '130000'
  });
  assert.equal(overriddenValuation.loan.gold_valuation, '130000.00');
  assert.equal(overriddenValuation.loan.gold_valuation_override, '130000.00');

  const legacy = normalizeLoan({ ...baseLoan, jewellery_type: 'Bangle' });
  assert.equal(legacy.error, undefined);
  assert.deepEqual(JSON.parse(legacy.loan.pledged_products), ['Bangle']);
  assert.match(normalizeLoan({ ...baseLoan, pledged_products: ['Gold Chain', ''] }).error, /product name 2/i);
});

test('accepts and validates a manually entered metal rate', () => {
  const { loan, error } = normalizeLoan({
    customer_id: '1',
    jewellery_type: 'Bangle',
    gold_purity: '22K',
    metal_type: 'Gold',
    gross_weight: '10',
    stone_weight: '0',
    principal_amount: '60000',
    gold_rate_per_gram: '12000',
    loan_amount_mode: 'manual',
    interest_type: 'simple',
    interest_rate: '12',
    interest_frequency: 'monthly',
    interest_calculation_start_date: '2026-10-17',
    day_count_convention: 'actual_365',
    loan_date: '2026-10-17',
    maturity_date: '2027-10-17',
    payment_frequency: 'monthly',
    loan_status: 'Active'
  });

  assert.equal(error, undefined);
  assert.equal(loan.gold_rate_per_gram, '12000.00');
  for (const invalidRate of ['0', '-1', 'invalid']) {
    assert.match(
      normalizeLoan({
        customer_id: '1',
        jewellery_type: 'Bangle',
        gold_purity: '22K',
        metal_type: 'Gold',
        gross_weight: '10',
        stone_weight: '0',
        principal_amount: '60000',
        gold_rate_per_gram: invalidRate,
        loan_amount_mode: 'manual',
        interest_type: 'simple',
        interest_rate: '12',
        interest_frequency: 'monthly',
        interest_calculation_start_date: '2026-10-17',
        day_count_convention: 'actual_365',
        loan_date: '2026-10-17',
        maturity_date: '2027-10-17',
        payment_frequency: 'monthly',
        loan_status: 'Active'
      }).error,
      /Gold rate per gram must be between/
    );
  }
});

test('creates a loan without an image using a manual rate when no active matching rate exists', async () => {
  const originalQuery = pool.query;
  const originalExecute = pool.execute;
  const originalGetConnection = pool.getConnection;
  const activeRate = {
    id: 1,
    batch_id: 'test-rate-batch',
    batch_first_id: 1,
    rate_date_display: '2026-10-17',
    rate_per_gram: '10000.00',
    rate_unit: 'gram',
    metal_type: 'Gold',
    purity: '999',
    making_charge_type: 'Percentage',
    making_charge_value: '0',
    wastage_percentage: '0',
    effective_from_utc: '2026-10-17T00:00:00.000Z',
    status: 'Active',
    updated_by: 1,
    updated_by_name: 'Admin',
    version: 1,
    created_at: '2026-10-17 00:00:00'
  };
  let insertedLoan;
  let responseBody;
  let responseStatus;

  pool.query = async () => [[activeRate]];
  pool.execute = async (sql) => {
    if (sql.includes('LOWER(TRIM(manual_bill_no))')) return [[]];
    throw new Error(`Unexpected pool query: ${sql}`);
  };
  pool.getConnection = async () => ({
    async beginTransaction() {},
    async commit() {},
    async rollback() {},
    release() {},
    async query() {
      return [[{ transaction_date: '2026-10-17 10:00:00' }]];
    },
    async execute(sql, params = []) {
      if (sql.includes('FROM loan_customers WHERE id = ?')) return [[{ id: 1, full_name: 'Test Customer' }]];
      if (sql.includes('FROM interest_types WHERE type_key = ?')) return [[{ enabled: 1 }]];
      if (sql.includes('FROM loan_renewals renewal')) return [[]];
      if (sql.includes('SELECT id FROM fund_accounts ORDER BY id FOR UPDATE')) return [[{ id: 1 }]];
      if (sql.includes('SELECT related_reference FROM fund_transactions')) return [[]];
      if (sql.includes("loan_status = 'Active'")) return [[]];
      if (sql.includes('FROM fund_accounts a')) return [[{ balance: '1000000.00' }]];
      if (sql.startsWith('INSERT INTO loans')) {
        const columns = [...sql.matchAll(/`([^`]+)`/g)].map((match) => match[1]);
        insertedLoan = Object.fromEntries(columns.map((column, index) => [column, params[index]]));
        insertedLoan.id = 25;
        return [{ insertId: insertedLoan.id }];
      }
      if (sql.startsWith('UPDATE loans SET loan_number')) return [{ affectedRows: 1 }];
      if (sql.startsWith('INSERT INTO fund_transactions')) return [{ insertId: 1 }];
      if (sql.includes('FROM loans l JOIN loan_customers c')) return [[insertedLoan]];
      throw new Error(`Unexpected loan creation query: ${sql}`);
    }
  });

  try {
    const response = {
      status(status) {
        responseStatus = status;
        return this;
      },
      json(body) {
        responseBody = body;
        return this;
      }
    };
    await postLoan({
      body: {
        customer_id: '1',
        jewellery_type: 'Gold Baby Chain, Gold Baby Ring',
        pledged_products: ['Gold Baby Chain', 'Gold Baby Ring'],
        gold_purity: '916',
        metal_type: 'Gold',
        gross_weight: '10',
        stone_weight: '0',
        gold_total_value: '120000',
        gold_rate_per_gram: '12000',
        gold_valuation_override: '130000',
        principal_amount: '60000',
        loan_amount_mode: 'auto',
        interest_type: 'simple',
        interest_rate: '12',
        interest_frequency: 'monthly',
        interest_calculation_start_date: '2026-10-17',
        day_count_convention: 'actual_365',
        loan_date: '2026-10-17',
        maturity_date: '2027-10-17',
        payment_frequency: 'monthly',
        loan_status: 'Active',
        idempotency_key: crypto.randomUUID()
      },
      adminUser: { user_id: 1 }
    }, response, (error) => { throw error; });

    assert.equal(responseStatus, 201);
    assert.equal(insertedLoan.gold_rate_per_gram, '12000.00');
    assert.equal(insertedLoan.gold_total_value, '120000.00');
    assert.equal(insertedLoan.gold_valuation_override, '130000.00');
    assert.deepEqual(JSON.parse(insertedLoan.pledged_products), ['Gold Baby Chain', 'Gold Baby Ring']);
    assert.equal(insertedLoan.gold_valuation, '130000.00');
    assert.equal(insertedLoan.principal_amount, '120000.00');
    assert.equal(responseBody.gold_rate_per_gram, '12000.00');
  } finally {
    pool.query = originalQuery;
    pool.execute = originalExecute;
    pool.getConnection = originalGetConnection;
  }
});

test('rejects a loan when its manual bill number is already in use', async () => {
  const originalExecute = pool.execute;
  let responseStatus;
  let responseBody;
  pool.execute = async (sql, params) => {
    assert.match(sql, /LOWER\(TRIM\(manual_bill_no\)\)/);
    assert.deepEqual(params, ['MANUAL-42']);
    return [[{ id: 8 }]];
  };
  try {
    const response = {
      status(status) {
        responseStatus = status;
        return this;
      },
      json(body) {
        responseBody = body;
        return this;
      }
    };
    await postLoan({
      body: {
        customer_id: '1',
        jewellery_type: 'Bangle',
        gold_purity: '22K',
        metal_type: 'Gold',
        gross_weight: '10',
        stone_weight: '0',
        principal_amount: '4200',
        loan_amount_mode: 'manual',
        interest_type: 'simple',
        interest_rate: '12',
        interest_frequency: 'monthly',
        interest_calculation_start_date: '2026-10-17',
        day_count_convention: 'actual_365',
        loan_date: '2026-10-17',
        maturity_date: '2027-10-17',
        payment_frequency: 'monthly',
        loan_status: 'Active',
        manual_bill_no: ' MANUAL-42 ',
        idempotency_key: crypto.randomUUID()
      },
      adminUser: { user_id: 1 }
    }, response, (error) => { throw error; });

    assert.equal(responseStatus, 409);
    assert.match(responseBody.message, /already in use/);
    assert.equal(responseBody.code, 'MANUAL_BILL_NO_TAKEN');
  } finally {
    pool.execute = originalExecute;
  }
});

test('allows an unchanged manual bill number when checking an edited loan', async () => {
  const originalExecute = pool.execute;
  pool.execute = async (sql, params) => {
    assert.match(sql, /id <> \?/);
    assert.deepEqual(params, ['MANUAL-42', '17']);
    return [[]];
  };
  try {
    assert.equal(await isManualBillNoTaken(' MANUAL-42 ', '17'), false);
    assert.equal(await isManualBillNoTaken('  ', '17'), false);
  } finally {
    pool.execute = originalExecute;
  }
});

test('uses the full total value as the automatic loan amount', () => {
  assert.equal(calculateLoanAmount(5000), '5000.00');
  const { loanAmountMode, error } = normalizeLoan({
    customer_id: '1',
    jewellery_type: 'Bangle',
    gold_purity: '22K',
    gross_weight: '10',
    stone_weight: '0',
    principal_amount: '2500',
    loan_amount_mode: 'auto',
    interest_type: 'simple',
    interest_rate: '12',
    interest_frequency: 'monthly',
    interest_calculation_start_date: '2026-10-17',
    day_count_convention: 'actual_365',
    loan_date: '2026-10-17',
    maturity_date: '2027-10-17',
    payment_frequency: 'monthly',
    loan_status: 'Active'
  });

  assert.equal(error, undefined);
  assert.equal(loanAmountMode, 'auto');
});

test('normalizes API-defined metal names for loan collateral', () => {
  const baseLoan = {
    customer_id: '1',
    jewellery_type: 'Other',
    gross_weight: '2',
    stone_weight: '0',
    principal_amount: '100',
    interest_type: 'simple',
    interest_rate: '12',
    interest_frequency: 'monthly',
    interest_calculation_start_date: '2026-10-17',
    day_count_convention: 'actual_365',
    loan_date: '2026-10-17',
    maturity_date: '2027-10-17',
    payment_frequency: 'monthly',
    loan_status: 'Active'
  };
  for (const [metal, purity] of [
    ['Silver', '999'],
    ['Platinum', '950'],
    ['Diamond', 'D-F / VVS'],
    ['Copper', '99']
  ]) {
    const { loan, error } = normalizeLoan({
      ...baseLoan,
      metal_type: metal,
      gold_purity: purity
    });
    assert.equal(error, undefined);
    assert.equal(loan.metal_type, metal);
  }
  assert.equal(normalizeLoan({ ...baseLoan, metal_type: 'x'.repeat(101), gold_purity: '99' }).error,
    'Metal type is required and must be 100 characters or fewer');
  assert.equal(normalizeLoan({ ...baseLoan, metal_type: 'Copper', gold_purity: 'x'.repeat(51) }).error,
    'gold purity is required and must be 50 characters or fewer');
  assert.equal(calculateMetalValuation(2, 250000), '500000.00');
});
