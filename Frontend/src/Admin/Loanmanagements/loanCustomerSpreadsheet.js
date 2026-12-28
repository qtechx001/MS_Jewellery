export const CUSTOMER_IMPORT_COLUMNS = [
  { header: "Customer Type", field: "customer_type" },
  { header: "Full Name", field: "full_name" },
  { header: "Mobile", field: "mobile" },
  { header: "Alternate Mobile", field: "alternate_mobile" },
  { header: "Email", field: "email" },
  { header: "Date of Birth (YYYY-MM-DD)", field: "date_of_birth" },
  { header: "Gender", field: "gender" },
  { header: "Occupation", field: "occupation" },
  { header: "Address", field: "address" },
  { header: "City", field: "city" },
  { header: "District", field: "district" },
  { header: "State", field: "state" },
  { header: "PIN Code", field: "pincode" },
  { header: "Guarantor Name", field: "guarantor_name" },
  { header: "Guarantor Mobile", field: "guarantor_mobile" },
  { header: "Guarantor Email", field: "guarantor_email" },
  { header: "Guarantor Relationship", field: "guarantor_relationship" },
  { header: "Guarantor Address", field: "guarantor_address" },
  { header: "KYC Status", field: "kyc_status" },
  { header: "KYC Document Type", field: "kyc_document_type" },
  { header: "KYC Document Number", field: "kyc_document_number" },
  { header: "Notes", field: "notes" }
];

const CUSTOMER_TYPES = new Set(["Individual", "Business"]);
const GENDERS = new Set(["Male", "Female", "Other"]);
const KYC_STATUSES = new Set(["Pending", "Verified", "Rejected"]);
const DOCUMENT_TYPES = new Set([
  "aadhaar", "pan", "voter_id", "driving_license", "passport", "ration_card", "other"
]);

function normalizeChoice(value, allowedValues, fallback) {
  if (!value) return fallback;
  return [...allowedValues].find((option) => option.toLowerCase() === value.toLowerCase()) || value;
}

function normalizeExcelDate(value) {
  if (!value) return "";
  const date = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(date)) return date;
  const serial = typeof value === "number" || /^\d+(?:\.\d+)?$/.test(date)
    ? Number(value)
    : null;
  if (serial === null || !Number.isFinite(serial) || serial < 1 || serial > 100000) return date;
  return new Date(Date.UTC(1899, 11, 30 + Math.floor(serial))).toISOString().slice(0, 10);
}

export function getCustomerImportEntries(rows) {
  if (!rows.length) throw new Error("The Excel template is empty. Download the customer template and fill it in.");

  const headers = rows[0].map((value) => String(value ?? "").trim().toLowerCase());
  const columnIndexes = new Map(headers.map((header, index) => [header, index]));
  const requiredHeaders = ["Full Name", "Mobile", "Gender"];
  const missingHeaders = requiredHeaders.filter((header) => !columnIndexes.has(header.toLowerCase()));
  if (missingHeaders.length) {
    throw new Error(`Use the customer import template. Missing columns: ${missingHeaders.join(", ")}.`);
  }

  const entries = [];
  const errors = [];
  rows.slice(1).forEach((row, index) => {
    const rowNumber = index + 2;
    if (row.every((value) => String(value ?? "").trim() === "")) return;
    const customer = {};
    for (const { header, field } of CUSTOMER_IMPORT_COLUMNS) {
      const columnIndex = columnIndexes.get(header.toLowerCase());
      const rawValue = columnIndex === undefined ? "" : row[columnIndex];
      customer[field] = field === "date_of_birth"
        ? normalizeExcelDate(rawValue)
        : String(rawValue ?? "").trim();
    }

    customer.customer_type = normalizeChoice(customer.customer_type, CUSTOMER_TYPES, "Individual");
    customer.kyc_status = normalizeChoice(customer.kyc_status, KYC_STATUSES, "Pending");
    customer.gender = normalizeChoice(customer.gender, GENDERS, "");
    customer.kyc_document_type = customer.kyc_document_type.toLowerCase();
    customer.mobile = customer.mobile.replace(/[\s()-]/g, "");
    customer.email = customer.email.toLowerCase();
    customer.guarantor_email = customer.guarantor_email.toLowerCase();

    if (!customer.full_name) errors.push(`Row ${rowNumber}: Full Name is required.`);
    if (!GENDERS.has(customer.gender)) {
      errors.push(`Row ${rowNumber}: Gender must be Male, Female, or Other.`);
    }
    if (!/^[+]?\d{6,14}$/.test(customer.mobile) || customer.mobile.length < 8) {
      errors.push(`Row ${rowNumber}: Mobile must be 8-15 digits, optionally starting with +.`);
    }
    if (customer.customer_type && !CUSTOMER_TYPES.has(customer.customer_type)) {
      errors.push(`Row ${rowNumber}: Customer Type must be Individual or Business.`);
    }
    if (!KYC_STATUSES.has(customer.kyc_status)) {
      errors.push(`Row ${rowNumber}: KYC Status must be Pending, Verified, or Rejected.`);
    }
    if (customer.kyc_document_type && !DOCUMENT_TYPES.has(customer.kyc_document_type)) {
      errors.push(`Row ${rowNumber}: KYC Document Type is not supported.`);
    }
    if (Boolean(customer.kyc_document_type) !== Boolean(customer.kyc_document_number)) {
      errors.push(`Row ${rowNumber}: KYC Document Type and KYC Document Number must be provided together.`);
    }
    for (const [field, label, maxLength] of [
      ["full_name", "Full Name", 150],
      ["mobile", "Mobile", 15],
      ["alternate_mobile", "Alternate Mobile", 15],
      ["email", "Email", 254],
      ["guarantor_email", "Guarantor Email", 254],
      ["pincode", "PIN Code", 10],
      ["guarantor_name", "Guarantor Name", 150],
      ["guarantor_mobile", "Guarantor Mobile", 15],
      ["guarantor_relationship", "Guarantor Relationship", 100]
    ]) {
      if (customer[field].length > maxLength) {
        errors.push(`Row ${rowNumber}: ${label} must be ${maxLength} characters or fewer.`);
      }
    }
    for (const field of ["email", "guarantor_email"]) {
      if (customer[field] && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer[field])) {
        errors.push(`Row ${rowNumber}: ${field === "email" ? "Email" : "Guarantor Email"} is invalid.`);
      }
    }
    const parsedDate = customer.date_of_birth
      ? new Date(`${customer.date_of_birth}T00:00:00.000Z`)
      : null;
    if (customer.date_of_birth && (
      !/^\d{4}-\d{2}-\d{2}$/.test(customer.date_of_birth)
      || Number.isNaN(parsedDate.valueOf())
      || parsedDate.toISOString().slice(0, 10) !== customer.date_of_birth
    )) {
      errors.push(`Row ${rowNumber}: Date of Birth must use YYYY-MM-DD format.`);
    }

    entries.push({ rowNumber, customer });
  });

  if (errors.length) {
    throw new Error(`${errors.length} row(s) need attention. ${errors.slice(0, 4).join(" ")}${errors.length > 4 ? ` ${errors.length - 4} more issue(s).` : ""}`);
  }
  if (!entries.length) throw new Error("The worksheet has no customer rows to import.");
  return entries;
}
