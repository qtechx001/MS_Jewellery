const assert = require('node:assert/strict');
const test = require('node:test');
const jwt = require('jsonwebtoken');
const { pool } = require('../src/config/db');
const requireAdmin = require('../src/middleware/requireAdmin');
const requireAuthenticatedUser = require('../src/middleware/requireAuthenticatedUser');
const requireUser = require('../src/middleware/requireUser');

const TEST_SECRET = 'session-revocation-test-secret';

function createResponse() {
  return {
    statusCode: null,
    body: null,
    status(statusCode) {
      this.statusCode = statusCode;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    }
  };
}

async function invokeMiddleware(middleware, role, tokenVersion) {
  const token = jwt.sign({
    user_id: 7,
    role,
    session_version: tokenVersion
  }, TEST_SECRET);
  const req = {
    get: () => `Bearer ${token}`
  };
  const res = createResponse();
  let nextCalled = false;

  await middleware(req, res, () => {
    nextCalled = true;
  });

  return { req, res, nextCalled };
}

test('all authentication middleware reject revoked tokens and hide session versions', async () => {
  const originalSecret = process.env.JWT_SECRET;
  const originalExecute = pool.execute;
  process.env.JWT_SECRET = TEST_SECRET;
  pool.execute = async () => [[{
    user_id: 7,
    username: 'admin',
    name: 'Admin',
    email: 'admin@example.com',
    phone: null,
    role: 'admin',
    status: 'Active',
    created_at: new Date(),
    session_version: 2
  }]];

  try {
    for (const [middleware, role] of [
      [requireAdmin, 'admin'],
      [requireUser, 'admin'],
      [requireAuthenticatedUser, 'user']
    ]) {
      const result = await invokeMiddleware(middleware, role, 1);
      assert.equal(result.nextCalled, false);
      assert.equal(result.res.statusCode, 401);
      assert.match(result.res.body.message, /session is no longer valid/i);
    }

    const currentAdmin = await invokeMiddleware(requireAdmin, 'admin', 2);
    assert.equal(currentAdmin.nextCalled, true);
    assert.equal(
      Object.prototype.hasOwnProperty.call(currentAdmin.req.adminUser, 'session_version'),
      false
    );
  } finally {
    pool.execute = originalExecute;
    if (originalSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalSecret;
  }
});
