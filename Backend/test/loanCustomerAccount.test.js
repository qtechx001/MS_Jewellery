const assert = require('node:assert/strict');
const test = require('node:test');
const bcrypt = require('bcryptjs');
const { pool } = require('../src/config/db');
const { createUser, insertUser } = require('../src/modules/authModule');
const { createLoanCustomer } = require('../src/modules/loanCustomerModule');
const { normalizeCustomer } = require('../src/controllers/loanCustomerController');

test('allows optional customer details and photos to be omitted', () => {
  const { customer, error } = normalizeCustomer({
    full_name: 'Gold Customer',
    mobile: '9876543210',
    gender: 'Female'
  });

  assert.equal(error, undefined);
  assert.equal(customer.email, null);
  assert.equal(customer.address, null);
  assert.equal(customer.city, null);
  assert.equal(customer.district, null);
  assert.equal(customer.state, null);
  assert.equal(customer.pincode, null);
  assert.equal(customer.guarantor_name, null);
  assert.equal(customer.guarantor_mobile, null);
  assert.equal(customer.guarantor_relationship, null);
  assert.equal(customer.guarantor_address, null);
  assert.equal(customer.photo_url, null);
});

test('normalizes primary mobile and email before duplicate checks', () => {
  const { customer, error } = normalizeCustomer({
    full_name: 'Gold Customer',
    mobile: ' +91 (98765) 43210 ',
    email: ' CUSTOMER@EXAMPLE.COM ',
    gender: 'Female'
  });

  assert.equal(error, undefined);
  assert.equal(customer.mobile, '+919876543210');
  assert.equal(customer.email, 'customer@example.com');
});

test('normalizes Aadhaar and PAN document numbers before saving', () => {
  const aadhaar = normalizeCustomer({
    full_name: 'Gold Customer',
    mobile: '9876543210',
    gender: 'Female',
    kyc_document_type: 'aadhaar',
    kyc_document_number: '2345 6789 0123'
  });
  const pan = normalizeCustomer({
    full_name: 'Gold Customer',
    mobile: '9876543210',
    gender: 'Female',
    kyc_document_type: 'PAN',
    kyc_document_number: ' qwert1234a '
  });

  assert.equal(aadhaar.error, undefined);
  assert.equal(aadhaar.customer.kyc_document_number, '234567890123');
  assert.equal(pan.error, undefined);
  assert.equal(pan.customer.kyc_document_type, 'pan');
  assert.equal(pan.customer.kyc_document_number, 'QWERT1234A');
});

test('rejects malformed document numbers and incomplete document details', () => {
  const base = { full_name: 'Gold Customer', mobile: '9876543210', gender: 'Female' };
  const invalidAadhaar = normalizeCustomer({
    ...base,
    kyc_document_type: 'aadhaar',
    kyc_document_number: '012345678901'
  });
  const invalidPan = normalizeCustomer({
    ...base,
    kyc_document_type: 'pan',
    kyc_document_number: 'ABCDE12345'
  });
  const missingNumber = normalizeCustomer({ ...base, kyc_document_type: 'pan' });
  const missingType = normalizeCustomer({ ...base, kyc_document_number: 'QWERT1234A' });

  assert.match(invalidAadhaar.error, /12 digits/);
  assert.match(invalidPan.error, /ABCDE1234F/);
  assert.match(missingNumber.error, /document type and enter its document number together/);
  assert.match(missingType.error, /document type and enter its document number together/);
});

test('validates numbers for every supported government document type', () => {
  const base = { full_name: 'Gold Customer', mobile: '9876543210', gender: 'Female' };
  const validDocuments = [
    ['aadhaar', '234567890123'],
    ['pan', 'QWERT1234A'],
    ['voter_id', 'ABC1234567'],
    ['driving_license', 'TN-0120110001234'],
    ['passport', 'N1234567'],
    ['ration_card', 'TN/12345'],
    ['other', 'GOV/123']
  ];

  for (const [type, number] of validDocuments) {
    const { customer, error } = normalizeCustomer({
      ...base,
      kyc_document_type: type,
      kyc_document_number: number
    });
    assert.equal(error, undefined, `${type} should accept a correctly formatted number`);
    assert.equal(customer.kyc_document_number, number);
    assert.match(normalizeCustomer({
      ...base,
      kyc_document_type: type,
      kyc_document_number: '***'
    }).error, /number|format|digits|letters/i, `${type} should reject malformed input`);
  }
});

test('creates an active customer user with a bcrypt-hashed password', async () => {
  let insertedValues;
  const connection = {
    async execute(_query, values) {
      insertedValues = values;
      return [{ insertId: 14 }];
    }
  };

  const userId = await insertUser(connection, {
    username: 'gold.customer',
    name: 'Gold Customer',
    email: 'customer@example.com',
    phone: '9876543210',
    password: 'customer-pass-123',
    status: 'Active',
    role: 'user'
  });

  assert.equal(userId, 14);
  assert.equal(insertedValues[0], 'gold.customer');
  assert.equal(insertedValues[1], 'Gold Customer');
  assert.equal(insertedValues[2], 'customer@example.com');
  assert.equal(insertedValues[3], '9876543210');
  assert.equal(await bcrypt.compare('customer-pass-123', insertedValues[4]), true);
  assert.equal(insertedValues[5], 'user');
  assert.equal(insertedValues[6], 'Active');
});

test('links a self-registered user only to a matching loan customer profile', async () => {
  const originalGetConnection = pool.getConnection;
  const originalExecute = pool.execute;
  const queries = [];
  const connection = {
    async beginTransaction() {},
    async commit() {},
    async rollback() {},
    release() {},
    async execute(query) {
      queries.push(query);
      return [{ insertId: 25 }, []];
    }
  };
  pool.getConnection = async () => connection;
  pool.execute = async () => [[{
    user_id: 25,
    username: 'gold.customer',
    role: 'user',
    status: 'Active'
  }], []];

  try {
    await createUser({
      username: 'gold.customer',
      email: 'customer@example.com',
      phone: '+91 (98765) 43210',
      password: 'customer-pass-123',
      status: 'Active'
    });

    assert.match(queries[1], /UPDATE loan_customers/);
    assert.match(queries[1], /LOWER\(TRIM\(email\)\) = \?/);
    assert.match(queries[1], /TRIM\(mobile\)/);
  } finally {
    pool.getConnection = originalGetConnection;
    pool.execute = originalExecute;
  }
});

test('creates a loan customer without creating an account or using the mobile as a password', async () => {
  const originalGetConnection = pool.getConnection;
  const originalExecute = pool.execute;
  const executedQueries = [];
  let insertedCustomerValues;
  const connection = {
    async beginTransaction() {},
    async commit() {},
    async rollback() {},
    release() {},
    async execute(query, values) {
      executedQueries.push(query);
      if (query.includes('SELECT id, customer_code, full_name, mobile, email')) return [[], []];
      if (query.includes('SELECT user_id, phone, email')) return [[], []];
      if (query.includes('INSERT INTO loan_customers')) {
        insertedCustomerValues = values;
        return [{ insertId: 14 }, []];
      }
      return [{ affectedRows: 1 }, []];
    }
  };
  pool.getConnection = async () => connection;
  pool.execute = async (query) => {
    assert.match(query, /FROM loan_customers WHERE id = \?/);
    return [[{ id: 14, user_id: null, full_name: 'Gold Customer' }], []];
  };

  try {
    const customer = await createLoanCustomer({
      full_name: 'Gold Customer',
      mobile: '9876543210',
      email: null,
      gender: 'Female'
    });

    assert.equal(customer.user_id, null);
    assert.equal(insertedCustomerValues[0], null);
    assert.equal(executedQueries.some((query) => /INSERT INTO users/i.test(query)), false);
  } finally {
    pool.getConnection = originalGetConnection;
    pool.execute = originalExecute;
  }
});
