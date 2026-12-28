import assert from "node:assert/strict";
import test from "node:test";
import {
  BILLING_CUSTOMER_HEADERS,
  getBillingCustomerImportEntries
} from "../src/Admin/Pages/billingCustomerSpreadsheet.js";

test("parses customer-only import rows and normalizes email", () => {
  const entries = getBillingCustomerImportEntries([
    BILLING_CUSTOMER_HEADERS,
    ["Malar", "+91 98765 43210", "98765 11111", "MALAR@EXAMPLE.COM", "12 Gold Street"]
  ]);

  assert.deepEqual(entries, [{
    rowNumber: 2,
    customer: {
      name: "Malar",
      phone: "+91 98765 43210",
      alternate_phone: "98765 11111",
      email: "malar@example.com",
      address: "12 Gold Street"
    }
  }]);
});

test("accepts existing customer workbooks without an alternate mobile column", () => {
  const entries = getBillingCustomerImportEntries([
    ["Name", "Phone", "Email", "Address"],
    ["Malar", "9876543210", "malar@example.com", "12 Gold Street"]
  ]);

  assert.equal(entries[0].customer.alternate_phone, "");
});

test("rejects missing required columns and invalid customer-only rows", () => {
  assert.throws(
    () => getBillingCustomerImportEntries([["Name"], ["Malar"]]),
    /Missing columns: Phone/
  );
  assert.throws(
    () => getBillingCustomerImportEntries([
      BILLING_CUSTOMER_HEADERS,
      ["Malar", "123", "", "bad-email", ""]
    ]),
    /valid phone number/
  );
  assert.throws(
    () => getBillingCustomerImportEntries([
      BILLING_CUSTOMER_HEADERS,
      ["Malar", "9876543210", "bad-mobile", "", ""]
    ]),
    /valid alternate mobile number/
  );
  assert.throws(
    () => getBillingCustomerImportEntries([
      BILLING_CUSTOMER_HEADERS,
      ["Malar", "9876543210", "", "", ""],
      ["Another", "987 654 3210", "", "", ""]
    ]),
    /appears more than once/
  );
});
