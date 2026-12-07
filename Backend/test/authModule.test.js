const assert = require('node:assert/strict');
const test = require('node:test');
const { pool } = require('../src/config/db');
const {
  findBillingCustomerByPhone,
  saveBillingCustomersToUsers
} = require('../src/modules/authModule');

test('billing customer lookup matches Indian phone variants', async () => {
  const originalExecute = pool.execute;
  let queriedPhones = [];
  pool.execute = async (query, values) => {
    queriedPhones = values;
    return [[{
      user_id: 24,
      name: 'Existing Customer',
      phone: '919876543210',
      email: 'customer@example.com',
      address: 'Shop street',
      role: 'user',
      status: 'Active'
    }]];
  };

  try {
    const customer = await findBillingCustomerByPhone('98765 43210');
    assert.ok(queriedPhones.includes('919876543210'));
    assert.equal(customer.name, 'Existing Customer');
    assert.equal(customer.address, 'Shop street');
  } finally {
    pool.execute = originalExecute;
  }
});

test('new billing customers are stored as inactive user profiles', async () => {
  const statements = [];
  const connection = {
    execute: async (query, values) => {
      statements.push({ query, values });
      if (query.includes('SELECT user_id, name, phone, email, address')) return [[]];
      if (query.includes('SELECT user_id FROM users WHERE email = ? LIMIT 1')) return [[]];
      if (query.includes('INSERT INTO users')) return [{ insertId: 25 }];
      throw new Error(`Unexpected user query: ${query}`);
    }
  };

  await saveBillingCustomersToUsers(connection, [{
    name: 'New Customer',
    phone: '+91 98765-43210',
    email: 'New.Customer@example.com',
    address: 'Market road'
  }]);

  const insert = statements.find(({ query }) => query.includes('INSERT INTO users'));
  assert.ok(insert);
  assert.deepEqual(insert.values.slice(0, 4), [
    'billing-919876543210',
    'New Customer',
    'new.customer@example.com',
    '919876543210'
  ]);
  assert.match(insert.values[4], /^\$2[aby]\$/);
  assert.equal(insert.values[5], 'Market road');
  assert.match(insert.query, /'user', 'Inactive'/);
});

test('billing saves do not overwrite active user accounts', async () => {
  const statements = [];
  const connection = {
    execute: async (query, values) => {
      statements.push({ query, values });
      if (query.includes('SELECT user_id, name, phone, email, address, role, status')) {
        return [[{
          user_id: 24,
          name: 'Account Holder',
          phone: '9876543210',
          email: 'account@example.com',
          address: 'Home address',
          role: 'user',
          status: 'Active'
        }]];
      }
      throw new Error(`Unexpected user query: ${query}`);
    }
  };

  await saveBillingCustomersToUsers(connection, [{
    name: 'Different Bill Name',
    phone: '9876543210',
    email: 'different@example.com',
    address: 'Different address'
  }]);

  assert.equal(statements.length, 1);
});
