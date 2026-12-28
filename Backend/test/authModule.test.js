const assert = require('node:assert/strict');
const test = require('node:test');
const jwt = require('jsonwebtoken');
const { pool } = require('../src/config/db');
const {
  createAccessToken,
  findBillingCustomerByPhone,
  hasCurrentSessionVersion,
  invalidateUserSessions,
  initializeAuthModule,
  listBillingCustomers,
  saveBillingCustomersToUsers,
  updatePasswordHash
} = require('../src/modules/authModule');

test('access tokens carry the current session version', () => {
  const originalSecret = process.env.JWT_SECRET;
  const originalExpiry = process.env.JWT_EXPIRES_IN;
  process.env.JWT_SECRET = 'auth-module-test-secret';
  process.env.JWT_EXPIRES_IN = '1h';

  try {
    const token = createAccessToken({
      user_id: 12,
      role: 'admin',
      session_version: 4
    });
    const claims = jwt.verify(token, process.env.JWT_SECRET);
    assert.equal(claims.session_version, 4);
    assert.equal(hasCurrentSessionVersion(claims, { session_version: 4 }), true);
    assert.equal(hasCurrentSessionVersion(claims, { session_version: 5 }), false);
    assert.equal(hasCurrentSessionVersion({ user_id: 12 }, { session_version: 4 }), false);
  } finally {
    if (originalSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalSecret;
    if (originalExpiry === undefined) delete process.env.JWT_EXPIRES_IN;
    else process.env.JWT_EXPIRES_IN = originalExpiry;
  }
});

test('password changes and logout increment the session version', async () => {
  const originalExecute = pool.execute;
  const statements = [];
  pool.execute = async (query, values) => {
    statements.push({ query, values });
    return [{ affectedRows: 1 }];
  };

  try {
    await updatePasswordHash(12, 'hashed-password');
    assert.equal(await invalidateUserSessions(12), true);

    assert.match(statements[0].query, /password_hash = \?, session_version = session_version \+ 1/);
    assert.deepEqual(statements[0].values, ['hashed-password', 12]);
    assert.match(statements[1].query, /session_version = session_version \+ 1/);
    assert.deepEqual(statements[1].values, [12]);
  } finally {
    pool.execute = originalExecute;
  }
});

test('auth initialization migrates existing users to session versions and alternate phones', async () => {
  const originalQuery = pool.query;
  const statements = [];
  pool.query = async (query) => {
    statements.push(query);
    if (query.includes("LIKE 'session_version'")) return [[]];
    if (query.includes("LIKE 'alternate_phone'")) return [[]];
    if (query.includes('SHOW COLUMNS FROM users LIKE')) return [[{ Field: 'existing_column' }]];
    return [[]];
  };

  try {
    await initializeAuthModule();
    assert.ok(statements.some((query) => query.includes(
      'ALTER TABLE users ADD COLUMN session_version INT UNSIGNED NOT NULL DEFAULT 0'
    )));
    assert.ok(statements.some((query) => query.includes(
      'ALTER TABLE users ADD COLUMN alternate_phone VARCHAR(32) NULL AFTER phone'
    )));
    assert.ok(statements.some((query) => query.includes(
      'session_version INT UNSIGNED NOT NULL DEFAULT 0'
    )));
  } finally {
    pool.query = originalQuery;
  }
});

test('billing customer lookup matches Indian phone variants', async () => {
  const originalExecute = pool.execute;
  let queriedPhones = [];
  pool.execute = async (query, values) => {
    assert.match(query, /alternate_phone/);
    queriedPhones = values;
    return [[{
      user_id: 24,
      name: 'Existing Customer',
      phone: '919876543210',
      alternate_phone: '9123456789',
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
      if (query.includes('SELECT user_id, name, phone, alternate_phone, email, address')) return [[]];
      if (query.includes('SELECT user_id FROM users WHERE email = ? LIMIT 1')) return [[]];
      if (query.includes('INSERT INTO users')) return [{ insertId: 25 }];
      throw new Error(`Unexpected user query: ${query}`);
    }
  };

  await saveBillingCustomersToUsers(connection, [{
    name: 'New Customer',
    phone: '+91 98765-43210',
    alternate_phone: '+91 90000 11111',
    email: 'New.Customer@example.com',
    address: 'Market road'
  }]);

  const insert = statements.find(({ query }) => query.includes('INSERT INTO users'));
  assert.ok(insert);
  assert.deepEqual(insert.values.slice(0, 5), [
    'billing-919876543210',
    'New Customer',
    'new.customer@example.com',
    '919876543210',
    '+91 90000 11111'
  ]);
  assert.match(insert.values[5], /^\$2[aby]\$/);
  assert.equal(insert.values[6], 'Market road');
  assert.match(insert.query, /'user', 'Inactive'/);
});

test('billing customer export includes alternate mobile numbers', async () => {
  const originalExecute = pool.execute;
  const expectedCustomers = [{
    name: 'Customer One',
    phone: '9876543210',
    alternate_phone: '9123456789',
    email: 'customer@example.com',
    address: 'Shop street'
  }];
  pool.execute = async (query) => {
    assert.match(query, /SELECT name, phone, alternate_phone, email, address/);
    return [expectedCustomers];
  };

  try {
    assert.deepEqual(await listBillingCustomers(), expectedCustomers);
  } finally {
    pool.execute = originalExecute;
  }
});

test('inactive billing profiles can update their alternate mobile', async () => {
  const statements = [];
  const connection = {
    execute: async (query, values) => {
      statements.push({ query, values });
      if (query.includes('SELECT user_id, name, phone, alternate_phone, email, address, role, status')) {
        return [[{
          user_id: 24,
          name: 'Existing Customer',
          phone: '9876543210',
          alternate_phone: '9123456789',
          email: 'customer@example.com',
          address: 'Shop street',
          role: 'user',
          status: 'Inactive'
        }]];
      }
      if (query.includes('SELECT user_id FROM users WHERE email = ? AND user_id <> ? LIMIT 1')) return [[]];
      if (query.includes('UPDATE users SET name = ?, alternate_phone = ?, email = ?, address = ?')) return [{ affectedRows: 1 }];
      throw new Error(`Unexpected user query: ${query}`);
    }
  };

  await saveBillingCustomersToUsers(connection, [{
    name: 'Updated Customer',
    phone: '9876543210',
    alternate_phone: '9000012345',
    email: 'customer@example.com',
    address: 'Shop street'
  }]);

  const update = statements.find(({ query }) => query.includes('UPDATE users SET'));
  assert.deepEqual(update.values, ['Updated Customer', '9000012345', 'customer@example.com', 'Shop street', 24]);
});

test('billing saves do not overwrite active user accounts', async () => {
  const statements = [];
  const connection = {
    execute: async (query, values) => {
      statements.push({ query, values });
      if (query.includes('SELECT user_id, name, phone, alternate_phone, email, address, role, status')) {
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
