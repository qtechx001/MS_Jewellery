export function matchesBillDueFilter(bill, dueFilter) {
  if (dueFilter === "ALL") return true;

  const reportedBalance = Number(bill?.balance_due);
  const balanceDue = Number.isFinite(reportedBalance)
    ? reportedBalance
    : Math.max(0, (Number(bill?.total_amount) || 0) - (Number(bill?.paid_amount) || 0));

  return dueFilter === "DUE" ? balanceDue > 0 : balanceDue <= 0;
}
