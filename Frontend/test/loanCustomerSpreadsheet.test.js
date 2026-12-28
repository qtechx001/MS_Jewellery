import assert from "node:assert/strict";
import test from "node:test";
import {
  CUSTOMER_IMPORT_COLUMNS,
  getCustomerImportEntries
} from "../src/Admin/Loanmanagements/loanCustomerSpreadsheet.js";

function rowFor(customer) {
  return CUSTOMER_IMPORT_COLUMNS.map(({ field }) => customer[field] ?? "");
}

test("parses customer template rows and Excel serial dates", () => {
  const [entry] = getCustomerImportEntries([
    CUSTOMER_IMPORT_COLUMNS.map(({ header }) => header),
    rowFor({
      full_name: "Malar",
      mobile: "9876543210",
      gender: "female",
      date_of_birth: "45292"
    })
  ]);

  assert.equal(entry.rowNumber, 2);
  assert.equal(entry.customer.full_name, "Malar");
  assert.equal(entry.customer.customer_type, "Individual");
  assert.equal(entry.customer.gender, "Female");
  assert.equal(entry.customer.date_of_birth, "2024-01-01");
  assert.equal(entry.customer.kyc_status, "Pending");
});

test("requires the import columns and validates required customer fields", () => {
  assert.throws(
    () => getCustomerImportEntries([["Full Name", "Mobile"], ["Malar", "9876543210"]]),
    /Missing columns: Gender/
  );
  assert.throws(
    () => getCustomerImportEntries([
      CUSTOMER_IMPORT_COLUMNS.map(({ header }) => header),
      rowFor({ full_name: "Malar", mobile: "123", gender: "" })
    ]),
    /Gender must be Male, Female, or Other/
  );
  assert.throws(
    () => getCustomerImportEntries([
      CUSTOMER_IMPORT_COLUMNS.map(({ header }) => header),
      rowFor({ full_name: "Malar", mobile: "9876543210", gender: "Unknown" })
    ]),
    /Gender must be Male, Female, or Other/
  );
});

test("skips empty rows and rejects invalid calendar dates", () => {
  const entries = getCustomerImportEntries([
    CUSTOMER_IMPORT_COLUMNS.map(({ header }) => header),
    rowFor({ full_name: "Malar", mobile: "9876543210", gender: "Other" }),
    Array(CUSTOMER_IMPORT_COLUMNS.length).fill("")
  ]);
  assert.equal(entries.length, 1);
  assert.throws(
    () => getCustomerImportEntries([
      CUSTOMER_IMPORT_COLUMNS.map(({ header }) => header),
      rowFor({
        full_name: "Malar",
        mobile: "9876543210",
        gender: "Other",
        date_of_birth: "2026-02-31"
      })
    ]),
    /Date of Birth must use YYYY-MM-DD/
  );
});
