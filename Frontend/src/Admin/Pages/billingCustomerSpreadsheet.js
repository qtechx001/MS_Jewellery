export const BILLING_CUSTOMER_HEADERS = ["Name", "Phone", "Alternate Mobile", "Email", "Address"];
export const MAX_BILLING_CUSTOMER_IMPORT_ROWS = 100;

export function getBillingCustomerImportEntries(rows) {
  if (!rows.length) throw new Error("The Excel template is empty. Download the customer template and fill it in.");

  const headers = rows[0].map((value) => String(value ?? "").trim().toLowerCase());
  const columnIndexes = new Map(headers.map((header, index) => [header, index]));
  const missingHeaders = ["Name", "Phone"]
    .filter((header) => !columnIndexes.has(header.toLowerCase()));
  if (missingHeaders.length) {
    throw new Error(`Use the customer import template. Missing columns: ${missingHeaders.join(", ")}.`);
  }

  const entries = [];
  const errors = [];
  const seenPhones = new Set();
  rows.slice(1).forEach((row, index) => {
    const rowNumber = index + 2;
    if (row.every((value) => String(value ?? "").trim() === "")) return;
    const getValue = (header) => {
      const columnIndex = columnIndexes.get(header.toLowerCase());
      return String(columnIndex === undefined ? "" : row[columnIndex] ?? "").trim();
    };
    const customer = {
      name: getValue("Name"),
      phone: getValue("Phone"),
      alternate_phone: getValue("Alternate Mobile"),
      email: getValue("Email").toLowerCase(),
      address: getValue("Address")
    };
    const phoneDigits = customer.phone.replace(/\D/g, "");
    const alternatePhoneDigits = customer.alternate_phone.replace(/\D/g, "");

    if (!customer.name) errors.push(`Row ${rowNumber}: Name is required.`);
    if (customer.name.length > 150) errors.push(`Row ${rowNumber}: Name must be 150 characters or fewer.`);
    if (!/^[+()\d\s-]+$/.test(customer.phone) || phoneDigits.length < 7 || phoneDigits.length > 32) {
      errors.push(`Row ${rowNumber}: Enter a valid phone number.`);
    }
    if (customer.alternate_phone && (
      !/^[+()\d\s-]+$/.test(customer.alternate_phone)
      || alternatePhoneDigits.length < 7
      || alternatePhoneDigits.length > 32
    )) {
      errors.push(`Row ${rowNumber}: Enter a valid alternate mobile number.`);
    }
    if (seenPhones.has(phoneDigits)) errors.push(`Row ${rowNumber}: This phone number appears more than once in the worksheet.`);
    if (phoneDigits) seenPhones.add(phoneDigits);
    if (customer.email.length > 254 || (
      customer.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email)
    )) {
      errors.push(`Row ${rowNumber}: Enter a valid email address (254 characters or fewer).`);
    }
    if (customer.address.length > 500) errors.push(`Row ${rowNumber}: Address must be 500 characters or fewer.`);
    entries.push({ rowNumber, customer });
  });

  if (errors.length) {
    throw new Error(`${errors.length} row(s) need attention. ${errors.slice(0, 4).join(" ")}${errors.length > 4 ? ` ${errors.length - 4} more issue(s).` : ""}`);
  }
  if (!entries.length) throw new Error("The worksheet has no customer rows to import.");
  if (entries.length > MAX_BILLING_CUSTOMER_IMPORT_ROWS) {
    throw new Error(`Import up to ${MAX_BILLING_CUSTOMER_IMPORT_ROWS} customers at a time.`);
  }
  return entries;
}
