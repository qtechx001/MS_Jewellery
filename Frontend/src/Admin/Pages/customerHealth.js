import { isLoanOverdue } from "../Loanmanagements/loanPolicy.js";

const HEALTH_STATUSES = ["Good", "Average", "Bad"];

function getDateKey(value) {
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return "";
    return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;
  }
  const dateKey = String(value || "").slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(dateKey) ? dateKey : "";
}

function getThreeMonthsAgo(today) {
  const monthStart = new Date(today.getFullYear(), today.getMonth() - 3, 1);
  const lastDayOfMonth = new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 0).getDate();
  const day = Math.min(today.getDate(), lastDayOfMonth);
  return `${monthStart.getFullYear()}-${String(monthStart.getMonth() + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function getCustomerIdentityKeys(customer) {
  const phone = String(customer.phone || "").replace(/\D/g, "");
  const normalizedPhone = phone.length === 12 && phone.startsWith("91")
    ? phone.slice(2)
    : phone.length === 11 && phone.startsWith("0")
      ? phone.slice(1)
      : phone;
  const email = String(customer.email || "").trim().toLowerCase();
  return [
    normalizedPhone ? `phone:${normalizedPhone}` : "",
    email ? `email:${email}` : ""
  ].filter(Boolean);
}

export function getCustomerHealthStatus(customer, records, today = new Date()) {
  if (!records || !(today instanceof Date) || Number.isNaN(today.getTime())) return "Unknown";
  const identityKeys = new Set(getCustomerIdentityKeys(customer));
  if (!identityKeys.size) return "Unknown";
  const matchesCustomer = (record) => (
    getCustomerIdentityKeys(record).some((key) => identityKeys.has(key))
  );
  const loans = records.loans.filter(matchesCustomer);
  const bills = records.bills.filter(matchesCustomer);
  const orders = records.orders.filter(matchesCustomer);
  const hasIncompleteLoan = loans.some((loan) => (
    String(loan.loan_status || "").toLowerCase() !== "completed"
    && String(loan.release_status || "").toLowerCase() !== "released"
  ));
  const hasOverdueLoan = loans.some((loan) => isLoanOverdue(loan, today));
  const threeMonthsAgo = getThreeMonthsAgo(today);
  const hasOldUnpaidBill = bills.some((bill) => (
    Number(bill.balanceDue) > 0
    && Boolean(getDateKey(bill.date))
    && getDateKey(bill.date) <= threeMonthsAgo
  ));
  if (hasOverdueLoan || hasOldUnpaidBill) return "Bad";

  const hasUnpaidBill = bills.some((bill) => Number(bill.balanceDue) > 0);
  const hasUnpaidOrder = orders.some((order) => Number(order.balanceDue) > 0);
  if (hasIncompleteLoan || hasUnpaidBill || hasUnpaidOrder) return "Average";
  return "Good";
}

export function isCustomerHealthStatus(status) {
  return HEALTH_STATUSES.includes(status);
}
