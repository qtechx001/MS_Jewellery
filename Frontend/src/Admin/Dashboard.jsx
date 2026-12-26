import React, { useEffect, useState, useCallback } from "react";
import { useAdmin } from "../PrivateRouter/AdminContext";
import { formatRateDate } from "../PrivateRouter/goldRateUtils";
import useGoldRates from "../PrivateRouter/useGoldRates";
import api from "../api";
import DateRangeFilter from "./Components/DateRangeFilter";
import { formatCurrency } from "../utils/currency";
import { Toaster } from "react-hot-toast";
import { useNavigate } from "react-router-dom";
import {
  FiUsers,
  FiBox,
  FiArrowRight,
  FiMoreHorizontal,
  FiChevronRight,
  FiLayers,
  FiAlertTriangle,
  FiFileText
} from "react-icons/fi";
import { FaRupeeSign, FaCoins, FaGem, FaHandHoldingUsd, FaShieldAlt } from "react-icons/fa";
import { Bar, Doughnut } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
  Filler
} from 'chart.js';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
  Filler
);

const backendUrl = (import.meta.env.VITE_BACKEND_URL || "http://localhost:5000").replace(/\/$/, "");

const getDashboardImageUrl = (image) => {
  if (!image) return "/images/categories/necklacecat.png";
  if (/^(https?:|data:|blob:|\/images\/)/i.test(image)) return image;
  return `${backendUrl}${image.startsWith("/") ? image : `/${image}`}`;
};

const DEFAULT_DASHBOARD_DATA = {
  stats: [
    {
      id: "total_customers",
      label: "Total Customers",
      value: "—",
      trend: "Users table count",
      trendUp: true,
      icon: "users",
      color: "emerald"
    },
    {
      id: "active_gold_loans",
      label: "Active Gold Loans",
      value: "—",
      trend: "Live API count",
      trendUp: true,
      icon: "loan",
      color: "amber"
    },
    {
      id: "today_collection",
      label: "Today's Collection",
      value: "—",
      trend: "Billing + loan collections",
      trendUp: true,
      icon: "rupee",
      color: "emerald"
    },
    {
      id: "gold_stock_value",
      label: "Gold Stock Value",
      value: "—",
      trend: "Live API estimate",
      trendUp: true,
      icon: "gold",
      color: "amber"
    },
    {
      id: "total_products",
      label: "Total Products",
      value: "0",
      trend: "Inventory",
      trendUp: true,
      icon: "products",
      color: "blue"
    },
    {
      id: "total_categories",
      label: "Total Categories",
      value: "0",
      trend: "Categories",
      trendUp: true,
      icon: "categories",
      color: "purple"
    },
    {
      id: "completed_loans",
      label: "Completed Loans",
      value: "0",
      trend: "Closed loans",
      trendUp: true,
      icon: "completed",
      color: "teal"
    },
    {
      id: "low_stock_products",
      label: "Low Stock Products",
      value: "0",
      trend: "Below 10 units",
      trendUp: false,
      icon: "low-stock",
      color: "rose"
    }
  ],
  totalLoansCount: 0,
  loanStatusCounts: {
    Active: 0,
    Processing: 0,
    Pending: 0,
    Overdue: 0,
    Completed: 0,
  },
  revenueTrends: [],
  topProducts: []
};

const Dashboard = () => {
  const navigate = useNavigate();
  const { dashboardData, setDashboardCached } = useAdmin();
  const { current: currentGoldRates, loading: goldRatesLoading } = useGoldRates();
  const [dateRange, setDateRange] = useState({ preset: "all", startDate: "", endDate: "" });
  const [metricsError, setMetricsError] = useState(false);
  const metricsLoading = !dashboardData?.stats && !metricsError;

  const fetchDashboardData = useCallback(async () => {
    try {
      const response = await api.get('/dashboard', {
        params: {
          datePreset: dateRange.preset,
          startDate: dateRange.startDate,
          endDate: dateRange.endDate
        }
      });
      if (!response.data?.stats) throw new Error("Dashboard API returned no metrics");
      setDashboardCached(response.data);
      setMetricsError(false);
    } catch (error) {
      setMetricsError(true);
      console.error("Failed to refresh dashboard metrics:", error);
    }
  }, [dateRange, setDashboardCached]);

  useEffect(() => {
    const initialRefresh = window.setTimeout(() => fetchDashboardData(), 0);
    const refreshInterval = window.setInterval(() => {
      if (document.visibilityState === "visible") fetchDashboardData();
    }, 30000);
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") fetchDashboardData();
    };
    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () => {
      window.clearTimeout(initialRefresh);
      window.clearInterval(refreshInterval);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, [fetchDashboardData]);

  // Safe resolved data (merged with defaults so it ALWAYS renders properly)
  const data = dashboardData || DEFAULT_DASHBOARD_DATA;
  const stats = dashboardData?.stats || [];
  const recentLoans = Array.isArray(data.recentLoans) ? data.recentLoans : [];
  const topProducts = Array.isArray(data.topProducts) ? data.topProducts : [];
  const loanStatusCounts = data.loanStatusCounts || DEFAULT_DASHBOARD_DATA.loanStatusCounts;
  const revenueTrends = Array.isArray(dashboardData?.revenueTrends) ? dashboardData.revenueTrends : [];
  const totalLoansCount = data.totalLoansCount ?? 0;
  const summaryCards = [
    {
      id: "total_customers",
      icon: <FiUsers />,
      iconStyle: { backgroundColor: "#EAF4FB", color: "#0571BA" },
      cardStyle: { backgroundColor: "#FFFFFF", borderColor: "#DCE7F0" },
      accentColor: "#0571BA",
      chartColor: "#0571BA",
      trendUp: true
    },
    {
      id: "active_gold_loans",
      icon: <FaCoins />,
      iconStyle: { backgroundColor: "#FFF3E6", color: "#BD6500" },
      cardStyle: { backgroundColor: "#FFFFFF", borderColor: "#F0E2D2" },
      accentColor: "#F28900",
      chartColor: "#F28900"
    },
    {
      id: "today_collection",
      icon: <FaRupeeSign />,
      iconStyle: { backgroundColor: "#EAF4FB", color: "#0571BA" },
      cardStyle: { backgroundColor: "#FFFFFF", borderColor: "#DCE7F0" },
      accentColor: "#0571BA",
      chartColor: "#0571BA"
    },
    {
      id: "gold_stock_value",
      icon: <FaGem />,
      iconStyle: { backgroundColor: "#FFF3E6", color: "#BD6500" },
      cardStyle: { backgroundColor: "#FFFFFF", borderColor: "#F0E2D2" },
      accentColor: "#F28900",
      chartColor: "#F28900"
    },
    {
      id: "total_products",
      icon: <FiBox />,
      iconStyle: { backgroundColor: "#EAF4FB", color: "#0571BA" },
      cardStyle: { backgroundColor: "#FFFFFF", borderColor: "#DCE7F0" },
      accentColor: "#0571BA",
      chartColor: "#0571BA"
    },
    {
      id: "total_categories",
      icon: <FiLayers />,
      iconStyle: { backgroundColor: "#EEF3F8", color: "#0A416E" },
      cardStyle: { backgroundColor: "#FFFFFF", borderColor: "#DCE7F0" },
      accentColor: "#0A416E",
      chartColor: "#0A416E"
    },
    {
      id: "completed_loans",
      icon: <FaCoins />,
      iconStyle: { backgroundColor: "#EAF4FB", color: "#0571BA" },
      cardStyle: { backgroundColor: "#FFFFFF", borderColor: "#DCE7F0" },
      accentColor: "#0571BA",
      chartColor: "#0571BA"
    },
    {
      id: "low_stock_products",
      icon: <FiAlertTriangle />,
      iconStyle: { backgroundColor: "#FFF1F2", color: "#BE123C" },
      cardStyle: { backgroundColor: "#FFFFFF", borderColor: "#F2DDE1" },
      accentColor: "#BE123C",
      chartColor: "#BE123C"
    }
  ].map((card) => {
    const defaultStat = DEFAULT_DASHBOARD_DATA.stats.find((stat) => stat.id === card.id);
    const liveStat = stats.find((stat) => stat.id === card.id);
    return {
      ...defaultStat,
      ...liveStat,
      ...card,
      value: liveStat?.value ?? (metricsLoading ? "Loading…" : metricsError ? "Unavailable" : "—"),
    };
  });

  // Status styling
  const getStatusBadge = (status) => {
    switch (status) {
      case "Active":
      case "Delivered":
        return "bg-emerald-50 text-emerald-600 font-semibold";
      case "Completed":
        return "bg-teal-50 text-teal-700 font-semibold";
      case "Processing":
        return "bg-amber-50 text-amber-600 font-semibold";
      case "Pending":
        return "bg-sky-50 text-sky-600 font-semibold";
      case "Overdue":
      case "Cancelled":
        return "bg-rose-50 text-rose-600 font-semibold";
      default:
        return "bg-slate-50 text-slate-600 font-semibold";
    }
  };

  // ── Bar Chart Data & Options ──────────────────────────────────────
  const barLabels = revenueTrends.map(t => t.label || t.month || "");
  const barValues = revenueTrends.map(t => Number(t.revenue) || 0);

  const barChartData = {
    labels: barLabels,
    datasets: [
      {
        label: 'Sales',
        data: barValues,
        backgroundColor: '#0571BA',
        hoverBackgroundColor: '#075B93',
        borderRadius: 6,
        borderSkipped: false,
        categoryPercentage: 0.65,
        barPercentage: 0.75,
      }
    ]
  };

  const barChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: '#0F172A',
        titleColor: '#F8FAFC',
        bodyColor: '#3495d3',
        padding: { top: 8, bottom: 8, left: 12, right: 12 },
        cornerRadius: 8,
        displayColors: false,
        callbacks: {
          title: (items) => {
            const idx = items[0]?.dataIndex;
            return revenueTrends[idx]?.date || items[0]?.label || "";
          },
          label: (context) => `● ${formatCurrency(context.parsed.y)}`
        }
      }
    },
    scales: {
      y: {
        beginAtZero: true,
        ticks: {
          callback: (value) => {
            if (value === 0) return '0';
            if (value >= 100000) return `${(value / 1000).toFixed(0)}K`;
            return `${(value / 1000).toFixed(0)}K`;
          },
          color: '#94A3B8',
          font: { size: 11, weight: '500' }
        },
        grid: { color: '#F1F5F9', drawBorder: false },
        border: { dash: [4, 4], display: false }
      },
      x: {
        ticks: { color: '#94A3B8', font: { size: 11, weight: '500' } },
        grid: { display: false, drawBorder: false }
      }
    }
  };

  // ── Doughnut Chart: Loan Status ──────────────────────────────────
  const loanStatusLabels = ['Active', 'Processing', 'Pending', 'Overdue', 'Completed'];
  const loanStatusColors = ['#1077b9', '#F59E0B', '#38BDF8', '#EF4444', '#0f4e76'];
  const loanStatusValues = [
    loanStatusCounts.Active ?? 0,
    loanStatusCounts.Processing ?? 0,
    loanStatusCounts.Pending ?? 0,
    loanStatusCounts.Overdue ?? 0,
    loanStatusCounts.Completed ?? 0,
  ];
  const totalLoanStatusSum = loanStatusValues.reduce((a, b) => a + b, 0) || 1;

  const doughnutData = {
    labels: loanStatusLabels,
    datasets: [
      {
        data: loanStatusValues,
        backgroundColor: loanStatusColors,
        borderWidth: 0,
        cutout: '72%',
        hoverOffset: 4
      }
    ]
  };

  const doughnutOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: '#0F172A',
        titleColor: '#F8FAFC',
        bodyColor: '#F8FAFC',
        cornerRadius: 8,
        callbacks: {
          label: (ctx) => ` ${ctx.label}: ${ctx.raw} (${((ctx.raw / totalLoanStatusSum) * 100).toFixed(0)}%)`
        }
      }
    }
  };

  const loanStatusLegend = loanStatusLabels.map((label, idx) => ({
    label,
    count: loanStatusValues[idx],
    pct: `${Math.round((loanStatusValues[idx] / totalLoanStatusSum) * 100)}%`,
    color: loanStatusColors[idx]
  }));

  return (
    <div className="space-y-6 pb-12 bg-[#F8FAFC] min-h-screen">
      <Toaster position="top-right" />

      <section className="relative flex h-[170px] items-center overflow-hidden rounded-xl border border-[#f28900]/70 bg-[#0a2942] shadow-sm sm:h-[184px]">
        <img
          src="/images/Hero/ms_jewel_hero4.jpg"
          alt=""
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#071e32]/95 via-[#0a3556]/80 to-transparent" />
        <div className="relative z-10 flex h-full w-full items-center px-5 sm:px-9">
          <div className="max-w-[58%] sm:max-w-[52%]">
            <p className="text-xs font-semibold tracking-wide text-[#F28900] sm:text-base" style={{ color: "#F28900", textShadow: "0 1px 4px rgba(0,0,0,0.8)" }}>Welcome to</p>
            <h1
              className="mt-0.5 font-serif text-3xl font-bold leading-none sm:text-5xl"
              style={{ color: "#f28900", textShadow: "0 2px 8px rgba(0,0,0,0.9)" }}
            >
              MS Jewellery
            </h1>
            <p className="mt-2 max-w-md text-[10px] leading-relaxed text-white/90 sm:text-sm" style={{ color: "#FFFFFF", textShadow: "0 1px 4px rgba(0,0,0,0.85)" }}>
              Your trusted jewellery &amp; gold loan management partner
            </p>
            <div className="mt-3 hidden items-center gap-2 text-[9px] font-bold uppercase tracking-[0.2em] text-[#F28900] sm:flex" style={{ color: "#F28900", textShadow: "0 1px 4px rgba(0,0,0,0.85)" }}>
              <span>Purity</span><span className="text-white/50">|</span>
              <span>Trust</span><span className="text-white/50">|</span>
              <span>Prosperity</span>
            </div>
          </div>
          <div className="ml-auto hidden max-w-[180px] space-y-3 pr-3 text-[#F28900] lg:block" style={{ color: "#F28900", textShadow: "0 1px 4px rgba(0,0,0,0.85)" }}>
            <div className="flex items-center gap-2">
              <FaGem className="shrink-0 text-lg" />
              <span className="text-[9px] font-bold uppercase leading-tight tracking-wide">Traditional Values</span>
            </div>
            <div className="flex items-center gap-2">
              <FaShieldAlt className="shrink-0 text-lg" />
              <span className="text-[9px] font-bold uppercase leading-tight tracking-wide">Modern Management</span>
            </div>
            <div className="flex items-center gap-2">
              <FiUsers className="shrink-0 text-lg" />
              <span className="text-[9px] font-bold uppercase leading-tight tracking-wide">Customer Satisfaction</span>
            </div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-x-2 gap-y-[20px] sm:grid-cols-2 xl:grid-cols-4">
        {summaryCards.map((card) => (
          <article
            key={card.id}
            style={{ ...card.cardStyle, borderLeftColor: card.accentColor }}
            className="relative flex h-[160px] min-w-0 items-center gap-3 overflow-hidden rounded-xl border-l-4 border-y border-r p-3 shadow-[0_3px_12px_rgba(30,41,59,0.1)] transition-all hover:-translate-y-0.5 hover:shadow-md"
          >
            <div style={card.iconStyle} className="z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-xl shadow-md">
              {card.icon}
            </div>
            <div className="relative z-10 min-w-0 self-center">
              <p style={{ color: "#647587" }} className="truncate text-[11px] font-semibold">{card.label}</p>
              <p style={{ color: "#0A2942" }} className="mt-1 truncate text-[19px] font-black leading-none tracking-tight">{card.value}</p>
              <div style={{ color: metricsError ? "#BE123C" : card.accentColor }} className="mt-2 flex items-center gap-1 text-[11px] font-extrabold">
                <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${!metricsError && card.id !== "today_collection" ? "animate-pulse bg-current" : "bg-current"}`} />
                <span>{card.trend}</span>
              </div>
              <p               style={{ color: "#8493A2" }} className="mt-0.5 text-[9px] font-medium">
                {card.id === "today_collection"
                  ? metricsLoading
                    ? "Loading collection data…"
                    : metricsError && !dashboardData?.stats
                      ? "Collection data unavailable"
                      : `Billing ${formatCurrency(Number(card.billing_collection) || 0)} · Loan ${formatCurrency(Number(card.loan_collection) || 0)}`
                  : metricsError && dashboardData?.stats
                    ? "Refresh failed · showing last data"
                    : metricsLoading
                      ? "Loading live API data…"
                      : "Updates every 30 seconds"}
              </p>
            </div>
            <button
              type="button"
              aria-label={`View ${card.label}`}
              onClick={() => navigate({
                total_customers: "/admin/loans/customermanagement",
                gold_stock_value: "/admin/products/stock",
                total_products: "/admin/products/all",
                total_categories: "/admin/products/category",
                completed_loans: "/admin/loans/allloans",
                low_stock_products: "/admin/products/stock"
              }[card.id] || "/admin/loans/allloans")}
              className="absolute right-2 top-2 z-10 flex h-5 w-5 items-center justify-center rounded-full border border-black/5 bg-white/65 text-[10px] text-slate-700 transition hover:bg-white"
            >
              <FiChevronRight />
            </button>
            <div style={{ color: card.chartColor }} className="absolute bottom-3 right-3 flex h-7 items-end gap-[3px]">
              {[11, 17, 13, 23].map((height, index) => (
                <span key={index} className="w-[4px] rounded-t-sm bg-current" style={{ height: `${height}px` }} />
              ))}
            </div>
          </article>
        ))}
      </div>

      <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-xs">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-xs font-black uppercase tracking-widest text-slate-500">
            Quick Actions & Shortcuts
          </h3>
          <span className="text-[10px] font-semibold text-slate-400">One-click management</span>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7">
          {[
            { label: "Add Product", icon: <FiBox size={18} />, color: "from-[#0571ba] to-[#075b93]", path: "/admin/products/add" },
            { label: "New Bill", icon: <FiFileText size={18} />, color: "from-[#f28900] to-[#bd6500]", path: "/admin/billings/new" },
            { label: "New Loan", icon: <FaHandHoldingUsd size={18} />, color: "from-[#1687c8] to-[#075b93]", path: "/admin/loans/createloan" },
            { label: "All Loans", icon: <FaCoins size={18} />, color: "from-[#0571ba] to-[#075b93]", path: "/admin/loans/allloans" },
            { label: "Customers", icon: <FiUsers size={18} />, color: "from-[#f28900] to-[#bd6500]", path: "/admin/loans/customermanagement" },
            { label: "Stock Details", icon: <FiBox size={18} />, color: "from-[#1687c8] to-[#075b93]", path: "/admin/products/stock" },
            { label: "Daily Gold Rate", icon: <FaGem size={18} />, color: "from-[#0571ba] to-[#075b93]", path: "/admin/settings/daily-gold-rate" }
          ].map((action) => (
            <button
              key={action.label}
              type="button"
              onClick={() => navigate(action.path)}
              className="group flex flex-col items-center gap-2.5 rounded-2xl border border-slate-100 bg-slate-50/40 p-3.5 transition-all hover:border-slate-200 hover:bg-white hover:shadow-md"
            >
              <span className={`flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br ${action.color} text-white shadow-sm transition-transform group-hover:scale-105`}>
                {action.icon}
              </span>
              <span className="text-center text-xs font-bold leading-tight text-slate-700">{action.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* ── Active daily precious rates banner ── */}
      <div className="relative isolate overflow-hidden rounded-2xl border border-[#1b6593] bg-[#0a2942] p-5 text-white shadow-lg shadow-blue-950/10 sm:p-6">
        <div className="pointer-events-none absolute -right-10 -top-20 -z-10 h-56 w-56 rounded-full bg-sky-300/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 -z-10 h-48 w-48 rounded-full bg-orange-300/10 blur-3xl" />
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-orange-200/20 bg-white/10 text-lg text-[#F28900] shadow-inner backdrop-blur">
              <FaGem />
            </div>
            <div className="min-w-0">
              <p className="mb-0.5 text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-100/70">Daily market snapshot</p>
              <h2 className="text-base font-extrabold tracking-wide text-white">
                MS Jewellery Precious Rates
              </h2>
              <p className="mt-1 text-xs font-medium text-emerald-50/75">
                {goldRatesLoading ? "Refreshing rates..." : currentGoldRates ? `Effective ${formatRateDate(currentGoldRates.rate_date)}` : "Live benchmark market rates"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate("/admin/settings/daily-gold-rate")}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-white/15 bg-white px-4 py-2.5 text-xs font-bold text-[#0a2942] shadow-md transition hover:bg-orange-50 focus:outline-none focus:ring-2 focus:ring-orange-300 focus:ring-offset-2 focus:ring-offset-[#0a2942]"
          >
            Manage rates <span aria-hidden="true" className="text-sm">→</span>
          </button>
        </div>

        {currentGoldRates?.rates?.length ? (
          <div className="mt-5 space-y-3">
            {[...new Set(currentGoldRates.rates.map((rate) => rate.metal_type))]
              .sort((first, second) => {
                const metalOrder = ["Gold", "Silver", "Platinum", "Diamond"];
                const firstIndex = metalOrder.indexOf(first);
                const secondIndex = metalOrder.indexOf(second);
                return (firstIndex === -1 ? metalOrder.length : firstIndex)
                  - (secondIndex === -1 ? metalOrder.length : secondIndex);
              })
              .map((metal) => (
                <section key={metal} className="grid gap-2 border-t border-white/15 pt-3 first:border-t-0 first:pt-0 sm:grid-cols-[100px_minmax(0,1fr)] sm:items-center">
                  <h3 className="text-sm font-bold text-emerald-100">{metal}</h3>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
                    {currentGoldRates.rates
                      .filter((rate) => rate.metal_type === metal)
                      .map((rate) => (
                        <div key={`${rate.metal_type}-${rate.purity}`} className="group rounded-xl border border-white/10 bg-white/[0.08] px-3.5 py-3 backdrop-blur-sm transition hover:-translate-y-0.5 hover:border-amber-200/40 hover:bg-white/[0.13]">
                          <span className="block truncate text-[10px] font-bold uppercase tracking-[0.1em] text-emerald-50/70">
                            {rate.metal_type === "Gold" ? ({
                              "999": "24K (999)",
                              "916": "22K (916)",
                              "833": "20K (833)",
                              "750": "18K (750)",
                              "585": "14K (585)"
                            })[rate.purity] || rate.purity : rate.purity}
                          </span>
                          <p className="mt-1.5 text-base font-extrabold tabular-nums text-white">
                            {formatCurrency(rate.rate_per_unit ?? rate.rate_per_gram)}
                            <span className="ml-1 text-xs font-semibold text-emerald-100/70">/{rate.rate_unit === "carat" ? "ct" : "g"}</span>
                          </p>
                        </div>
                      ))}
                  </div>
                </section>
              ))}
          </div>
        ) : (
          <p className="mt-5 rounded-xl border border-white/10 bg-white/[0.08] px-4 py-3 text-sm font-medium text-emerald-50/80">
            No active metal rates are configured yet.
          </p>
        )}
      </div>

      {/* ── Middle Section: Charts (Sales Overview & Loan Status) ──── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Sales Overview (65% width) */}
        <div className="lg:col-span-8 bg-white p-5 sm:p-6 rounded-2xl border border-slate-100 shadow-sm flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base sm:text-lg font-bold text-slate-800">Sales Overview</h3>
              <p className="mt-0.5 text-[11px] text-slate-400">Live billing data · refreshes every 30 seconds</p>
            </div>
            <DateRangeFilter onApply={setDateRange} className="max-w-full sm:max-w-[360px]" />
          </div>
          <div className="relative h-[260px] sm:h-[280px] w-full pt-2">
            {metricsLoading
              ? <div className="flex h-full items-center justify-center text-sm font-medium text-slate-400">Loading sales data…</div>
              : metricsError && !dashboardData
                ? <div className="flex h-full items-center justify-center text-sm font-medium text-rose-500">Sales data is unavailable.</div>
                : revenueTrends.length > 0
                  ? <Bar data={barChartData} options={barChartOptions} />
                  : <div className="flex h-full items-center justify-center text-sm font-medium text-slate-400">No sales recorded for this period.</div>}
          </div>
        </div>

        {/* Right: Loan Status Donut Chart (35% width, Replacing Order Status) */}
        <div className="lg:col-span-4 bg-white p-5 sm:p-6 rounded-2xl border border-slate-100 shadow-sm flex flex-col justify-between">
          <h3 className="text-base sm:text-lg font-bold text-slate-800 mb-2">Loan Status</h3>
          <div className="flex flex-col sm:flex-row lg:flex-row items-center justify-between gap-4 my-auto py-2">
            {/* Donut with center text */}
            <div className="relative w-40 h-40 shrink-0 flex items-center justify-center">
              <Doughnut data={doughnutData} options={doughnutOptions} />
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-2xl font-black text-slate-800 leading-none">
                  {totalLoansCount}
                </span>
                <span className="text-[11px] font-bold text-slate-400 mt-1 uppercase tracking-wider">
                  Loans
                </span>
              </div>
            </div>

            {/* Legend breakdown list matching the screenshot */}
            <div className="w-full sm:w-auto flex-1 space-y-2.5">
              {loanStatusLegend.map((item, i) => (
                <div key={i} className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 text-slate-600 font-medium">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: item.color }}
                    />
                    <span>{item.label}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-800">{item.count}</span>
                    <span className="text-slate-400 font-semibold w-8 text-right">{item.pct}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ── Bottom Section: Recent Loans & Top Selling Products ───── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Recent Loans (65% width, replacing Recent Orders properly) */}
        <div className="lg:col-span-8 bg-white p-5 sm:p-6 rounded-2xl border border-slate-100 shadow-sm flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base sm:text-lg font-bold text-slate-800">Recent Loans</h3>
            <button
              onClick={() => navigate('/admin/loans/allloans')}
              className="text-xs font-bold text-[#0571ba] hover:underline flex items-center gap-1"
            >
              View All <FiArrowRight className="text-xs" />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-separate border-spacing-0 text-left text-xs">
              <thead>
                <tr className="text-[11px] text-white font-bold uppercase tracking-wider">
                  <th className="rounded-tl-xl bg-[#0a416e] px-4 py-4">S No</th>
                  <th className="bg-[#0a416e] px-4 py-4">Loan ID</th>
                  <th className="bg-[#0a416e] px-4 py-4">Customer</th>
                  <th className="bg-[#0a416e] px-4 py-4">Products</th>
                  <th className="bg-[#0a416e] px-4 py-4">Amount</th>
                  <th className="bg-[#0a416e] px-4 py-4">Status</th>
                  <th className="bg-[#0a416e] px-4 py-4">Date</th>
                  <th className="rounded-tr-xl bg-[#0a416e] text-center px-4 py-4">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {recentLoans.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="text-center text-sm font-medium text-slate-400 px-4 py-4">
                      No recent loans found.
                    </td>
                  </tr>
                ) : recentLoans.map((loan, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/70 transition-colors group">
                    <td className="font-bold text-slate-700 px-4 py-4">{idx + 1}</td>
                    <td className="font-bold text-slate-700 px-4 py-4">{loan.id}</td>
                    <td className="font-semibold text-slate-800 px-4 py-4">{loan.customer}</td>
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-2">
                        <img
                          src={getDashboardImageUrl(loan.img)}
                          alt={loan.jewellery}
                          className="w-8 h-8 rounded-lg object-contain bg-amber-50/60 p-0.5 border border-slate-100 shrink-0"
                          onError={(e) => {
                            e.currentTarget.onerror = null;
                            e.currentTarget.src = "/images/categories/necklacecat.png";
                          }}
                        />
                        <span className="text-slate-600 font-medium truncate max-w-[120px] sm:max-w-none">
                          {loan.jewellery}
                        </span>
                      </div>
                    </td>
                    <td className="font-extrabold text-slate-800 px-4 py-4">{formatCurrency(loan.amount)}</td>
                    <td className="px-4 py-4">
                      <span className={`px-2.5 py-1 rounded-md text-[10px] ${getStatusBadge(loan.status)}`}>
                        {loan.status}
                      </span>
                    </td>
                    <td className="text-slate-400 font-medium whitespace-nowrap px-4 py-4">{loan.date}</td>
                    <td className="text-center px-4 py-4">
                      <button
                        onClick={() => navigate(loan.rawId ? `/admin/loans/details/${loan.rawId}` : '/admin/loans/allloans')}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-all mx-auto"
                        title="View details"
                      >
                        <FiMoreHorizontal size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right: Top Selling Products (35% width, Matching Screenshot) */}
        <div className="lg:col-span-4 bg-white p-5 sm:p-6 rounded-2xl border border-slate-100 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base sm:text-lg font-bold text-slate-800">Latest Products</h3>
            <button
              onClick={() => navigate('/admin/products/all')}
              className="text-xs font-bold text-[#0571ba] hover:underline flex items-center gap-1"
            >
              View All <FiArrowRight className="text-xs" />
            </button>
          </div>

          <div className="space-y-3.5 my-auto">
            {topProducts.length === 0 ? (
              <p className="py-8 text-center text-sm font-medium text-slate-400">
                No products found.
              </p>
            ) : topProducts.map((prod) => (
              <div key={prod.id} className="flex items-center justify-between gap-3 group">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={getDashboardImageUrl(prod.img)}
                    alt={prod.name}
                    className="w-10 h-10 rounded-xl object-contain bg-amber-50/50 p-1 border border-slate-100 shrink-0"
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = "/images/categories/necklacecat.png";
                    }}
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-800 truncate leading-tight group-hover:text-[#0571ba] transition-colors">
                      {prod.name}
                    </p>
                    <p className="text-[10px] text-slate-400 font-medium mt-0.5">
                      {prod.cat}
                    </p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <span className="text-xs sm:text-sm font-extrabold text-slate-800">
                    {formatCurrency(prod.price)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

    </div>
  );
};

export default Dashboard;
