const assert = require('node:assert/strict');
const test = require('node:test');
const { pool } = require('../src/config/db');
const {
  createBilling,
  createBillingFromTackOrder,
  getBillingOutstandingBillsForCustomer,
  initializeBillingModule,
  listBillingPaymentHistory,
  markExistingBillsCollectedOnce,
  renumberInvoicesGloballyOnce,
  separateManualBillNumbersOnce,
  recordBillingPayment,
  repairTakeOrderAdvanceBalancesOnce,
  updateBilling
} = require('../src/modules/billingModule');

test('outstanding bills can be matched by phone or linked customer profile', async () => {
  const originalExecute = pool.execute;
  let query = '';
  let values = [];
  pool.execute = async (sql, params) => {
    query = sql;
    values = params;
    return [[{
      invoice_no: 'MS-20261207-009',
      balance_due: '50000.00',
      created_at: '2026-12-07 10:00:00'
    }]];
  };

  try {
    const dueBills = await getBillingOutstandingBillsForCustomer('+91 98765-43210', 24);
    assert.match(query, /b\.balance_due > 0/);
    assert.match(query, /JSON_CONTAINS\(b\.customers/);
    assert.match(query, /b\.user_id = \?/);
    assert.ok(values.includes(24));
    assert.ok(values.includes('919876543210'));
    assert.equal(dueBills[0].balance_due, '50000.00');
  } finally {
    pool.execute = originalExecute;
  }
});

test('billing startup adds the missing take-order link column and index', async () => {
  const originalQuery = pool.query;
  const originalGetConnection = pool.getConnection;
  const queries = [];
  const migrationQueries = [];
  pool.query = async (query) => {
    queries.push(query);
    if (query.startsWith('SHOW COLUMNS FROM billings LIKE')) {
      const [, column] = query.match(/LIKE '([^']+)'/);
      return [['tack_order_id', 'cash_refund_amount', 'initial_paid_amount', 'manual_bill_no'].includes(column) ? [] : [{ Field: column }]];
    }
    if (query.startsWith('SHOW INDEX FROM billings')) return [[]];
    return [[]];
  };
  pool.getConnection = async () => ({
    beginTransaction: async () => {},
    execute: async (query, values = []) => {
      migrationQueries.push(query);
      return [{ affectedRows: values[0] === 'backfill-billing-initial-paid-amount-v1' ? 1 : 0 }];
    },
    commit: async () => {},
    rollback: async () => {},
    release: () => {}
  });

  try {
    await initializeBillingModule();
    assert.ok(queries.some((query) => query.includes('CREATE TABLE IF NOT EXISTS billing_invoice_global_sequence')));
    assert.ok(queries.some((query) => query.includes('ALTER TABLE billings ADD COLUMN initial_paid_amount')));
    assert.ok(queries.some((query) => query.includes('tack_order_id BIGINT UNSIGNED NULL')));
    assert.ok(queries.some((query) => query.includes('cash_refund_amount DECIMAL(12,2)')));
    assert.ok(queries.some((query) => query.includes('CREATE INDEX idx_billings_tack_order_id')));
    assert.ok(queries.some((query) => query.includes('ALTER TABLE billings ADD COLUMN manual_bill_no VARCHAR(100)')));
    assert.ok(queries.some((query) => query.includes('CREATE UNIQUE INDEX uq_billings_manual_bill_no')));
    assert.ok(migrationQueries.some((query) => query.includes('SET b.initial_paid_amount = LEAST')));
  } finally {
    pool.query = originalQuery;
    pool.getConnection = originalGetConnection;
  }
});

test('all invoice numbers share a global sequence across dates', async () => {
  const originalGetConnection = pool.getConnection;
  const temporaryBillUpdates = [];
  const finalBillUpdates = [];
  const temporaryReferenceUpdates = [];
  const finalReferenceUpdates = [];
  let savedSequence = 0;
  let migrationApplied = false;
  const existingBills = [
    { id: 1, invoice_no: 'BILL-20261204-AAAABBBB' },
    { id: 2, invoice_no: 'MS-20261205-001' },
    { id: 3, invoice_no: 'MS-20261205-002' },
    { id: 4, invoice_no: 'MS-20261205-003' },
    { id: 5, invoice_no: 'MS-20261207-001' },
    { id: 6, invoice_no: 'MS-20261207-002' },
    { id: 7, invoice_no: 'MS-20261207-003' }
  ];
  pool.getConnection = async () => ({
    beginTransaction: async () => {},
    execute: async (query, values = []) => {
      if (query.includes('INSERT IGNORE INTO billing_migrations')) {
        if (migrationApplied) return [{ affectedRows: 0 }];
        migrationApplied = true;
        return [{ affectedRows: 1 }];
      }
      if (query.includes('SELECT id, invoice_no FROM billings')) return [existingBills];
      if (query.includes('SELECT last_sequence FROM billing_invoice_global_sequence')) return [[]];
      if (query.startsWith('UPDATE billings SET invoice_no')) {
        if (values[0].startsWith('TMP-')) temporaryBillUpdates.push(values);
        else finalBillUpdates.push(values);
        return [{ affectedRows: 1 }];
      }
      if (query.startsWith('UPDATE fund_transactions SET related_reference')) {
        if (values[0].startsWith('TMP-')) temporaryReferenceUpdates.push(values);
        else finalReferenceUpdates.push(values);
        return [{ affectedRows: 1 }];
      }
      if (query.includes('INSERT INTO billing_invoice_global_sequence')) {
        savedSequence = values[0];
        return [{ affectedRows: 1 }];
      }
      throw new Error(`Unexpected billing query: ${query}`);
    },
    commit: async () => {},
    rollback: async () => {},
    release: () => {}
  });

  try {
    await renumberInvoicesGloballyOnce();
    await renumberInvoicesGloballyOnce();

    assert.equal(temporaryBillUpdates.length, existingBills.length);
    assert.deepEqual(finalBillUpdates.map(([invoiceNo, id]) => [id, invoiceNo]), [
      [1, 'MS-20261204-001'],
      [2, 'MS-20261205-002'],
      [3, 'MS-20261205-003'],
      [4, 'MS-20261205-004'],
      [5, 'MS-20261207-005'],
      [6, 'MS-20261207-006'],
      [7, 'MS-20261207-007']
    ]);
    assert.equal(temporaryReferenceUpdates.length, existingBills.length);
    assert.equal(finalReferenceUpdates.length, existingBills.length);
    assert.equal(savedSequence, existingBills.length);
  } finally {
    pool.getConnection = originalGetConnection;
  }
});

test('legacy manual invoice values move to the separate manual bill number field', async () => {
  const originalGetConnection = pool.getConnection;
  const updates = [];
  const references = [];
  let sequence = 8;
  pool.getConnection = async () => ({
    beginTransaction: async () => {},
    execute: async (query, values = []) => {
      if (query.includes('INSERT IGNORE INTO billing_migrations')) return [{ affectedRows: 1 }];
      if (query.includes('SELECT id, invoice_no FROM billings')) {
        return [[{ id: 82, invoice_no: '001' }]];
      }
      if (query.includes('INSERT INTO billing_invoice_global_sequence')) {
        sequence += 1;
        return [{ affectedRows: 1 }];
      }
      if (query.includes('SELECT last_sequence FROM billing_invoice_global_sequence')) {
        return [[{ last_sequence: sequence }]];
      }
      if (query.includes('SELECT id FROM billings WHERE invoice_no = ?')) return [[]];
      if (query.startsWith('UPDATE billings SET manual_bill_no')) {
        updates.push(values);
        return [{ affectedRows: 1 }];
      }
      if (query.startsWith('UPDATE fund_transactions SET related_reference')) {
        references.push(values);
        return [{ affectedRows: 1 }];
      }
      throw new Error(`Unexpected manual bill number migration query: ${query}`);
    },
    commit: async () => {},
    rollback: async () => {},
    release: () => {}
  });

  try {
    await separateManualBillNumbersOnce();
    assert.equal(updates.length, 1);
    assert.equal(updates[0][0], '001');
    assert.match(updates[0][1], /^MS-\d{8}-009$/);
    assert.deepEqual(references, [[updates[0][1], '001']]);
  } finally {
    pool.getConnection = originalGetConnection;
  }
});

test('new bills retain their initial collected amount without requiring a payment account', async () => {
  const originalGetConnection = pool.getConnection;
  const originalExecute = pool.execute;
  const insertedBills = [];
  const insertedUsers = [];
  let invoiceSequence = 0;
  let nextBillId = 42;
  let savedCustomer = null;
  pool.getConnection = async () => ({
    beginTransaction: async () => {},
    execute: async (query, values) => {
      if (query.includes('INSERT INTO billing_invoice_global_sequence')) {
        invoiceSequence += 1;
        return [{ affectedRows: 1 }];
      }
      if (query.includes('SELECT last_sequence FROM billing_invoice_global_sequence')) {
        return [[{ last_sequence: invoiceSequence }]];
      }
      if (query.includes('SELECT user_id, name, phone, alternate_phone, email, address, role')) {
        return [savedCustomer ? [savedCustomer] : []];
      }
      if (query.includes('SELECT user_id FROM users WHERE email = ? LIMIT 1')) return [[]];
      if (query.includes('INSERT INTO users')) {
        insertedUsers.push(values);
        savedCustomer = {
          user_id: 17,
          name: values[1],
          email: values[2],
          phone: values[3],
          alternate_phone: values[4],
          address: values[6],
          role: 'user',
          status: 'Inactive'
        };
        return [{ insertId: 17 }];
      }
      if (query.includes('UPDATE users SET name = ?, alternate_phone = ?, email = ?, address = ?')) {
        savedCustomer = {
          ...savedCustomer,
          name: values[0],
          alternate_phone: values[1],
          email: values[2],
          address: values[3]
        };
        return [{ affectedRows: 1 }];
      }
      if (query.includes('FROM loan_customers')) return [[{ user_id: 17 }]];
      if (query.includes('INSERT INTO billings')) {
        insertedBills.push(values);
        return [{ insertId: nextBillId++ }];
      }
      throw new Error(`Unexpected billing query: ${query}`);
    },
    commit: async () => {},
    rollback: async () => {},
    release: () => {}
  });
  pool.execute = async (query, values) => {
    if (query.includes('FROM billings b') && query.includes('WHERE b.id = ?')) {
      const id = Number(values[0]);
      const insertedValues = insertedBills[id - 42];
      return [[{
        id,
        invoice_no: insertedValues[0],
        manual_bill_no: insertedValues[16],
        user_id: insertedValues[14],
        payment_method: insertedValues[5],
        total_amount: insertedValues[10],
        paid_amount: insertedValues[11],
        initial_paid_amount: insertedValues[15],
        balance_due: insertedValues[12],
        cash_refund_amount: insertedValues[13]
      }]];
    }
    throw new Error(`Unexpected billing query: ${query}`);
  };

  try {
    const billInput = {
      customers: [{
        name: 'New Customer',
        phone: '9876543210',
        email: 'new.customer@example.com',
        address: 'Market road'
      }],
      products: [],
      exchanges: [],
      payment_type: 'FULL_PAYMENT',
      payment_method: 'UPI',
      sub_total: 250,
      discount_amount: 0,
      gst_amount: 0,
      total_amount: 250
    };
    const bill = await createBilling(billInput);
    const secondBill = await createBilling(billInput);
    const manualBill = await createBilling({ ...billInput, manual_bill_no: 'SHOP-2026-001' });

    assert.match(insertedBills[0][0], /^MS-\d{8}-001$/);
    assert.match(insertedBills[1][0], /^MS-\d{8}-002$/);
    assert.match(insertedBills[2][0], /^MS-\d{8}-003$/);
    assert.equal(insertedBills[2][16], 'SHOP-2026-001');
    assert.equal(bill.invoice_no, insertedBills[0][0]);
    assert.equal(secondBill.invoice_no, insertedBills[1][0]);
    assert.equal(manualBill.invoice_no, insertedBills[2][0]);
    assert.equal(manualBill.manual_bill_no, 'SHOP-2026-001');
    assert.equal(insertedBills[0][5], 'UPI');
    assert.equal(insertedBills[0][6], 'exclusive');
    assert.equal(insertedBills[0][10], 250);
    assert.equal(insertedBills[0][11], 250);
    assert.equal(insertedBills[0][12], 0);
    assert.equal(insertedBills[0][13], 0);
    assert.equal(insertedBills[0][14], 17);
    assert.equal(insertedBills[0][15], 250);
    assert.equal(insertedUsers.length, 1);
    assert.equal(savedCustomer.name, 'New Customer');
    assert.equal(savedCustomer.phone, '9876543210');
    assert.equal(savedCustomer.email, 'new.customer@example.com');
    assert.equal(savedCustomer.address, 'Market road');
    assert.equal(bill.user_id, 17);
    assert.equal(bill.payment_method, 'UPI');
    assert.equal(bill.paid_amount, 250);
    assert.equal(bill.initial_paid_amount, 250);
    assert.equal(bill.balance_due, 0);
    assert.equal(bill.cash_refund_amount, 0);
  } finally {
    pool.getConnection = originalGetConnection;
    pool.execute = originalExecute;
  }
});

test('payment history shows the initial payment and each collection balance', async () => {
  const originalExecute = pool.execute;
  pool.execute = async (query, values) => {
    if (query.includes('SELECT id, total_amount, initial_paid_amount')) {
      assert.deepEqual(values, [42]);
      return [[{
        id: 42,
        total_amount: 150000,
        initial_paid_amount: 50000,
        payment_method: 'UPI',
        created_at: '2026-12-01 09:00:00'
      }]];
    }
    if (query.includes('FROM billing_payments')) {
      assert.deepEqual(values, [42]);
      return [[
        { id: 1, payment_kind: 'PAYMENT', amount: '25000.00', payment_method: 'Cash', payment_date: '2026-12-02 10:00:00' },
        { id: 2, payment_kind: 'PAYMENT', amount: '50000.00', payment_method: 'Card', payment_date: '2026-12-03 11:00:00' }
      ]];
    }
    throw new Error(`Unexpected payment history query: ${query}`);
  };

  try {
    const history = await listBillingPaymentHistory(42);
    assert.deepEqual(history.map(({ source, amount, balance_after }) => ({ source, amount, balance_after })), [
      { source: 'INITIAL', amount: 50000, balance_after: 100000 },
      { source: 'RECORDED', amount: 25000, balance_after: 75000 },
      { source: 'RECORDED', amount: 50000, balance_after: 25000 }
    ]);
  } finally {
    pool.execute = originalExecute;
  }
});

test('bill edits persist the selected payment method', async () => {
  const originalGetConnection = pool.getConnection;
  const originalExecute = pool.execute;
  let updateQuery;
  let updateValues;
  pool.getConnection = async () => ({
    beginTransaction: async () => {},
    execute: async (query, values) => {
      if (query.includes('FROM billings WHERE id = ? FOR UPDATE')) {
        return [[{ id: 42, paid_amount: 0, initial_paid_amount: 0, tack_order_id: null }]];
      }
      if (query.includes('FROM billing_payments')) return [[]];
      if (query.includes('FROM loan_customers')) return [[{ user_id: 17 }]];
      if (query.startsWith('UPDATE billings')) {
        updateQuery = query;
        updateValues = values;
        return [{ affectedRows: 1 }];
      }
      throw new Error(`Unexpected edit transaction query: ${query}`);
    },
    commit: async () => {},
    rollback: async () => {},
    release: () => {}
  });
  pool.execute = async (query) => {
    if (query.includes('FROM billings b') && query.includes('WHERE b.id = ?')) {
      return [[{ id: 42, payment_method: 'Card' }]];
    }
    throw new Error(`Unexpected billing query: ${query}`);
  };

  try {
    const bill = await updateBilling(42, {
      customers: [],
      products: [],
      exchanges: [],
      payment_type: 'FULL_PAYMENT',
      payment_method: 'Card',
      tax_mode: 'inclusive',
      sub_total: 250,
      discount_amount: 0,
      gst_amount: 0,
      total_amount: 250,
      cash_refund_amount: 100,
      paid_amount: 0
    });
    assert.equal(updateValues[5], 'Card');
    assert.equal(updateValues[6], 'inclusive');
    assert.equal(updateValues[14], 100);
    assert.match(updateQuery, /initial_paid_amount > 0 THEN payment_method/);
    assert.doesNotMatch(updateQuery, /initial_paid_amount = \?/);
    assert.equal(bill.payment_method, 'Card');
  } finally {
    pool.getConnection = originalGetConnection;
    pool.execute = originalExecute;
  }
});

test('editing a paid bill preserves payment history and recalculates its due', async () => {
  const originalGetConnection = pool.getConnection;
  const originalExecute = pool.execute;
  let updateValues;
  let updateQuery;
  pool.getConnection = async () => ({
    beginTransaction: async () => {},
    execute: async (query, values) => {
      if (query.includes('FROM billings WHERE id = ? FOR UPDATE')) {
        return [[{ id: 42, paid_amount: 125000, initial_paid_amount: 50000, tack_order_id: null }]];
      }
      if (query.includes('FROM billing_payments')) {
        return [[
          { payment_kind: 'PAYMENT', amount: 25000 },
          { payment_kind: 'PAYMENT', amount: 50000 }
        ]];
      }
      if (query.includes('FROM loan_customers')) return [[{ user_id: 17 }]];
      if (query.startsWith('UPDATE billings')) {
        updateQuery = query;
        updateValues = values;
        return [{ affectedRows: 1 }];
      }
      throw new Error(`Unexpected paid bill edit query: ${query}`);
    },
    commit: async () => {},
    rollback: async () => {},
    release: () => {}
  });
  pool.execute = async (query) => {
    if (query.includes('FROM billings b') && query.includes('WHERE b.id = ?')) {
      return [[{ id: 42, total_amount: 180000, paid_amount: 125000, initial_paid_amount: 50000, balance_due: 55000 }]];
    }
    throw new Error(`Unexpected paid bill result query: ${query}`);
  };

  try {
    const bill = await updateBilling(42, {
      customers: [],
      products: [],
      exchanges: [],
      payment_type: 'FULL_PAYMENT',
      payment_method: 'Card',
      tax_mode: 'exclusive',
      sub_total: 180000,
      discount_amount: 0,
      gst_amount: 0,
      total_amount: 180000,
      cash_refund_amount: 0,
      paid_amount: 125000
    });

    assert.equal(updateValues[11], 125000);
    assert.equal(updateValues[12], 180000);
    assert.equal(updateValues[13], 125000);
    assert.match(updateQuery, /initial_paid_amount > 0 THEN payment_method/);
    assert.doesNotMatch(updateQuery, /initial_paid_amount = \?/);
    assert.equal(bill.paid_amount, 125000);
    assert.equal(bill.balance_due, 55000);
    assert.equal(bill.initial_paid_amount, 50000);
  } finally {
    pool.getConnection = originalGetConnection;
    pool.execute = originalExecute;
  }
});

test('paid bill edits cannot reduce the total below an amount already collected', async () => {
  const originalGetConnection = pool.getConnection;
  let rolledBack = false;
  let billUpdated = false;
  pool.getConnection = async () => ({
    beginTransaction: async () => {},
    execute: async (query) => {
      if (query.includes('FROM billings WHERE id = ? FOR UPDATE')) {
        return [[{ id: 42, paid_amount: 125000, initial_paid_amount: 50000, tack_order_id: null }]];
      }
      if (query.includes('FROM billing_payments')) {
        return [[
          { payment_kind: 'PAYMENT', amount: 25000 },
          { payment_kind: 'PAYMENT', amount: 50000 }
        ]];
      }
      if (query.startsWith('UPDATE billings')) {
        billUpdated = true;
        return [{ affectedRows: 1 }];
      }
      throw new Error(`Unexpected paid bill edit query: ${query}`);
    },
    commit: async () => {},
    rollback: async () => { rolledBack = true; },
    release: () => {}
  });

  try {
    await assert.rejects(
      updateBilling(42, { total_amount: 100000, paid_amount: 125000, customers: [] }),
      (error) => error.code === 'BILL_TOTAL_BELOW_COLLECTED_HISTORY'
    );
    assert.equal(rolledBack, true);
    assert.equal(billUpdated, false);
  } finally {
    pool.getConnection = originalGetConnection;
  }
});

test('recorded take-order payments update the bill and order balances atomically', async () => {
  const originalGetConnection = pool.getConnection;
  const originalExecute = pool.execute;
  const events = [];
  let billUpdateValues;
  let orderUpdateValues;
  pool.getConnection = async () => ({
    beginTransaction: async () => events.push('begin'),
    execute: async (query, values) => {
      if (query.includes('FROM billings WHERE id = ? FOR UPDATE')) {
        return [[{
          id: 33,
          invoice_no: 'BILL-TEST',
          customers: JSON.stringify([{ name: 'Customer' }]),
          total_amount: 20752.79,
          paid_amount: 752.79,
          tack_order_id: 17
        }]];
      }
      if (query.includes('FROM fund_accounts WHERE id = ?')) return [[{ id: 1, is_active: 1 }]];
      if (query.includes('INSERT INTO billing_payments')) return [{ insertId: 5 }];
      if (query.includes('INSERT INTO fund_transactions')) return [{ insertId: 8 }];
      if (query.startsWith('UPDATE billings SET paid_amount')) {
        billUpdateValues = values;
        events.push('update-bill');
        return [{ affectedRows: 1 }];
      }
      if (query.startsWith('UPDATE tack_orders SET paid_amount')) {
        orderUpdateValues = values;
        events.push('update-order');
        return [{ affectedRows: 1 }];
      }
      throw new Error(`Unexpected payment query: ${query}`);
    },
    commit: async () => events.push('commit'),
    rollback: async () => events.push('rollback'),
    release: () => events.push('release')
  });
  pool.execute = async (query, values) => {
    if (query.includes('FROM billings b') && query.includes('WHERE b.id = ?')) {
      assert.deepEqual(values, [33]);
      return [[{
        id: 33,
        total_amount: 20752.79,
        paid_amount: 20752.79,
        balance_due: 0,
        tack_order_id: 17
      }]];
    }
    throw new Error(`Unexpected payment result query: ${query}`);
  };

  try {
    const bill = await recordBillingPayment(33, {
      payment_kind: 'PAYMENT',
      account_id: 1,
      amount: '20000.00',
      payment_method: 'Cash',
      payment_date: '2026-12-03 15:23:00',
      idempotency_key: 'take-order-17-payment-test'
    });

    assert.deepEqual(billUpdateValues, ['20752.79', '20752.79', 33]);
    assert.deepEqual(orderUpdateValues, ['20752.79', '0.00', 'Paid', 17]);
    assert.equal(bill.balance_due, 0);
    assert.deepEqual(events, ['begin', 'update-bill', 'update-order', 'commit', 'release']);
  } finally {
    pool.getConnection = originalGetConnection;
    pool.execute = originalExecute;
  }
});

test('existing unpaid bills are marked collected only once', async () => {
  const originalGetConnection = pool.getConnection;
  let migrationInsertCount = 0;
  let updateCount = 0;
  pool.getConnection = async () => ({
    beginTransaction: async () => {},
    execute: async (query, values) => {
      if (query.includes('INSERT IGNORE INTO billing_migrations')) {
        assert.deepEqual(values, ['mark-existing-bills-collected-v1']);
        migrationInsertCount += 1;
        return [{ affectedRows: migrationInsertCount === 1 ? 1 : 0 }];
      }
      if (query.startsWith('UPDATE billings SET paid_amount = total_amount')) {
        assert.match(query, /balance_due > 0 OR paid_amount < total_amount/);
        updateCount += 1;
        return [{ affectedRows: 3 }];
      }
      throw new Error(`Unexpected migration query: ${query}`);
    },
    commit: async () => {},
    rollback: async () => {},
    release: () => {}
  });

  try {
    await markExistingBillsCollectedOnce();
    await markExistingBillsCollectedOnce();
    assert.equal(updateCount, 1);
  } finally {
    pool.getConnection = originalGetConnection;
  }
});

test('legacy Take Order bills are restored to their advance balances only once', async () => {
  const originalGetConnection = pool.getConnection;
  let migrationInsertCount = 0;
  let updateCount = 0;
  let orderUpdateCount = 0;
  pool.getConnection = async () => ({
    beginTransaction: async () => {},
    execute: async (query, values) => {
      if (query.includes('INSERT IGNORE INTO billing_migrations')) {
        assert.deepEqual(values, ['repair-take-order-advance-balances-v1']);
        migrationInsertCount += 1;
        return [{ affectedRows: migrationInsertCount === 1 ? 1 : 0 }];
      }
      if (query.includes('UPDATE billings b')) {
        assert.match(query, /payment_type = 'FULL_PAYMENT'/);
        assert.match(query, /JOIN tack_orders t ON t\.id = b\.tack_order_id/);
        assert.match(query, /t\.advance_amount/);
        assert.match(query, /NOT EXISTS/);
        updateCount += 1;
        return [{ affectedRows: 2 }];
      }
      if (query.includes('UPDATE tack_orders t')) {
        assert.match(query, /JOIN billings b ON b\.tack_order_id = t\.id/);
        orderUpdateCount += 1;
        return [{ affectedRows: 2 }];
      }
      throw new Error(`Unexpected migration query: ${query}`);
    },
    commit: async () => {},
    rollback: async () => {},
    release: () => {}
  });

  try {
    await repairTakeOrderAdvanceBalancesOnce();
    await repairTakeOrderAdvanceBalancesOnce();
    assert.equal(updateCount, 1);
    assert.equal(orderUpdateCount, 1);
  } finally {
    pool.getConnection = originalGetConnection;
  }
});

test('take-order bills support legacy unit prices and record collection atomically', async () => {
  const originalGetConnection = pool.getConnection;
  const originalExecute = pool.execute;
  const insertValues = [];
  const events = [];
  let invoiceSequence = 0;
  let orderUpdateValues;
  const order = {
    id: 7,
    order_status: 'Ready',
    customer: JSON.stringify({ name: 'Customer', phone: '123', email: '', address: 'Shop street' }),
    items: JSON.stringify([{
      product_id: 3,
      product_name: 'Gold chain',
      quantity: 2,
      price: 1200,
      category: 'Chain',
      purity: '22K'
    }]),
    sub_total: 2400,
    discount_amount: 100,
    gst_amount: 0,
    total_amount: 2300,
    advance_amount: 500
  };
  pool.getConnection = async () => ({
    beginTransaction: async () => events.push('begin'),
    execute: async (query, values) => {
      if (query.includes('INSERT INTO billing_invoice_global_sequence')) {
        invoiceSequence += 1;
        return [{ affectedRows: 1 }];
      }
      if (query.includes('SELECT last_sequence FROM billing_invoice_global_sequence')) {
        return [[{ last_sequence: invoiceSequence }]];
      }
      if (query.includes('FROM tack_orders')) return [[order]];
      if (query.includes('FROM billings WHERE tack_order_id')) return [[]];
      if (query.includes('FROM loan_customers')) return [[{ user_id: 17 }]];
      if (query.includes('INSERT INTO billings')) {
        insertValues.push(...values);
        events.push('insert');
        return [{ insertId: 42 }];
      }
      if (query.startsWith('UPDATE tack_orders')) {
        orderUpdateValues = values;
        events.push('update-order');
        return [{ affectedRows: 1 }];
      }
      throw new Error(`Unexpected take-order billing query: ${query}`);
    },
    commit: async () => events.push('commit'),
    rollback: async () => events.push('rollback'),
    release: () => events.push('release')
  });
  pool.execute = async (query, values) => {
    if (query.includes('FROM billings b') && query.includes('WHERE b.id = ?')) {
      assert.deepEqual(values, [42]);
      return [[{
        id: 42,
        invoice_no: insertValues[0],
        tack_order_id: 7,
        total_amount: insertValues[9],
        paid_amount: insertValues[10],
        balance_due: insertValues[11]
      }]];
    }
    throw new Error(`Unexpected pool billing query: ${query}`);
  };

  try {
    const result = await createBillingFromTackOrder(7, {
      collected_amount: 1800,
      payment_method: 'Other'
    });
    const savedProducts = JSON.parse(insertValues[2]);
    assert.equal(result.created, true);
    assert.equal(result.bill.tack_order_id, 7);
    assert.match(insertValues[0], /^MS-\d{8}-001$/);
    assert.equal(insertValues[5], 'Other');
    assert.equal(insertValues[10], 2300);
    assert.equal(insertValues[11], 0);
    assert.equal(result.bill.paid_amount, 2300);
    assert.equal(result.bill.balance_due, 0);
    assert.deepEqual(orderUpdateValues, [2300, 0, 'Paid', 7]);
    assert.equal(insertValues[13], 17);
    assert.equal(savedProducts[0].price, 2400);
    assert.equal(savedProducts[0].quantity, 2);
    assert.deepEqual(events, ['begin', 'insert', 'update-order', 'commit', 'release']);

    const insertLength = insertValues.length;
    await assert.rejects(createBillingFromTackOrder(7, {
      collected_amount: 1800.01,
      payment_method: 'Other'
    }), {
      code: 'TACK_ORDER_BILL_DATA_INVALID',
      message: /cannot exceed the remaining balance/
    });
    assert.equal(insertValues.length, insertLength);
  } finally {
    pool.getConnection = originalGetConnection;
    pool.execute = originalExecute;
  }
});

test('take-order Exchange Gold collection uses the server-calculated remaining balance', async () => {
  const originalGetConnection = pool.getConnection;
  const originalExecute = pool.execute;
  const insertValues = [];
  let invoiceSequence = 0;
  const order = {
    id: 7,
    order_status: 'Ready',
    customer: JSON.stringify({ name: 'Customer', phone: '123', email: '', address: 'Shop street' }),
    items: JSON.stringify([{
      product_id: 3,
      product_name: 'Gold chain',
      quantity: 1,
      total_price: 2400
    }]),
    sub_total: 2400,
    gst_included: true,
    gst_rate: 10,
    discount_amount: 100,
    gst_amount: 240,
    total_amount: 2540,
    advance_amount: 500
  };
  pool.getConnection = async () => ({
    beginTransaction: async () => {},
    execute: async (query, values) => {
      if (query.includes('INSERT INTO billing_invoice_global_sequence')) {
        invoiceSequence += 1;
        return [{ affectedRows: 1 }];
      }
      if (query.includes('SELECT last_sequence FROM billing_invoice_global_sequence')) {
        return [[{ last_sequence: invoiceSequence }]];
      }
      if (query.includes('FROM tack_orders')) return [[order]];
      if (query.includes('FROM billings WHERE tack_order_id')) return [[]];
      if (query.includes('FROM loan_customers')) return [[{ user_id: 17 }]];
      if (query.includes('INSERT INTO billings')) {
        insertValues.push(...values);
        return [{ insertId: 43 }];
      }
      if (query.startsWith('UPDATE tack_orders')) {
        assert.deepEqual(values, [2420, 0, 'Paid', 7]);
        return [{ affectedRows: 1 }];
      }
      throw new Error(`Unexpected take-order billing query: ${query}`);
    },
    commit: async () => {},
    rollback: async () => {},
    release: () => {}
  });
  pool.execute = async (query, values) => {
    if (query.includes('FROM billings b') && query.includes('WHERE b.id = ?')) {
      assert.deepEqual(values, [43]);
      return [[{
        id: 43,
        payment_type: insertValues[4],
        total_amount: insertValues[9],
        paid_amount: insertValues[10],
        balance_due: insertValues[11]
      }]];
    }
    throw new Error(`Unexpected pool billing query: ${query}`);
  };

  try {
    const result = await createBillingFromTackOrder(7, {
      payment_type: 'EXCHANGE_GOLD',
      collected_amount: 1920.01,
      collect_remaining: true,
      exchanges: [{ product_name: 'Gold exchange item', credit_amount: 100 }]
    });
    const savedExchanges = JSON.parse(insertValues[3]);
    assert.match(insertValues[0], /^MS-\d{8}-001$/);
    assert.equal(insertValues[4], 'EXCHANGE_GOLD');
    assert.equal(insertValues[8], 220);
    assert.equal(insertValues[9], 2420);
    assert.equal(insertValues[10], 2420);
    assert.equal(insertValues[11], 0);
    assert.equal(savedExchanges[0].credit_amount, 100);
    assert.equal(result.bill.balance_due, 0);
  } finally {
    pool.getConnection = originalGetConnection;
    pool.execute = originalExecute;
  }
});

test('take-order bill retries return the existing bill without creating a duplicate', async () => {
  const originalGetConnection = pool.getConnection;
  const originalExecute = pool.execute;
  const events = [];
  pool.getConnection = async () => ({
    beginTransaction: async () => events.push('begin'),
    execute: async (query) => {
      if (query.includes('FROM tack_orders')) return [[{ id: 7, order_status: 'Bill Completed' }]];
      if (query.includes('FROM billings WHERE tack_order_id')) return [[{ id: 42 }]];
      if (query.includes('FROM loan_customers')) return [[{ user_id: 17 }]];
      throw new Error(`Unexpected take-order billing query: ${query}`);
    },
    commit: async () => events.push('commit'),
    rollback: async () => events.push('rollback'),
    release: () => events.push('release')
  });
  pool.execute = async (query, values) => {
    if (query.includes('FROM billings b') && query.includes('WHERE b.id = ?')) {
      assert.deepEqual(values, [42]);
      return [[{ id: 42, tack_order_id: 7 }]];
    }
    throw new Error(`Unexpected pool billing query: ${query}`);
  };

  try {
    const result = await createBillingFromTackOrder(7);
    assert.equal(result.created, false);
    assert.equal(result.bill.id, 42);
    assert.deepEqual(events, ['begin', 'commit', 'release']);
  } finally {
    pool.getConnection = originalGetConnection;
    pool.execute = originalExecute;
  }
});

test('take-order bills cannot be created before the order is ready', async () => {
  const originalGetConnection = pool.getConnection;
  const events = [];
  pool.getConnection = async () => ({
    beginTransaction: async () => events.push('begin'),
    execute: async (query) => {
      if (query.includes('FROM tack_orders')) return [[{ id: 7, order_status: 'Confirmed' }]];
      if (query.includes('FROM billings WHERE tack_order_id')) return [[]];
      if (query.includes('FROM loan_customers')) return [[{ user_id: 17 }]];
      throw new Error(`Unexpected take-order billing query: ${query}`);
    },
    commit: async () => events.push('commit'),
    rollback: async () => events.push('rollback'),
    release: () => events.push('release')
  });

  try {
    await assert.rejects(createBillingFromTackOrder(7), {
      code: 'TACK_ORDER_NOT_READY'
    });
    assert.deepEqual(events, ['begin', 'rollback', 'release']);
  } finally {
    pool.getConnection = originalGetConnection;
  }
});
