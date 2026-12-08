import assert from "node:assert/strict";
import test from "node:test";
import { matchesBillDueFilter } from "../src/Admin/Pages/billingFilters.js";

test("due filter includes only bills with an outstanding balance", () => {
  assert.equal(matchesBillDueFilter({ balance_due: 68000 }, "DUE"), true);
  assert.equal(matchesBillDueFilter({ balance_due: 0 }, "DUE"), false);
  assert.equal(matchesBillDueFilter({ balance_due: -1 }, "DUE"), false);
});

test("settled filter handles bills whose balance is not reported", () => {
  assert.equal(matchesBillDueFilter({ total_amount: 100, paid_amount: 100 }, "SETTLED"), true);
  assert.equal(matchesBillDueFilter({ total_amount: 100, paid_amount: 60 }, "SETTLED"), false);
});

test("all due statuses leaves bills unchanged", () => {
  assert.equal(matchesBillDueFilter({}, "ALL"), true);
});
