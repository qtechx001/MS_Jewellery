const assert = require('node:assert/strict');
const test = require('node:test');
const { getReport, readFilters } = require('../src/controllers/reportsController');

test('reads valid report filters and applies pagination defaults', () => {
  assert.deepEqual(readFilters({
    startDate: '2025-01-01',
    endDate: '2025-01-31',
    search: '  Asha  ',
    status: 'Active',
    paymentMethod: 'Cash',
    shop: 'MS Jewellery'
  }), {
    filters: {
      startDate: '2025-01-01',
      endDate: '2025-01-31',
      page: 1,
      limit: 25,
      search: 'Asha',
      status: 'Active',
      paymentMethod: 'Cash',
      shop: 'MS Jewellery'
    }
  });
});

test('rejects invalid date ranges, pagination, and oversized searches', () => {
  for (const query of [
    { startDate: '2025-02-31', endDate: '2025-03-01' },
    { page: '0' },
    { limit: '101' },
    { search: 'x'.repeat(101) }
  ]) {
    assert.ok(readFilters(query).error);
  }
});

test('rejects non-string filter values', () => {
  assert.ok(readFilters({ search: ['loan', 'customer'] }).error);
  assert.ok(readFilters({ status: { $ne: '' } }).error);
});

test('rejects the removed dealer report type', async () => {
  const response = {
    statusCode: 200,
    body: null,
    status(statusCode) { this.statusCode = statusCode; return this; },
    json(body) { this.body = body; return this; }
  };
  await getReport({ query: { type: 'dealers' } }, response, assert.fail);
  assert.equal(response.statusCode, 400);
  assert.equal(response.body.message, 'Select a valid report type');
});
