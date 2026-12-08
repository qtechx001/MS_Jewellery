import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  CircleCheck,
  CircleDollarSign,
  Clock3,
  Eye,
  Mail,
  Phone,
  TriangleAlert,
  UserRound
} from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import api from "../../api";
import { formatCurrency } from "../../utils/currency";
import { getLoanCustomerSummary } from "../Loanmanagements/loanCustomerSummary";
import { isLoanOverdue } from "../Loanmanagements/loanPolicy";

const SOURCE_LABELS = {
  users: "Registered Users",
  loans: "Loan Customers",
  orders: "Take Order Customers",
  bills: "Billing Customers"
};

export default function UserDetails() {
  const { state } = useLocation();
  const customer = state?.customer;
  const [loanData, setLoanData] = useState({ key: "", loans: [], error: "" });

  useEffect(() => {
    let active = true;
    const loanCustomerIds = getLoanCustomerIds(customer);
    const key = loanCustomerIds.join(",");
    if (!key) return () => { active = false; };

    Promise.all(loanCustomerIds.map(async (id) => {
      const { data } = await api.get(`/customers/${id}/loans`);
      if (!Array.isArray(data)) throw new Error("The server returned an invalid customer loan list.");
      return data;
    }))
      .then((loanLists) => {
        if (active) setLoanData({ key, loans: loanLists.flat(), error: "" });
      })
      .catch((error) => {
        console.error("Failed to load customer loan summary:", error);
        if (active) {
          setLoanData({
            key,
            loans: [],
            error: error.response?.data?.message || error.message || "Could not load this customer's loan summary."
          });
        }
      });

    return () => { active = false; };
  }, [customer]);

  if (!customer) {
    return (
      <section className="mx-auto max-w-3xl space-y-4 p-2">
        <Link to="/admin/users/management" className="inline-flex items-center gap-2 text-sm font-bold text-[#084c77] hover:underline">
          <ArrowLeft size={17} aria-hidden="true" /> Back to Users Management
        </Link>
        <div role="alert" className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-800">
          Customer details are not available. Return to Users Management and select the customer again.
        </div>
      </section>
    );
  }

  const loanCustomerIds = getLoanCustomerIds(customer);
  const loanKey = loanCustomerIds.join(",");
  const currentLoanData = loanData.key === loanKey ? loanData : null;
  const loans = currentLoanData?.loans || [];
  const loanLoading = Boolean(loanKey && !currentLoanData);
  const loanError = currentLoanData?.error || "";
  const loanSummary = getLoanCustomerSummary(loans);
  const customerBills = (customer.sources?.bills?.bills || [])
    .filter((bill) => billBelongsToCustomer(bill, customer));
  const overdueLoans = loans.filter((loan) => isLoanOverdue(loan)).length;
  const cardValue = (value) => loanLoading ? "Loading..." : loanError ? "Unavailable" : value;
  const orderSummary = customer.sources?.orders;
  const billingSummary = customerBills.reduce((summary, bill) => {
    summary.totalAmount += Number(bill.totalAmount) || 0;
    summary.paidAmount += Number(bill.paidAmount) || 0;
    summary.balanceDue += Number(bill.balanceDue) || 0;
    if (Number(bill.balanceDue) <= 0) summary.paidCount += 1;
    return summary;
  }, { totalAmount: 0, paidAmount: 0, balanceDue: 0, paidCount: 0 });
  const loanCards = [
    {
    label: "Total Paid",
    value: cardValue(formatCurrency(loanSummary.amountPaidCents / 100)),
    detail: "Recorded loan repayments",
    icon: CircleDollarSign,
    color: "emerald"
    },
    {
    label: "Loan Pending",
    value: cardValue(formatCurrency(loanSummary.pendingAmountCents / 100)),
    detail: "Outstanding loan principal",
    icon: Clock3,
    color: "amber"
    },
    {
    label: "Overdue Loans",
    value: cardValue(overdueLoans.toLocaleString("en-IN")),
    detail: "Past maturity and grace period",
    icon: TriangleAlert,
    color: "rose"
    },
    {
    label: "Completed Loans",
    value: cardValue(loanSummary.completedLoans.toLocaleString("en-IN")),
    detail: "Completed or released loans",
    icon: CircleCheck,
    color: "sky"
    }
  ];
  const orderCards = [
    {
    label: "Total Order Amount",
    value: formatCurrency(orderSummary?.totalAmount || 0),
    detail: "Total value of take orders",
    icon: CircleDollarSign,
    color: "emerald"
    },
    {
    label: "Total Paid",
    value: formatCurrency(orderSummary?.paidAmount || 0),
    detail: "Paid toward take orders",
    icon: CircleCheck,
    color: "sky"
    },
    {
    label: "Balance Due",
    value: formatCurrency(orderSummary?.balanceDue || 0),
    detail: "Outstanding order balance",
    icon: Clock3,
    color: "amber"
    },
    {
    label: "Completed Orders",
    value: (orderSummary?.completedCount || 0).toLocaleString("en-IN"),
    detail: "Completed take orders",
    icon: CircleCheck,
    color: "rose"
    }
  ];
  const billingCards = [
    {
    label: "Total Billed",
    value: formatCurrency(billingSummary.totalAmount),
    detail: "Total linked invoice value",
    icon: CircleDollarSign,
    color: "emerald"
    },
    {
    label: "Total Paid",
    value: formatCurrency(billingSummary.paidAmount),
    detail: "Paid on linked invoices",
    icon: CircleCheck,
    color: "sky"
    },
    {
    label: "Balance Due",
    value: formatCurrency(billingSummary.balanceDue),
    detail: "Outstanding invoice balance",
    icon: Clock3,
    color: "amber"
    },
    {
    label: "Paid Bills",
    value: billingSummary.paidCount.toLocaleString("en-IN"),
    detail: "Fully paid linked invoices",
    icon: CircleCheck,
    color: "rose"
    }
  ];

  return (
    <section className="mx-auto max-w-7xl space-y-5 p-2">
      <header className="flex flex-wrap items-center gap-4 rounded-2xl bg-gradient-to-r from-[#06293f] via-[#073553] to-[#0b466b] px-5 py-6 text-white shadow-lg sm:px-7">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/10 text-emerald-100">
          <UserRound size={28} aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-emerald-200">Customer details</p>
          <h1 className="mt-1 truncate text-2xl font-black sm:text-3xl">{customer.name || "Customer"}</h1>
          <p className="mt-1 text-sm text-white/75">A combined view of this customer across the management system.</p>
        </div>
        <Link
          to="/admin/users/management"
          className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-white/20 sm:ml-auto"
        >
          <ArrowLeft size={17} aria-hidden="true" /> Back
        </Link>
      </header>

      <Overview customer={customer} />
      <nav aria-label="Customer detail sections" className="flex flex-wrap gap-2">
        <SectionLink href="#customer-loans" label="Loans" count={loanLoading ? "…" : loans.length} />
        <SectionLink href="#customer-orders" label="Take orders" count={orderSummary?.count || 0} />
        <SectionLink href="#customer-bills" label="Billing" count={customerBills.length} />
      </nav>
      <SummarySection id="customer-loans" title="Loan Summary" cards={loanCards}>
        <CustomerLoanHistory loans={loans} loading={loanLoading} error={loanError} />
      </SummarySection>
      <SummarySection id="customer-orders" title="Take Order Summary" cards={orderCards}>
        <CustomerTakeOrderHistory orders={orderSummary?.orders || []} />
      </SummarySection>
      <SummarySection id="customer-bills" title="Billing Summary" cards={billingCards}>
        <CustomerBillingHistory bills={customerBills} />
      </SummarySection>
    </section>
  );
}

function SectionLink({ href, label, count }) {
  return (
    <a
      href={href}
      className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-[#084c77] shadow-sm transition hover:border-[#1687C8] hover:bg-sky-50"
    >
      {label}
      <span className="rounded-full bg-sky-100 px-2 py-0.5 text-xs text-[#084c77]">{count}</span>
    </a>
  );
}

function SummarySection({ id, title, cards, children }) {
  return (
    <section id={id} aria-label={title} className="scroll-mt-24 space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div>
        <h2 className="text-lg font-extrabold text-slate-900">{title}</h2>
        <p className="mt-1 text-xs text-slate-500">Customer records and totals for this section.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => <SummaryCard key={card.label} {...card} />)}
      </div>
      {children}
    </section>
  );
}

function getLoanCustomerIds(customer) {
  const loanSource = customer?.sources?.loans;
  const ids = Array.isArray(loanSource?.customerIds) ? loanSource.customerIds : [];
  if (ids.length) return [...new Set(ids.map(String).filter(Boolean))];
  const match = String(loanSource?.to || "").match(/\/admin\/loans\/customers\/([^/]+)$/);
  return match ? [match[1]] : [];
}

function SummaryCard({ label, value, detail, icon: Icon, color }) {
  const colorStyles = {
    emerald: {
      card: { backgroundColor: "#122b3b", borderColor: "#2c526a" },
      icon: { backgroundColor: "#0571BA", color: "#FFFFFF" },
      accent: "#6eb8e7"
    },
    amber: {
      card: { backgroundColor: "#3D3019", borderColor: "#8B6D2E" },
      icon: { background: "linear-gradient(145deg, #F7C84B, #B87500)", color: "#FFFFFF" },
      accent: "#FCD36B"
    },
    rose: {
      card: { backgroundColor: "#482A24", borderColor: "#9A533D" },
      icon: { backgroundColor: "#9A533D", color: "#FFFFFF" },
      accent: "#FDBA9A"
    },
    sky: {
      card: { backgroundColor: "#14324A", borderColor: "#35719A" },
      icon: { backgroundColor: "#0571BA", color: "#FFFFFF" },
      accent: "#7DD3FC"
    }
  };
  const theme = colorStyles[color] || colorStyles.emerald;
  return (
    <article
      style={theme.card}
      className="relative flex min-h-[128px] min-w-0 items-center gap-3 overflow-hidden rounded-2xl border p-4 shadow-[0_8px_24px_rgba(30,41,59,0.12)]"
    >
      <span style={theme.icon} className="z-10 flex h-12 w-12 shrink-0 items-center justify-center rounded-xl shadow-md">
        <Icon size={22} aria-hidden="true" />
      </span>
      <div className="relative z-10 min-w-0 flex-1 pr-5">
        <h2 className="text-sm font-bold leading-snug text-slate-200">{label}</h2>
        <p className="mt-1 break-words text-2xl font-black leading-tight tracking-tight text-white" title={value}>{value}</p>
        <p className="mt-1 text-[11px] font-semibold leading-snug text-emerald-200">{detail}</p>
      </div>
      <span aria-hidden="true" className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full border border-black/5 bg-white/70 text-sm text-slate-700 shadow-sm">
        <ArrowUpRight size={15} />
      </span>
      <span aria-hidden="true" style={{ color: theme.accent }} className="absolute bottom-0 right-0 flex h-7 items-end gap-1 opacity-70">
        {[10, 16, 13, 22].map((height, index) => (
          <span key={index} className="w-1.5 rounded-t-sm bg-current" style={{ height: `${height}px` }} />
        ))}
      </span>
    </article>
  );
}

function CustomerLoanHistory({ loans, loading, error }) {
  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#084c77]">Loan history</p>
          <h2 className="mt-1 text-xl font-black text-slate-900">Customer Loans</h2>
        </div>
        <p className="text-sm font-semibold text-slate-500">
          {loading ? "Loading loans..." : `${loans.length} loan${loans.length === 1 ? "" : "s"}`}
        </p>
      </header>

      {error && (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          Could not load this customer's loans: {error}
        </p>
      )}

      {loading ? (
        <p className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-500">Loading loan records...</p>
      ) : !error && loans.length === 0 ? (
        <p className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-500">No loans found for this customer.</p>
      ) : !error && (
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full min-w-[920px] text-left text-sm">
            <thead className="bg-gradient-to-r from-[#0A3556] via-[#0A416E] to-[#071E32] text-xs font-bold uppercase tracking-wide text-white">
              <tr>
                <th className="px-4 py-3">Loan</th>
                <th className="px-4 py-3 text-right">Principal</th>
                <th className="px-4 py-3 text-right">Paid</th>
                <th className="px-4 py-3 text-right">Balance</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Maturity</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loans.map((loan) => (
                <tr key={loan.id} className="hover:bg-emerald-50/30">
                  <td className="px-4 py-3">
                    <p className="font-bold text-slate-800">{loan.loan_number || `Loan #${loan.id}`}</p>
                    <p className="mt-0.5 text-xs text-slate-500">{loan.manual_bill_no || loan.gold_pledge_number || "—"}</p>
                  </td>
                  <td className="px-4 py-3 text-right font-medium text-slate-700">{formatCurrency(loan.principal_amount || 0)}</td>
                  <td className="px-4 py-3 text-right font-medium text-emerald-700">{formatCurrency(loan.amount_paid || 0)}</td>
                  <td className="px-4 py-3 text-right font-medium text-rose-700">
                    {formatCurrency(loan.outstanding_principal ?? loan.principal_amount ?? 0)}
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                      {loan.release_status === "Released" ? "Completed" : loan.loan_status || "Unknown"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{formatDate(loan.maturity_date)}</td>
                  <td className="px-4 py-3 text-right">
                    {loan.id ? (
                      <Link
                        to={`/admin/loans/details/${encodeURIComponent(String(loan.id))}`}
                        className="inline-flex items-center gap-1 rounded-lg px-2.5 py-2 text-xs font-bold text-[#084c77] hover:bg-emerald-50"
                      >
                        <Eye size={15} aria-hidden="true" /> View
                      </Link>
                    ) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function CustomerTakeOrderHistory({ orders }) {
  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#084c77]">Take order history</p>
          <h2 className="mt-1 text-xl font-black text-slate-900">Customer Take Orders</h2>
        </div>
        <p className="text-sm font-semibold text-slate-500">
          {orders.length} order{orders.length === 1 ? "" : "s"}
        </p>
      </header>

      {orders.length === 0 ? (
        <p className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-500">
          No take orders found for this customer.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="bg-gradient-to-r from-[#0A3556] via-[#0A416E] to-[#071E32] text-xs font-bold uppercase tracking-wide text-white">
              <tr>
                <th className="px-4 py-3">Order</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3 text-right">Paid</th>
                <th className="px-4 py-3 text-right">Balance Due</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {orders.map((order, index) => (
                <tr key={order.id ?? `${order.record}-${index}`} className="hover:bg-emerald-50/30">
                  <td className="px-4 py-3 font-bold text-slate-800">{order.record || `Order #${order.id ?? "—"}`}</td>
                  <td className="px-4 py-3 text-slate-600">{formatDate(order.date)}</td>
                  <td className="px-4 py-3 text-right font-medium text-slate-700">{formatCurrency(order.totalAmount || 0)}</td>
                  <td className="px-4 py-3 text-right font-medium text-emerald-700">{formatCurrency(order.paidAmount || 0)}</td>
                  <td className="px-4 py-3 text-right font-medium text-rose-700">{formatCurrency(order.balanceDue || 0)}</td>
                  <td className="px-4 py-3">
                    <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                      {order.status || "Order Placed"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      to={order.to || "/admin/tackAllOrders"}
                      className="inline-flex items-center gap-1 rounded-lg px-2.5 py-2 text-xs font-bold text-[#084c77] hover:bg-emerald-50"
                    >
                      <Eye size={15} aria-hidden="true" /> View
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function CustomerBillingHistory({ bills }) {
  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#084c77]">Billing history</p>
          <h2 className="mt-1 text-xl font-black text-slate-900">Customer Bills</h2>
        </div>
        <p className="text-sm font-semibold text-slate-500">
          {bills.length} invoice{bills.length === 1 ? "" : "s"}
        </p>
      </header>

      {bills.length === 0 ? (
        <p className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-500">
          No bills found for this customer.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="bg-gradient-to-r from-[#0A3556] via-[#0A416E] to-[#071E32] text-xs font-bold uppercase tracking-wide text-white">
              <tr>
                <th className="px-4 py-3">Invoice</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Payment Type</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3 text-right">Paid</th>
                <th className="px-4 py-3 text-right">Balance Due</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {bills.map((bill, index) => (
                <tr key={bill.id ?? `${bill.record}-${index}`} className="hover:bg-emerald-50/30">
                  <td className="px-4 py-3 font-bold text-slate-800">{bill.record || `Bill #${bill.id ?? "—"}`}</td>
                  <td className="px-4 py-3 text-slate-600">{formatDate(bill.date)}</td>
                  <td className="px-4 py-3 text-slate-600">{bill.paymentType || "Full Payment"}</td>
                  <td className="px-4 py-3 text-right font-medium text-slate-700">{formatCurrency(bill.totalAmount || 0)}</td>
                  <td className="px-4 py-3 text-right font-medium text-emerald-700">{formatCurrency(bill.paidAmount || 0)}</td>
                  <td className="px-4 py-3 text-right font-medium text-rose-700">{formatCurrency(bill.balanceDue || 0)}</td>
                  <td className="px-4 py-3">
                    <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                      {bill.status || "Payment status unavailable"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      to={bill.to || "/admin/billings"}
                      className="inline-flex items-center gap-1 rounded-lg px-2.5 py-2 text-xs font-bold text-[#084c77] hover:bg-emerald-50"
                    >
                      <Eye size={15} aria-hidden="true" /> View
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function Overview({ customer }) {
  const healthClass = customer.healthStatus === "Good"
    ? "bg-emerald-100 text-emerald-800"
    : customer.healthStatus === "Average"
      ? "bg-amber-100 text-amber-800"
      : customer.healthStatus === "Bad"
        ? "bg-rose-100 text-rose-800"
        : "bg-slate-100 text-slate-600";
  return (
    <section aria-label={`Overview for ${customer.name || "customer"}`} className="space-y-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#084c77]">Customer overview</p>
        <h2 className="mt-1 text-xl font-black text-slate-900">Contact information</h2>
        <p className="mt-1 text-sm text-slate-500">Latest activity: {formatDate(customer.date)}</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <article className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Customer status</p>
          <p className="mt-2">
            <span className={`inline-flex rounded-full px-3 py-1 text-sm font-bold ${healthClass}`}>
              {customer.healthStatus || "Unavailable"}
            </span>
          </p>
        </article>
        <article className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Phone</p>
          <p className="mt-2 flex items-center gap-2 break-all text-sm font-semibold text-slate-800">
            <Phone size={16} className="shrink-0 text-[#084c77]" aria-hidden="true" />
            {customer.phone || "Phone number not available"}
          </p>
        </article>
        <article className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Email</p>
          <p className="mt-2 flex items-center gap-2 break-all text-sm font-semibold text-slate-800">
            <Mail size={16} className="shrink-0 text-[#084c77]" aria-hidden="true" />
            {customer.email || "Email not available"}
          </p>
        </article>
      </div>

      <div>
        <h3 className="font-bold text-slate-800">Connected records</h3>
        <div className="mt-3 flex flex-wrap gap-2">
          {Object.entries(customer.sources || {}).map(([source, details]) => (
            <span key={source} className="rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-bold text-[#084c77]">
              {SOURCE_LABELS[source] || source} · {details.count}
            </span>
          ))}
          {Object.keys(customer.sources || {}).length === 0 && (
            <p className="text-sm text-slate-500">No linked records are available.</p>
          )}
        </div>
      </div>
    </section>
  );
}

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("en-IN");
}

function billBelongsToCustomer(bill, customer) {
  const customerPhone = normalizePhone(customer.phone);
  const billPhone = normalizePhone(bill.customerPhone);
  const customerEmail = String(customer.email || "").trim().toLowerCase();
  const billEmail = String(bill.customerEmail || "").trim().toLowerCase();

  return Boolean(
    (customerPhone && billPhone && customerPhone === billPhone)
    || (customerEmail && billEmail && customerEmail === billEmail)
  );
}

function normalizePhone(value) {
  const digits = String(value || "").replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) return digits.slice(1);
  return digits;
}
