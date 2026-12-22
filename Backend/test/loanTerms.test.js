const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeConditions } = require('../src/controllers/loanTermsController');

test('normalizes bilingual loan conditions and allows either language', () => {
  const result = normalizeConditions([
    { english: '  Bring the original receipt.  ', tamil: '  அசல் ரசீதை கொண்டு வரவும்.  ' },
    { english: '', tamil: 'தமிழ் மட்டும்' }
  ]);

  assert.equal(result.error, undefined);
  assert.deepEqual(result.conditions, [
    { english: 'Bring the original receipt.', tamil: 'அசல் ரசீதை கொண்டு வரவும்.' },
    { english: '', tamil: 'தமிழ் மட்டும்' }
  ]);
});

test('rejects empty clauses, malformed entries, excessive clauses, and overlong text', () => {
  assert.match(normalizeConditions([{ english: ' ', tamil: '' }]).error, /must contain/i);
  assert.match(normalizeConditions([null]).error, /invalid/i);
  assert.match(normalizeConditions(Array.from({ length: 41 }, () => ({
    english: 'Condition',
    tamil: ''
  }))).error, /at most/i);
  assert.match(normalizeConditions([{
    english: 'x'.repeat(1501),
    tamil: ''
  }]).error, /1500 characters/i);
});

test('allows an empty list to clear all configured loan conditions', () => {
  assert.deepEqual(normalizeConditions([]), { conditions: [] });
});
