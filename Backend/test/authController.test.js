const assert = require('node:assert/strict');
const test = require('node:test');
const authRouter = require('../src/router/authRouter');
const {
  createManagedUser,
  googleLogin,
  updateManagedUser
} = require('../src/controllers/authController');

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

test('requires a Google credential before attempting OAuth sign-in', async () => {
  const response = createResponse();
  await googleLogin({ body: {} }, response, assert.fail);

  assert.equal(response.statusCode, 400);
  assert.equal(response.body.message, 'A Google credential is required');
});

test('exposes Google sign-in as a public POST route', () => {
  const route = authRouter.stack.find((layer) => layer.route?.path === '/google-login');

  assert.ok(route);
  assert.equal(route.route.methods.post, true);
  assert.equal(route.route.stack.length, 1);
});
