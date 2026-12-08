import assert from "node:assert/strict";
import test from "node:test";
import { getCustomerHealthStatus } from "../src/Admin/Pages/customerHealth.js";

const customer = { phone: "91 77744 11000", email: "customer@example.com" };
const today = new Date(2026, 11, 8);

test("classifies customers with no outstanding bills or open loans as Good", () => {
  assert.equal(getCustomerHealthStatus(customer, {
    loans: [{ phone: "7774411000", loan_status: "Completed", release_status: "Released" }],
    bills: [{ phone: "7774411000", balanceDue: 0 }],
    orders: []
  }, today), "Good");
});

test("classifies current bills, unpaid orders, and incomplete loans as Average", () => {
  const records = {
    loans: [{ phone: "7774411000", loan_status: "Pending", outstanding_principal: 1000 }],
    bills: [{ phone: "7774411000", balanceDue: 100, date: "2026-11-30" }],
    orders: [{ phone: "7774411000", balanceDue: 50 }]
  };

  assert.equal(getCustomerHealthStatus(customer, records, today), "Average");
});

test("classifies overdue loans and bills unpaid for three months as Bad", () => {
  assert.equal(getCustomerHealthStatus(customer, {
    loans: [{
      phone: "7774411000",
      loan_status: "Active",
      release_status: "Not Ready",
      maturity_date: "2026-12-01",
      outstanding_principal: 1000
    }],
    bills: [],
    orders: []
  }, today), "Bad");
  assert.equal(getCustomerHealthStatus(customer, {
    loans: [],
    bills: [{ phone: "7774411000", balanceDue: 1, date: "2026-09-08" }],
    orders: []
  }, today), "Bad");
});

test("keeps a bill less than three months overdue at Average", () => {
  assert.equal(getCustomerHealthStatus(customer, {
    loans: [],
    bills: [{ phone: "7774411000", balanceDue: 1, date: "2026-09-09" }],
    orders: []
  }, today), "Average");
});
