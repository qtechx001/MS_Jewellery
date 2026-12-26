import CustomSelect from "../../Components/CustomSelect.jsx";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ChevronLeft,
  ChevronRight,
  Pencil,
  FileText,
  Gem,
  Eye,
  LayoutGrid,
  List,
  RefreshCw,
  Search,
  ShoppingBag,
  Trash2,
  UsersRound
} from "lucide-react";
import api from "../../api";
import { toast } from "react-hot-toast";
import DateRangeFilter from "../Components/DateRangeFilter";
import { resolveDatePreset } from "../Components/dateRange";
import {
  getCustomerHealthStatus,
  getCustomerIdentityKeys,
  isCustomerHealthStatus
} from "./customerHealth";

const CATEGORIES = [
  { key: "users", label: "Registered Users", icon: UsersRound },
  { key: "loans", label: "Loan Customers", icon: Gem },
  { key: "orders", label: "Take Order Customers", icon: ShoppingBag },
  { key: "bills", label: "Billing Customers", icon: FileText }
];

const ALL_CUSTOMERS = { key: "all", label: "All Customers", icon: UsersRound };
const EMPTY_LISTS = { users: [], loans: [], orders: [], bills: [] };
const PAGE_SIZE = 8;
const CATEGORY_CARD_THEMES = {
  all: {
    card: { backgroundColor: "#122b3b", borderColor: "#2c526a" },
    icon: { backgroundColor: "#0571BA", color: "#FFFFFF" },
    accent: "#6eb8e7"
  },
  users: {
    card: { backgroundColor: "#3D3019", borderColor: "#8B6D2E" },
    icon: { background: "linear-gradient(145deg, #F7C84B, #B87500)", color: "#FFFFFF" },
    accent: "#FCD36B"
  },
  loans: {
    card: { backgroundColor: "#14324A", borderColor: "#35719A" },
    icon: { backgroundColor: "#0571BA", color: "#FFFFFF" },
    accent: "#7DD3FC"
  },
  orders: {
    card: { backgroundColor: "#263238", borderColor: "#546E7A" },
    icon: { backgroundColor: "#00578f", color: "#FFFFFF" },
    accent: "#80c1ea"
  },
  bills: {
    card: { backgroundColor: "#482A24", borderColor: "#9A533D" },
    icon: { background: "linear-gradient(145deg, #F7C84B, #B87500)", color: "#FFFFFF" },
    accent: "#FDBA9A"
  }
};

function getUniqueCustomers(lists) {
  const groups = new Map();
  const identityIndex = new Map();
  let unmatchedIndex = 0;

  Object.entries(lists).forEach(([source, records]) => {
    records.forEach((record) => {
      const identityKeys = getCustomerIdentityKeys(record);
      const group = identityKeys
        .map((key) => identityIndex.get(key))
        .find(Boolean);
      const groupId = group?.id || identityKeys[0] || `unmatched:${source}:${unmatchedIndex++}`;
      const customer = group || {
        id: groupId,
        name: "",
        phone: "",
        email: "",
        date: "",
        sources: {},
      };

      if (!group) groups.set(groupId, customer);
      if (!customer.name || customer.name === "Customer" || customer.name === "Guest Customer") {
        customer.name = record.name || customer.name;
      }
      customer.phone ||= record.phone;
      customer.email ||= record.email;
      if (record.date && (!customer.date || new Date(record.date) > new Date(customer.date))) {
        customer.date = record.date;
      }

      const sourceRecords = customer.sources[source] || (customer.sources[source] = {
        count: 0,
        status: [],
        records: [],
        userRecords: [],
        orders: [],
        bills: [],
        customerIds: [],
        totalAmount: 0,
        paidAmount: 0,
        balanceDue: 0,
        completedCount: 0,
        paidCount: 0,
        to: source === "bills" ? "/admin/billings" : record.to
      });
      sourceRecords.count += 1;
      if (source === "loans" && record.id != null && !sourceRecords.customerIds.includes(record.id)) {
        sourceRecords.customerIds.push(record.id);
      }
      if (record.status && !sourceRecords.status.includes(record.status)) {
        sourceRecords.status.push(record.status);
      }
      if (record.record) sourceRecords.records.push(record.record);
      if (source === "users") sourceRecords.userRecords.push(record);
      if (source === "orders") {
        sourceRecords.orders.push({
          id: record.id,
          record: record.record,
          status: record.status,
          date: record.date,
          totalAmount: record.totalAmount,
          paidAmount: record.paidAmount,
          balanceDue: record.balanceDue,
          to: record.to
        });
      }
      if (source === "bills") {
        sourceRecords.bills.push({
          id: record.billId,
          record: record.record,
          status: record.status,
          date: record.date,
          totalAmount: record.totalAmount,
          paidAmount: record.paidAmount,
          balanceDue: record.balanceDue,
          paymentType: record.paymentType,
          customerPhone: record.phone,
          customerEmail: record.email,
          to: record.to
        });
      }
      if (source === "orders" || source === "bills") {
        sourceRecords.totalAmount += Number(record.totalAmount) || 0;
        sourceRecords.paidAmount += Number(record.paidAmount) || 0;
        sourceRecords.balanceDue += Number(record.balanceDue) || 0;
        if (record.isCompleted) sourceRecords.completedCount += 1;
        if (record.isPaid) sourceRecords.paidCount += 1;
      }

      identityKeys.forEach((key) => identityIndex.set(key, customer));
    });
  });

  return [...groups.values()];
}

function getRecords(data, label) {
  const records = Array.isArray(data)
    ? data
    : label === "Registered users" && Array.isArray(data?.users)
      ? data.users
      : label === "Registered users" && Array.isArray(data?.data)
        ? data.data
        : null;

  if (!records) throw new Error(`The server returned an invalid ${label.toLowerCase()} list.`);
  return records;
}

function parseObject(value, label) {
  const parsed = typeof value === "string" ? JSON.parse(value) : value;
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new TypeError(`${label} contains invalid customer details.`);
  }
  return parsed;
}

function parseCustomers(value) {
  const customers = typeof value === "string" ? JSON.parse(value) : value;
  if (customers == null || customers === "") return [];
  if (!Array.isArray(customers)) throw new TypeError("A bill contains an invalid customers list.");
  return customers;
}

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("en-IN");
}

function normalizeUsers(data) {
  return getRecords(data, "Registered users").map((user) => ({
    id: user.id ?? user.user_id,
    name: user.name || user.username || "Customer",
    username: user.username || user.name || "",
    phone: user.phone || "",
    email: user.email || "",
    role: String(user.role || "user").toLowerCase(),
    record: `User #${user.id ?? user.user_id ?? "—"}`,
    status: String(user.status || "Active").toLowerCase() === "inactive" ? "Inactive" : "Active",
    date: user.created_at,
    to: "/admin/users/all"
  }));
}

function normalizeLoans(data) {
  return getRecords(data, "Loan customers").map((customer) => ({
    id: customer.id,
    name: customer.full_name || "Customer",
    phone: customer.mobile || "",
    email: customer.email || "",
    record: customer.customer_code || `Customer #${customer.id ?? "—"}`,
    status: customer.kyc_status || "Pending KYC",
    date: customer.created_at,
    to: customer.id ? `/admin/loans/customers/${customer.id}` : "/admin/loans/customermanagement"
  }));
}

function normalizeOrders(data) {
  return getRecords(data, "Take orders").map((order) => {
    const customer = parseObject(order.customer, `Take order ${order.order_no || `#${order.id}`}`);
    const totalAmount = Math.max(0, Number(order.total_amount) || 0);
    const hasBalanceDue = order.balance_due != null && order.balance_due !== "" && Number.isFinite(Number(order.balance_due));
    const hasPaidAmount = order.paid_amount != null && order.paid_amount !== "" && Number.isFinite(Number(order.paid_amount));
    const hasAdvanceAmount = order.advance_amount != null && order.advance_amount !== "" && Number.isFinite(Number(order.advance_amount));
    const paidAmount = hasPaidAmount
      ? Math.max(0, Number(order.paid_amount))
      : hasAdvanceAmount
        ? Math.max(0, Number(order.advance_amount))
        : hasBalanceDue
          ? Math.max(0, totalAmount - Number(order.balance_due))
          : 0;
    const balanceDue = hasBalanceDue
      ? Math.max(0, Number(order.balance_due))
      : Math.max(0, totalAmount - paidAmount);
    const status = order.order_status === "Bill Completed"
      ? "Completed"
      : order.order_status || "Order Placed";
    return {
      id: order.id,
      name: customer.name || "Customer",
      phone: customer.phone || "",
      email: customer.email || "",
      record: order.order_no || `Order #${order.id ?? "—"}`,
      status,
      totalAmount,
      paidAmount,
      balanceDue,
      isCompleted: status === "Completed",
      date: order.created_at,
      to: order.id ? `/admin/tackAllOrders/${order.id}` : "/admin/tackAllOrders"
    };
  });
}

function normalizeBills(data) {
  return getRecords(data, "Billing").flatMap((bill) => {
    const customers = parseCustomers(bill.customers);
    const billCustomers = customers.length ? customers : [{ name: "Guest Customer" }];
    const totalAmount = Math.max(0, Number(bill.total_amount) || 0);
    const paidAmount = Math.max(0, Math.min(Number(bill.paid_amount) || 0, totalAmount));
    const reportedBalance = bill.balance_due == null || bill.balance_due === ""
      ? Number.NaN
      : Number(bill.balance_due);
    const balanceDue = Math.max(0, Number.isFinite(reportedBalance)
      ? reportedBalance
      : totalAmount - paidAmount);
    const paymentStatus = bill.payment_status
      || (balanceDue <= 0 ? "Paid" : paidAmount > 0 ? "Partially Paid" : "Unpaid");

    return billCustomers.map((customer, index) => ({
      id: `${bill.id ?? bill.invoice_no ?? "bill"}-${index}`,
      billId: bill.id,
      name: customer.name || "Customer",
      phone: customer.phone || "",
      email: customer.email || "",
      record: bill.invoice_no || `Bill #${bill.id ?? "—"}`,
      status: paymentStatus,
      totalAmount,
      paidAmount,
      balanceDue,
      isPaid: balanceDue <= 0,
      paymentType: bill.payment_type === "EXCHANGE_GOLD" ? "Exchange Gold" : "Full Payment",
      date: bill.created_at,
      to: bill.id
        ? `/admin/billings?billId=${encodeURIComponent(String(bill.id))}`
        : "/admin/billings"
    }));
  });
}

const LIST_LOADERS = [
  ["users", "/auth/users", normalizeUsers, "Registered users"],
  ["loans", "/loan-customers", normalizeLoans, "Loan customers"],
  ["orders", "/tack-orders", normalizeOrders, "Take orders"],
  ["bills", "/billings", normalizeBills, "Billing"]
];

export default function UserManagement() {
  const [lists, setLists] = useState(EMPTY_LISTS);
  const [errors, setErrors] = useState({});
  const [dateRange, setDateRange] = useState(() => resolveDatePreset("all"));
  const [activeCategory, setActiveCategory] = useState("all");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [viewMode, setViewMode] = useState("table");
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [riskRecords, setRiskRecords] = useState(null);
  const [riskError, setRiskError] = useState("");
  const [editingUser, setEditingUser] = useState(null);
  const [editForm, setEditForm] = useState({
    username: "",
    name: "",
    email: "",
    phone: "",
    role: "user"
  });
  const [savingUser, setSavingUser] = useState(false);
  const [deletingUserId, setDeletingUserId] = useState(null);
  const riskRecordsLoaded = useRef(false);

  const loadCustomers = useCallback(async (refreshRiskRecords = false) => {
    const listLoads = LIST_LOADERS.map(async ([key, path, normalize, label]) => {
      try {
        const { data } = await api.get(path, {
          params: { startDate: dateRange.startDate, endDate: dateRange.endDate }
        });
        const records = normalize(data);
        setLists((current) => ({ ...current, [key]: records }));
        setErrors((current) => {
          if (!current[key]) return current;
          const next = { ...current };
          delete next[key];
          return next;
        });
      } catch (error) {
        console.error(`Failed to load ${label.toLowerCase()}:`, error);
        setErrors((current) => ({
          ...current,
          [key]: error.response?.data?.message || error.message || `Could not load ${label.toLowerCase()}.`
        }));
      }
    });
    const riskLoad = refreshRiskRecords || !riskRecordsLoaded.current ? (async () => {
      try {
        const [loansResponse, ordersResponse, billsResponse] = await Promise.all([
          api.get("/loans"),
          api.get("/tack-orders"),
          api.get("/billings")
        ]);
        setRiskRecords({
          loans: getRecords(loansResponse.data, "Loan records").map((loan) => ({
            ...loan,
            phone: loan.customer_mobile || loan.mobile || "",
            email: loan.customer_email || loan.email || ""
          })),
          orders: normalizeOrders(ordersResponse.data),
          bills: normalizeBills(billsResponse.data)
        });
        riskRecordsLoaded.current = true;
        setRiskError("");
      } catch (error) {
        console.error("Failed to load all-time customer health records:", error);
        riskRecordsLoaded.current = false;
        setRiskRecords(null);
        setRiskError(error.response?.data?.message || error.message || "Could not load customer health records.");
      }
    })() : Promise.resolve();

    await Promise.all([...listLoads, riskLoad]);

    setLoading(false);
    setRefreshing(false);
  }, [dateRange]);

  useEffect(() => {
    void loadCustomers();
  }, [loadCustomers]);

  const refreshCustomers = () => {
    setErrors({});
    setRefreshing(true);
    void loadCustomers(true);
  };

  const uniqueCustomers = useMemo(() => getUniqueCustomers(lists), [lists]);
  const healthStatusByCustomer = useMemo(() => new Map(uniqueCustomers.map((customer) => [
    customer.id,
    getCustomerHealthStatus(customer, riskRecords)
  ])), [uniqueCustomers, riskRecords]);
  const currentCategory = activeCategory === "all"
    ? ALL_CUSTOMERS
    : CATEGORIES.find((category) => category.key === activeCategory) || ALL_CUSTOMERS;
  const statusOptions = ["Good", "Average", "Bad"];
  const filteredCustomers = useMemo(() => {
    const query = search.trim().toLowerCase();
    return uniqueCustomers.filter((customer) => {
      const belongsToCategory = activeCategory === "all" || Boolean(customer.sources[activeCategory]);
      const healthStatus = healthStatusByCustomer.get(customer.id);
      const hasStatus = statusFilter === "all"
        || (isCustomerHealthStatus(statusFilter) && healthStatus === statusFilter);
      const matchesSearch = !query || [
        customer.name,
        customer.phone,
        customer.email,
        healthStatus,
        ...Object.keys(customer.sources).map((source) => (
          CATEGORIES.find((category) => category.key === source)?.label
        ))
      ].some((value) => String(value || "").toLowerCase().includes(query));
      return belongsToCategory && hasStatus && matchesSearch;
    });
  }, [activeCategory, healthStatusByCustomer, search, statusFilter, uniqueCustomers]);
  const totalPages = Math.ceil(filteredCustomers.length / PAGE_SIZE);
  const safePage = Math.min(currentPage, Math.max(totalPages, 1));
  const visibleCustomers = filteredCustomers.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const customerCount = (key) => uniqueCustomers.filter((customer) => customer.sources[key]).length;

  const openEditUser = (user) => {
    if (refreshing || deletingUserId !== null || !user?.id) return;
    setEditForm({
      username: user.username || user.name || "",
      name: user.name || "",
      email: user.email || "",
      phone: user.phone || "",
      role: user.role || "user"
    });
    setEditingUser(user);
  };

  const saveUser = async (event) => {
    event.preventDefault();
    if (!editingUser || savingUser || refreshing || deletingUserId !== null) return;

    const payload = {
      username: editForm.username.trim(),
      name: editForm.name.trim() || editForm.username.trim(),
      email: editForm.email.trim(),
      phone: editForm.phone.trim(),
      role: editForm.role
    };
    if (!payload.username || !payload.email) {
      toast.error("Username and email are required.");
      return;
    }

    setSavingUser(true);
    try {
      await api.put(`/auth/users/${editingUser.id}`, payload);
      setEditingUser(null);
      toast.success("Customer updated successfully.");
      setErrors({});
      setRefreshing(true);
      await loadCustomers(true);
    } catch (error) {
      console.error("Failed to update customer:", error);
      toast.error(error.response?.data?.message || "Could not update this customer.");
    } finally {
      setSavingUser(false);
      setRefreshing(false);
    }
  };

  const deleteUser = async (user) => {
    if (!user?.id || refreshing || deletingUserId !== null) return;
    if (!window.confirm(`Delete ${user.name || "this customer"}? This cannot be undone.`)) return;

    setDeletingUserId(user.id);
    try {
      await api.delete(`/auth/users/${user.id}`);
      toast.success("Customer deleted.");
      setErrors({});
      setRefreshing(true);
      await loadCustomers(true);
    } catch (error) {
      console.error("Failed to delete customer:", error);
      toast.error(error.response?.data?.message || "Could not delete this customer.");
    } finally {
      setDeletingUserId(null);
      setRefreshing(false);
    }
  };

  return (
    <section className="min-h-full space-y-5 bg-slate-50/70 p-3 sm:p-5">
      <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-gradient-to-r from-[#06293f] via-[#073553] to-[#0b466b] px-5 py-6 text-white shadow-lg sm:px-7">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-emerald-200">Customer directory</p>
          <h1 className="mt-1 text-2xl font-black sm:text-3xl">Users Management</h1>
          <p className="mt-2 text-sm text-white/75">View registered users and customers from loans, take orders, and billing.</p>
        </div>
        <button
          type="button"
          onClick={refreshCustomers}
          disabled={refreshing}
          className="inline-flex h-11 items-center gap-2 rounded-xl bg-white px-4 text-sm font-bold text-[#073553] transition hover:bg-emerald-50 disabled:cursor-wait disabled:opacity-70"
        >
          <RefreshCw size={17} className={refreshing ? "animate-spin" : ""} aria-hidden="true" />
          {refreshing ? "Refreshing..." : "Refresh"}
        </button>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
        {[ALL_CUSTOMERS, ...CATEGORIES].map((category) => {
          const Icon = category.icon;
          const theme = CATEGORY_CARD_THEMES[category.key];
          return (
            <button
              key={category.key}
              type="button"
              onClick={() => {
                setActiveCategory(category.key);
                setSearch("");
                setCurrentPage(1);
              }}
              aria-pressed={activeCategory === category.key}
              style={{ ...theme.card, borderColor: activeCategory === category.key ? "#a7d5f3" : theme.card.borderColor }}
              className={`relative flex min-h-[128px] min-w-0 items-center gap-3 overflow-hidden rounded-2xl border p-4 text-left shadow-[0_8px_24px_rgba(30,41,59,0.12)] transition-all hover:-translate-y-1 hover:shadow-[0_12px_30px_rgba(30,41,59,0.18)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 focus-visible:ring-offset-2 ${
                activeCategory === category.key ? "ring-2 ring-emerald-200" : ""
              }`}
            >
              <span style={theme.icon} className="z-10 flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-white shadow-md">
                <Icon size={22} aria-hidden="true" />
              </span>
              <span className="relative z-10 min-w-0 flex-1 pr-5">
                <span className="block text-sm font-bold leading-snug text-slate-200">{category.label}</span>
                <span className="mt-1 block break-words text-2xl font-black leading-tight tracking-tight text-white">
                  {loading && uniqueCustomers.length === 0 ? "—" : category.key === "all" ? uniqueCustomers.length : customerCount(category.key)}
                </span>
                <span className="mt-1 block text-[11px] font-semibold leading-snug text-emerald-200">
                  {category.key === "all" ? "Unique customers across all sources" : `Customers with ${category.label.toLowerCase()}`}
                </span>
              </span>
              <span className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full border border-black/5 bg-white/70 text-sm text-slate-700 shadow-sm" aria-hidden="true">
                <ChevronRight size={16} />
              </span>
              <span aria-hidden="true" style={{ color: theme.accent }} className="absolute bottom-0 right-0 flex h-7 items-end gap-1 opacity-70">
                {[10, 16, 13, 22].map((height, index) => (
                  <span key={index} className="w-1.5 rounded-t-sm bg-current" style={{ height: `${height}px` }} />
                ))}
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm xl:flex-row xl:flex-nowrap xl:items-end">
        <label className="relative min-w-[220px] flex-1">
          <Search size={17} aria-hidden="true" className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setCurrentPage(1);
            }}
            placeholder={`Search ${currentCategory.label.toLowerCase()}...`}
            aria-label={`Search ${currentCategory.label.toLowerCase()}`}
            className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3 text-sm outline-none focus:border-[#084c77] focus:ring-2 focus:ring-emerald-100"
          />
        </label>
        <div className="grid gap-2 sm:grid-cols-2 xl:flex xl:flex-nowrap">
          <label>
            <span className="sr-only">Filter by source</span>
            <CustomSelect
              value={activeCategory}
              onChange={(event) => {
                setActiveCategory(event.target.value);
                setCurrentPage(1);
              }}
              aria-label="Filter by source"
              className="h-11 w-full min-w-[165px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-700 outline-none focus:border-[#084c77] focus:ring-2 focus:ring-emerald-100"
            >
              <option value="all">All Sources</option>
              {CATEGORIES.map((category) => <option key={category.key} value={category.key}>{category.label}</option>)}
            </CustomSelect>
          </label>
          <label>
            <span className="sr-only">Filter by status</span>
            <CustomSelect
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value);
                setCurrentPage(1);
              }}
              aria-label="Filter by status"
              className="h-11 w-full min-w-[165px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-700 outline-none focus:border-[#084c77] focus:ring-2 focus:ring-emerald-100"
            >
              <option value="all">All Statuses</option>
              {statusOptions.map((status) => <option key={status} value={status}>{status}</option>)}
            </CustomSelect>
          </label>
          <DateRangeFilter
            initialValue={dateRange}
            onApply={(range) => {
              setDateRange(range);
              setCurrentPage(1);
            }}
            compact
            className="w-full xl:w-auto"
          />
        </div>
        <div className="flex items-center justify-between gap-2 xl:justify-end">
          <div className="flex h-11 shrink-0 items-center rounded-xl border border-slate-200 bg-slate-50 p-1" role="group" aria-label="Customer view options">
            <button
              type="button"
              onClick={() => setViewMode("table")}
              aria-label="Show customers in table view"
              aria-pressed={viewMode === "table"}
              title="Table view"
              className={`flex h-9 w-9 items-center justify-center rounded-lg transition ${viewMode === "table" ? "bg-[#073553] text-white shadow-sm" : "text-slate-500 hover:bg-white"}`}
            >
              <List size={18} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("cards")}
              aria-label="Show customers in card view"
              aria-pressed={viewMode === "cards"}
              title="Card view"
              className={`flex h-9 w-9 items-center justify-center rounded-lg transition ${viewMode === "cards" ? "bg-[#073553] text-white shadow-sm" : "text-slate-500 hover:bg-white"}`}
            >
              <LayoutGrid size={17} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {riskError && (
          <div role="alert" className="m-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            Customer health statuses are unavailable: {riskError}
          </div>
        )}
        {errors[activeCategory] && (
          <div role="alert" className="m-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            Could not load {currentCategory.label.toLowerCase()}: {errors[activeCategory]}
          </div>
        )}

        {viewMode === "table" ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-gradient-to-r from-[#0A3556] to-[#1687C8] text-[10px] font-bold uppercase tracking-wide text-white">
                <tr>
                  <th className="rounded-tl-xl px-4 py-4">S No</th>
                  <th className="px-4 py-4">Customer</th>
                  <th className="px-4 py-4">Contact</th>
                  <th className="px-4 py-4">Status</th>
                  <th className="px-4 py-4">Latest Activity</th>
                  <th className="rounded-tr-xl px-4 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleCustomers.map((customer, index) => (
                  <tr key={customer.id} className="transition hover:bg-emerald-50/30">
                    <td className="px-5 py-4 font-semibold text-slate-500">{(safePage - 1) * PAGE_SIZE + index + 1}</td>
                    <td className="px-5 py-4">
                      <p className="font-bold text-slate-800">{customer.name}</p>
                      {customer.email && <p className="mt-0.5 text-xs text-slate-500">{customer.email}</p>}
                    </td>
                    <td className="px-5 py-4 text-slate-600">{customer.phone || "—"}</td>
                    <td className="px-5 py-4">
                      <div className="flex flex-wrap gap-1.5">
                        <CustomerHealthBadge status={healthStatusByCustomer.get(customer.id)} />
                      </div>
                    </td>
                    <td className="px-5 py-4 text-slate-600">{formatDate(customer.date)}</td>
                    <td className="px-5 py-4 text-right">
                      <CustomerLinks
                        customer={customer}
                        healthStatus={healthStatusByCustomer.get(customer.id)}
                        onEdit={openEditUser}
                        onDelete={deleteUser}
                        deletingUserId={deletingUserId}
                        disabled={refreshing || savingUser}
                      />
                    </td>
                  </tr>
                ))}
                {!loading && filteredCustomers.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-5 py-12 text-center">
                      <EmptyState category={currentCategory.label} search={search} />
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3">
            {visibleCustomers.map((customer) => (
              <article key={customer.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-emerald-200 hover:shadow-md">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="truncate font-bold text-slate-800">{customer.name}</h3>
                    <p className="mt-1 break-all text-xs text-slate-500">{customer.email || customer.phone || "No contact details"}</p>
                  </div>
                  <span className="shrink-0 rounded-lg bg-emerald-50 px-2 py-1 text-xs font-semibold text-[#084c77]">
                    {formatDate(customer.date)}
                  </span>
                </div>
                {customer.phone && customer.email && (
                  <p className="mt-1 text-xs text-slate-500">{customer.phone}</p>
                )}
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <CustomerHealthBadge status={healthStatusByCustomer.get(customer.id)} />
                </div>
                <div className="mt-4 flex justify-end border-t border-slate-100 pt-2">
                  <CustomerLinks
                    customer={customer}
                    healthStatus={healthStatusByCustomer.get(customer.id)}
                    onEdit={openEditUser}
                    onDelete={deleteUser}
                    deletingUserId={deletingUserId}
                    disabled={refreshing || savingUser}
                  />
                </div>
              </article>
            ))}
            {!loading && filteredCustomers.length === 0 && (
              <div className="col-span-full py-8 text-center">
                <EmptyState category={currentCategory.label} search={search} />
              </div>
            )}
          </div>
        )}
        <div className="flex flex-col gap-3 border-t border-slate-100 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-slate-500">
            Showing {filteredCustomers.length ? (safePage - 1) * PAGE_SIZE + 1 : 0} to {Math.min(safePage * PAGE_SIZE, filteredCustomers.length)} of {filteredCustomers.length} customers
          </p>
          <div className="flex items-center justify-end gap-1">
            <button
              type="button"
              onClick={() => setCurrentPage(Math.max(1, safePage - 1))}
              disabled={safePage <= 1 || loading}
              aria-label="Previous page"
              className="rounded-md border border-slate-200 p-2 text-slate-500 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft size={16} aria-hidden="true" />
            </button>
            <span className="min-w-9 rounded-md bg-[#1687C8] px-2.5 py-2 text-center text-xs font-bold text-white">{safePage}</span>
            <span className="px-1 text-xs text-slate-400">of {Math.max(totalPages, 1)}</span>
            <button
              type="button"
              onClick={() => setCurrentPage(Math.min(Math.max(totalPages, 1), safePage + 1))}
              disabled={safePage >= totalPages || loading}
              aria-label="Next page"
              className="rounded-md border border-slate-200 p-2 text-slate-500 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronRight size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>
      {editingUser && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm">
          <form onSubmit={saveUser} className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="border-b border-slate-100 px-6 py-5">
              <h2 className="text-lg font-extrabold text-slate-800">Edit Customer</h2>
              <p className="mt-1 text-xs text-slate-500">Update this registered account's details.</p>
            </div>
            <div className="grid gap-4 p-6 sm:grid-cols-2">
              {[
                { name: "username", label: "Username", required: true },
                { name: "name", label: "Full name" },
                { name: "email", label: "Email address", required: true, type: "email" },
                { name: "phone", label: "Phone number", type: "tel" }
              ].map((field) => (
                <label key={field.name} className="text-xs font-semibold text-slate-600">
                  {field.label}{field.required ? " *" : ""}
                  <input
                    type={field.type || "text"}
                    required={field.required}
                    value={editForm[field.name]}
                    onChange={(event) => setEditForm((current) => ({
                      ...current,
                      [field.name]: event.target.value
                    }))}
                    className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-normal outline-none focus:border-[#1687C8] focus:ring-2 focus:ring-emerald-100"
                  />
                </label>
              ))}
              <label className="text-xs font-semibold text-slate-600">
                Role
                <select
                  value={editForm.role}
                  onChange={(event) => setEditForm((current) => ({
                    ...current,
                    role: event.target.value
                  }))}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal outline-none focus:border-[#1687C8]"
                >
                  <option value="user">Customer</option>
                  <option value="manager">Manager</option>
                  <option value="dealer">Dealer</option>
                  <option value="admin">Admin</option>
                </select>
              </label>
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-100 px-6 py-4">
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                disabled={savingUser}
                className="rounded-lg border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingUser}
                className="inline-flex min-w-32 items-center justify-center gap-2 rounded-lg bg-[#1687C8] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#004069] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {savingUser && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />}
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}

function CustomerHealthBadge({ status }) {
  const colorClass = status === "Good"
    ? "bg-emerald-100 text-emerald-800"
    : status === "Average"
      ? "bg-amber-100 text-amber-800"
      : status === "Bad"
        ? "bg-rose-100 text-rose-800"
        : "bg-slate-100 text-slate-600";
  return (
    <span
      title="Customer health based on unpaid bills and loan status"
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ${colorClass}`}
    >
      {status || "Unknown"}
    </span>
  );
}

function CustomerLinks({
  customer,
  healthStatus,
  onEdit,
  onDelete,
  deletingUserId,
  disabled
}) {
  const userRecords = customer.sources.users?.userRecords || [];
  const registeredUser = userRecords.length === 1 ? userRecords[0] : null;

  return (
    <div className="flex flex-wrap justify-end gap-1">
      <Link
        to="/admin/users/management/details"
        state={{ customer: { ...customer, healthStatus } }}
        aria-label={`View details for ${customer.name}`}
        title="View customer details"
        className="inline-flex items-center gap-1 rounded-lg px-2 py-2 text-xs font-bold text-[#084c77] transition hover:bg-emerald-50"
      >
        <Eye size={16} aria-hidden="true" />
        View
      </Link>
      {registeredUser && (
        <>
          <button
            type="button"
            onClick={() => onEdit(registeredUser)}
            disabled={disabled || deletingUserId !== null}
            aria-label={`Edit ${customer.name}`}
            title="Edit customer"
            className="inline-flex items-center gap-1 rounded-lg px-2 py-2 text-xs font-bold text-[#084c77] transition hover:bg-sky-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Pencil size={15} aria-hidden="true" />
            Edit
          </button>
          <button
            type="button"
            onClick={() => onDelete(registeredUser)}
            disabled={disabled || deletingUserId !== null}
            aria-label={`Delete ${customer.name}`}
            title="Delete customer"
            className="inline-flex items-center gap-1 rounded-lg px-2 py-2 text-xs font-bold text-rose-700 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Trash2 size={15} aria-hidden="true" />
            Delete
          </button>
        </>
      )}
    </div>
  );
}

function EmptyState({ category, search }) {
  return (
    <>
      <p className="font-semibold text-slate-700">No {category.toLowerCase()} found</p>
      <p className="mt-1 text-xs text-slate-500">
        {search ? "Try another search term." : "Records will appear here when they are available."}
      </p>
    </>
  );
}
