const assert = require('node:assert/strict');
const test = require('node:test');
const { createManagedUser, updateManagedUser } = require('../src/controllers/authController');

function createResponse() {
  return {
    statusCode: 200,
    body: null,
    status(statusCode) { this.statusCode = statusCode; return this; },
    json(body) { this.body = body; return this; }
  };
}

test('rejects creating dealer-role accounts after dealer feature removal', async () => {
  const response = createResponse();
  await createManagedUser({
    body: {
      username: 'former-dealer',
      name: 'Former Dealer',
      email: 'former-dealer@example.com',
      password: 'secure-password',
      role: 'dealer'
    }
  }, response, assert.fail);

  assert.equal(response.statusCode, 400);
  assert.equal(response.body.message, 'Role must be admin, manager, or user');
});

test('rejects assigning the removed dealer role to existing accounts', async () => {
  const response = createResponse();
  await updateManagedUser({
    params: { id: '2' },
    body: {
      username: 'customer',
      name: 'Customer',
      email: 'customer@example.com',
      role: 'dealer'
    }
  }, response, assert.fail);

  assert.equal(response.statusCode, 400);
  assert.equal(response.body.message, 'Role must be admin, manager, or user');
});
