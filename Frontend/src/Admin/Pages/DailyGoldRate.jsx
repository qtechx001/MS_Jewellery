import CustomSelect from "../../Components/CustomSelect.jsx";
import { useCallback, useEffect, useState } from "react";
import {
  FiActivity,
  FiCalendar,
  FiCheckCircle,
  FiClock,
  FiEdit2,
  FiLayers,
  FiPlus,
  FiSave,
  FiX
} from "react-icons/fi";
import { toast } from "react-hot-toast";
import api from "../../api";
import {
  formatRateDate,
  getUpcomingActiveRateSet
} from "../../PrivateRouter/goldRateUtils";
import useGoldRates from "../../PrivateRouter/useGoldRates";
import { formatCurrency as currency } from "../../utils/currency";

const inputClassName = "mt-2 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm font-semibold text-slate-800 shadow-sm outline-none transition placeholder:font-normal placeholder:text-slate-400 focus:border-emerald-600 focus:ring-4 focus:ring-emerald-100";
const RATE_CHANGE_REASON = "Rate set activated";

const rateKey = (metal, purity) => `${String(metal).trim().toLowerCase()}\u0000${String(purity).trim().toLowerCase()}`;

function rateSpecsFromMetals(metals) {
  const specs = [];
  const seen = new Set();
  for (const metal of metals) {
    if (metal.status !== "Active") continue;
    const name = String(metal.name || "").trim();
    const purities = String(metal.purity || "").split(",").map((purity) => purity.trim()).filter(Boolean);
    for (const purity of purities) {
      const key = rateKey(name, purity);
      if (!name || seen.has(key)) continue;
      seen.add(key);
      specs.push({
        key,
        metal_type: name,
        purity,
        rate_unit: name.toLowerCase() === "diamond" ? "carat" : "gram"
      });
    }
  }
  return specs;
}

function groupRates(rates = []) {
  const groups = new Map();
  for (const rate of rates) {
    if (!groups.has(rate.metal_type)) groups.set(rate.metal_type, []);
    groups.get(rate.metal_type).push(rate);
  }
  return [...groups.entries()];
}

function metalTheme(metalType) {
  const metal = String(metalType).trim().toLowerCase();
  if (metal.includes("diamond")) {
    return {
      panel: "border-fuchsia-200 bg-gradient-to-br from-fuchsia-50/80 to-white",
      icon: "bg-fuchsia-500 text-white",
      badge: "bg-fuchsia-100 text-fuchsia-800",
      rate: "border-fuchsia-200",
      dot: "bg-fuchsia-500",
      symbol: "D"
    };
  }
  if (metal.includes("silver")) {
    return {
      panel: "border-sky-200 bg-gradient-to-br from-sky-50/80 to-white",
      icon: "bg-sky-500 text-white",
      badge: "bg-sky-100 text-sky-800",
      rate: "border-sky-200",
      dot: "bg-sky-500",
      symbol: "Ag"
    };
  }
  if (metal.includes("gold")) {
    return {
      panel: "border-amber-200 bg-gradient-to-br from-amber-50/80 to-white",
      icon: "bg-amber-500 text-white",
      badge: "bg-amber-100 text-amber-900",
      rate: "border-amber-200",
      dot: "bg-amber-500",
      symbol: "Au"
    };
  }
  if (metal.includes("platinum")) {
    return {
      panel: "border-indigo-200 bg-gradient-to-br from-indigo-50/80 to-white",
      icon: "bg-indigo-500 text-white",
      badge: "bg-indigo-100 text-indigo-800",
      rate: "border-indigo-200",
      dot: "bg-indigo-500",
      symbol: "Pt"
    };
  }
  return {
    panel: "border-emerald-200 bg-gradient-to-br from-emerald-50/80 to-white",
    icon: "bg-emerald-600 text-white",
    badge: "bg-emerald-100 text-emerald-800",
    rate: "border-emerald-200",
    dot: "bg-emerald-500",
    symbol: String(metalType).slice(0, 2).toUpperCase()
  };
}

function formatRateLabel(metalType, purity) {
  const goldPurityLabels = { 999: "24K", 916: "22K", 833: "20K", 750: "18K", 585: "14K" };
  const purityLabel = metalType.trim().toLowerCase() === "gold" && goldPurityLabels[purity]
    ? `${goldPurityLabels[purity]} (${purity})`
    : purity;
  return `${metalType} · ${purityLabel}`;
}

const localDate = (date) => {
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 10);
};

const localDateTime = (date) => {
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
};

function blankForm(rateSpecs = []) {
  const now = new Date();
  return {
    id: null,
    expected_updated_at: null,
    expected_version: null,
    status: "Draft",
    updated_by: null,
    updated_by_name: "",
    updated_at: null,
    rate_date: localDate(now),
    effective_from: localDateTime(now),
    making_charge_type: "Percentage",
    making_charge_value: "0",
    wastage_percentage: "0",
    rate_specs: rateSpecs,
    rates: Object.fromEntries(rateSpecs.map(({ key }) => [key, ""]))
  };
}

function formFromBatch(batch, catalogSpecs = []) {
  const specs = [...catalogSpecs];
  const knownSpecs = new Set(specs.map(({ key }) => key));
  for (const rate of batch.rates) {
    const key = rateKey(rate.metal_type, rate.purity);
    if (knownSpecs.has(key)) continue;
    knownSpecs.add(key);
    specs.push({
      key,
      metal_type: rate.metal_type,
      purity: rate.purity,
      rate_unit: rate.rate_unit || "gram"
    });
  }
  return {
    ...blankForm(specs),
    id: batch.id,
    expected_updated_at: batch.updated_at,
    expected_version: batch.version,
    status: batch.status,
    updated_by: batch.updated_by,
    updated_by_name: batch.updated_by_name || "",
    updated_at: batch.updated_at,
    rate_date: String(batch.rate_date).slice(0, 10),
    effective_from: localDateTime(new Date(batch.effective_from)),
    making_charge_type: batch.making_charge_type,
    making_charge_value: String(batch.making_charge_value),
    wastage_percentage: String(batch.wastage_percentage),
    rates: Object.fromEntries(specs.map(({ key, metal_type, purity }) => {
      const rate = batch.rates.find((item) => rateKey(item.metal_type, item.purity) === rateKey(metal_type, purity));
      return [key, rate ? String(rate.rate_per_unit ?? rate.rate_per_gram) : ""];
    }))
  };
}

export default function DailyGoldRate() {
  const { current, loading: currentLoading, error: currentError, refresh } = useGoldRates();
  const [form, setForm] = useState(blankForm);
  const [rateSpecs, setRateSpecs] = useState([]);
  const [metalsLoading, setMetalsLoading] = useState(true);
  const [batches, setBatches] = useState([]);
  const [saving, setSaving] = useState(false);
  const [formOpen, setFormOpen] = useState(false);

  useEffect(() => {
    let active = true;
    api.get("/metals")
      .then((response) => {
        if (!Array.isArray(response.data)) throw new Error("The Metals API returned an invalid catalog.");
        const specs = rateSpecsFromMetals(response.data);
        if (active) {
          setRateSpecs(specs);
          if (!specs.length) toast.error("Add active metals with purities before setting daily rates.");
        }
      })
      .catch((error) => {
        console.error("Failed to load metals for daily rates:", error);
        if (active) toast.error(error.response?.data?.message || error.message || "Could not load metals for daily rates.");
      })
      .finally(() => {
        if (active) setMetalsLoading(false);
      });
    return () => { active = false; };
  }, []);

  const loadRateBatches = useCallback(async () => {
    try {
      const response = await api.get("/gold-rates/history");
      const rateBatches = Array.isArray(response.data.batches) ? response.data.batches : [];
      setBatches(rateBatches);
      setForm((existingForm) => {
        const draft = rateBatches.find((batch) => batch.status === "Draft");
        return existingForm.id || !draft ? existingForm : formFromBatch(draft, rateSpecs);
      });
    } catch (error) {
      console.error("Failed to load gold rate sets:", error);
      toast.error(error.response?.data?.message || "Could not load rate sets.");
    }
  }, [rateSpecs]);

  useEffect(() => {
    if (metalsLoading) return undefined;
    let active = true;
    api.get("/gold-rates/history")
      .then((response) => {
        const rateBatches = Array.isArray(response.data.batches) ? response.data.batches : [];
        if (!active) return;
        setBatches(rateBatches);
        setForm((existingForm) => {
          const draft = rateBatches.find((batch) => batch.status === "Draft");
          return existingForm.id || !draft ? existingForm : formFromBatch(draft, rateSpecs);
        });
      })
      .catch((error) => {
        console.error("Failed to load gold rate sets:", error);
        if (active) toast.error(error.response?.data?.message || "Could not load rate sets.");
      })
    return () => { active = false; };
  }, [metalsLoading, rateSpecs]);

  useEffect(() => {
    if (!formOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !saving) setFormOpen(false);
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [formOpen, saving]);

  const setField = (name, value) => setForm((previous) => ({ ...previous, [name]: value }));
  const setRate = (key, value) => setForm((previous) => ({
    ...previous,
    rates: { ...previous.rates, [key]: value }
  }));

  const requestBody = () => ({
    ...form,
    reason: RATE_CHANGE_REASON,
    making_charge_value: Number(form.making_charge_value),
    wastage_percentage: Number(form.wastage_percentage),
    rates: form.rate_specs
      .filter(({ key }) => String(form.rates[key] ?? "").trim() !== "")
      .map(({ metal_type, purity, rate_unit, key }) => ({
      metal_type,
      purity,
      rate_unit,
      rate_per_unit: Number(form.rates[key])
      }))
  });

  const persistDraft = async () => {
    const payload = requestBody();
    const response = form.id
      ? await api.put(`/gold-rates/${form.id}`, { ...payload, expected_version: form.expected_version })
      : await api.post("/gold-rates", payload);
    setForm(formFromBatch(response.data, rateSpecs));
    await loadRateBatches();
    return response.data;
  };

  const handleSave = async (event) => {
    event.preventDefault();
    const enteredRates = form.rate_specs.filter(({ key }) => String(form.rates[key] ?? "").trim() !== "");
    if (!enteredRates.length) {
      toast.error("Enter at least one metal purity rate.");
      return;
    }
    const invalidRate = enteredRates.find(({ key }) => !Number.isFinite(Number(form.rates[key])) || Number(form.rates[key]) <= 0);
    if (invalidRate) {
      toast.error(`Enter a valid positive rate for ${invalidRate.metal_type} ${invalidRate.purity}.`);
      return;
    }
    if (!window.confirm("Save and activate these rates? Applicable product prices will be recalculated. Previously issued invoices will retain their saved prices.")) return;
    setSaving(true);
    try {
      let activated;
      if (form.id) {
        const batch = await persistDraft();
        const response = await api.post(`/gold-rates/${batch.id}/activate`, { reason: RATE_CHANGE_REASON });
        activated = response.data;
      } else {
        const response = await api.post("/gold-rates/save-and-activate", requestBody());
        activated = response.data;
      }
      setForm(blankForm(rateSpecs));
      const updatedCount = activated.price_recalculation?.updated;
      toast.success(Number.isInteger(updatedCount)
        ? `Rates activated. ${updatedCount} product prices recalculated; invoice history preserved.`
        : "Rates activated for their effective time; invoice history is preserved.");
      const [refreshResult] = await Promise.allSettled([refresh(), loadRateBatches()]);
      setFormOpen(false);
      if (refreshResult.status === "rejected") {
        toast.error("Rates were activated, but the active rate display could not be refreshed. Retry the rate refresh.");
      }
    } catch (error) {
      console.error("Failed to save and activate gold rates:", error);
      toast.error(error.response?.data?.message || "Could not save and activate these rates.");
    } finally {
      setSaving(false);
    }
  };

  const handleEditRateBatch = (batch) => {
    const batchForm = formFromBatch(batch, rateSpecs);
    if (batch.status !== "Draft") {
      batchForm.rate_specs = rateSpecs;
      batchForm.rates = Object.fromEntries(rateSpecs.map((spec) => {
        const rate = batch.rates.find((item) => rateKey(item.metal_type, item.purity) === spec.key);
        return [spec.key, rate ? String(rate.rate_per_unit ?? rate.rate_per_gram) : ""];
      }));
    }
    setForm({
      ...batchForm,
      id: batch.status === "Draft" ? batchForm.id : null,
      expected_updated_at: batch.status === "Draft" ? batchForm.expected_updated_at : null,
      expected_version: batch.status === "Draft" ? batchForm.expected_version : null,
      status: "Draft"
    });
    setFormOpen(true);
  };

  const upcomingRateBatch = current ? null : getUpcomingActiveRateSet(batches);
  const displayRateSet = current || upcomingRateBatch;
  const activeRateBatch = current
    ? batches.find((batch) => batch.batch_id === current.batch_id || batch.id === current.id)
    : upcomingRateBatch;
  const rateSetStatus = currentLoading
    ? "Loading"
    : current
      ? "Active"
      : upcomingRateBatch
        ? "Scheduled"
        : "Not configured";
  const displayRates = Array.isArray(displayRateSet?.rates) ? displayRateSet.rates : [];
  const rateGroups = groupRates(displayRates);
  const currentMetals = rateGroups.map(([metal]) => metal);
  const draftCount = batches.filter((batch) => batch.status === "Draft").length;

  return (
    <main className="min-h-full space-y-6 bg-[var(--surface-canvas)] p-3 sm:p-6 lg:p-8">
      <header className="relative isolate overflow-hidden rounded-[28px] bg-gradient-to-r from-[#0A3556] via-[#003659] to-[#084a75] px-5 py-7 text-white shadow-xl sm:px-8 sm:py-9">
        <div className="pointer-events-none absolute -right-12 -top-24 -z-10 h-72 w-72 rounded-full border-[28px] border-white/10 sm:h-96 sm:w-96" />
        <div className="pointer-events-none absolute -right-4 -top-16 -z-10 h-56 w-56 rounded-full border border-white/10 sm:h-80 sm:w-80" />
        <div className="relative flex flex-wrap items-start justify-between gap-6">
          <div className="flex min-w-0 items-start gap-4">
            <span className="hidden h-[76px] w-[76px] shrink-0 items-center justify-center rounded-2xl border border-white/20 bg-white/10 text-amber-200 shadow-inner sm:flex">
              <FiActivity size={34} />
            </span>
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-emerald-100 sm:text-xs">Pricing workspace · market control</p>
              <h1 className="mt-2 text-2xl font-black tracking-tight sm:text-4xl">Daily Precious Rates</h1>
              <p className="mt-3 max-w-3xl text-sm leading-6 text-white/80 sm:text-base">
                Review active rates and update prices for the purities configured in Metal Management.
              </p>
              <div className="mt-6 flex flex-wrap gap-2.5">
                {activeRateBatch && (
                  <button type="button" onClick={() => handleEditRateBatch(activeRateBatch)} className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-3 text-sm font-bold text-white transition hover:bg-white/20">
                    <FiEdit2 /> Edit Rates
                  </button>
                )}
                <button type="button" disabled={metalsLoading || !rateSpecs.length} onClick={() => { setForm(blankForm(rateSpecs)); setFormOpen(true); }} className="inline-flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-400 px-4 py-3 text-sm font-extrabold text-emerald-950 shadow-sm transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-50">
                  <FiPlus /> New Rate Set
                </button>
              </div>
            </div>
          </div>
        </div>
      </header>

      <section aria-label="Rate set overview" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: "Rate set status",
            value: rateSetStatus,
            detail: current
              ? "Currently applied to new calculations"
              : upcomingRateBatch
                ? `Effective ${new Date(upcomingRateBatch.effective_from).toLocaleString()}`
                : "Create a rate set to get started",
            icon: <FiCheckCircle size={23} />,
            accent: "border-t-4 border-t-emerald-500",
            iconStyle: "bg-emerald-500 text-white"
          },
          {
            label: "Rate date",
            value: displayRateSet ? formatRateDate(displayRateSet.rate_date) : "—",
            detail: displayRateSet ? `Effective ${new Date(displayRateSet.effective_from).toLocaleString()}` : "No active rate date",
            icon: <FiCalendar size={23} />,
            accent: "border-t-4 border-t-sky-500",
            iconStyle: "bg-sky-500 text-white"
          },
          {
            label: "Metal categories",
            value: String(currentMetals.length),
            detail: currentMetals.length ? currentMetals.join(" · ") : "No active metal rates",
            icon: <FiLayers size={23} />,
            accent: "border-t-4 border-t-violet-500",
            iconStyle: "bg-violet-500 text-white"
          },
          {
            label: "Draft rate sets",
            value: String(draftCount),
            detail: `${draftCount} ${draftCount === 1 ? "draft" : "drafts"} awaiting activation`,
            icon: <FiClock size={23} />,
            accent: "border-t-4 border-t-orange-500",
            iconStyle: "bg-gradient-to-br from-orange-400 to-rose-500 text-white"
          }
        ].map((item) => (
          <article key={item.label} className={`min-w-0 rounded-2xl border border-slate-100 ${item.accent} bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md`}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-500">{item.label}</p>
                <p className="mt-2 truncate text-xl font-black text-slate-900 sm:text-2xl">{item.value}</p>
              </div>
              <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl shadow-sm ${item.iconStyle}`}>{item.icon}</span>
            </div>
            <div className="mt-4 border-t border-slate-100 pt-3">
              <p className="truncate text-xs text-slate-500" title={item.detail}>{item.detail}</p>
            </div>
          </article>
        ))}
      </section>

      <section className="overflow-hidden rounded-[26px] border border-emerald-100 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-emerald-100 bg-gradient-to-r from-emerald-50 via-white to-amber-50 px-5 py-5 sm:px-7">
          <div className="flex min-w-0 items-center gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-600 text-white shadow-md"><FiLayers size={23} /></span>
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-[0.19em] text-emerald-700">Live pricing</p>
              <h2 className="mt-1 text-lg font-black text-slate-900 sm:text-xl">
                {current ? "Currently applied rate set" : upcomingRateBatch ? "Next scheduled rate set" : "Currently applied rate set"}
              </h2>
            </div>
          </div>
          <span className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-bold ${current ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-amber-200 bg-amber-50 text-amber-800"}`}>
            <span className={`h-2 w-2 rounded-full ${current ? "bg-emerald-500" : "bg-amber-500"}`} />
            {rateSetStatus}
          </span>
        </div>

        <div className="space-y-6 p-5 sm:p-7">
          {displayRateSet && <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-emerald-50 to-amber-50 px-5 py-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500">Rate date</p>
              <p className="mt-1 text-xl font-black text-slate-900">{formatRateDate(displayRateSet.rate_date)}</p>
            </div>
            <p className="rounded-xl border border-white bg-white px-4 py-3 text-sm font-semibold text-slate-600 shadow-sm">
              <FiClock className="mr-2 inline text-emerald-600" />
              Effective {new Date(displayRateSet.effective_from).toLocaleString()}
            </p>
          </div>}

          {currentError && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">Rate refresh failed: {currentError}</p>}
          {!current && upcomingRateBatch && !currentLoading && <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-900">
            These rates are scheduled for a future time and are shown as a preview. Current calculations will continue using only rates that are effective now.
          </p>}
          {currentLoading ? (
            <p role="status" className="rounded-2xl bg-emerald-50 px-5 py-8 text-center text-sm font-semibold text-emerald-800">Loading current precious rates...</p>
          ) : !displayRateSet ? (
            <div className="rounded-2xl border border-dashed border-emerald-200 bg-gradient-to-br from-emerald-50/70 to-amber-50/60 px-5 py-10 text-center">
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-emerald-700 shadow-sm"><FiActivity size={25} /></span>
              <h3 className="mt-4 text-lg font-extrabold text-slate-900">No active rate set</h3>
              <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-600">Create a rate set to add today&apos;s prices for your active metals and purities. Your new rates will be used for future calculations.</p>
              <button type="button" disabled={metalsLoading || !rateSpecs.length} onClick={() => { setForm(blankForm(rateSpecs)); setFormOpen(true); }} className="mt-5 inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-3 text-sm font-extrabold text-emerald-950 shadow-sm transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-50"><FiPlus /> Create Rate Set</button>
            </div>
          ) : !rateGroups.length ? (
            <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">This rate set does not contain any metal rates.</p>
          ) : (
            <div className="space-y-5">
              {rateGroups.map(([metal, metalRates]) => {
                const theme = metalTheme(metal);
                return (
                  <section key={metal} className={`rounded-2xl border p-4 sm:p-5 ${theme.panel}`}>
                    <div className="mb-4 flex flex-wrap items-center gap-3">
                      <span className={`flex h-11 min-w-11 items-center justify-center rounded-2xl px-2 text-sm font-black shadow-sm ${theme.icon}`}>{theme.symbol}</span>
                      <h3 className="text-base font-extrabold text-slate-900">{metal}</h3>
                      <span className={`rounded-full px-3 py-1 text-[11px] font-bold ${theme.badge}`}>{metalRates.length} {metalRates.length === 1 ? "rate" : "rates"}</span>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                      {metalRates.map((rate) => (
                        <article key={rateKey(rate.metal_type, rate.purity)} className={`rounded-2xl border bg-white/90 p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${theme.rate}`}>
                          <div className="flex items-center justify-between gap-3">
                            <p className="text-sm font-medium text-slate-600">{formatRateLabel(rate.metal_type, rate.purity)}</p>
                            <span className={`h-2.5 w-2.5 rounded-full ${theme.dot}`} />
                          </div>
                          <p className="mt-3 text-xl font-black tracking-tight text-slate-900">
                            {currency(rate.rate_per_unit ?? rate.rate_per_gram)}
                            <span className="ml-1.5 text-sm font-semibold text-slate-500">/ {rate.rate_unit === "carat" ? "ct" : "g"}</span>
                          </p>
                        </article>
                      ))}
                    </div>
                  </section>
                );
              })}
            </div>
          )}

          {displayRateSet && <section className="border-t border-slate-100 pt-5">
            <h3 className="mb-4 flex items-center gap-2 text-base font-extrabold text-slate-900"><FiActivity className="text-emerald-600" /> Making &amp; wastage charges</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <article className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-white p-5">
                <p className="text-sm font-medium text-slate-500">Default making charge</p>
                <p className="mt-2 text-2xl font-black text-slate-900">
                  {displayRateSet.making_charge_type === "Percentage"
                    ? `${Number(displayRateSet.making_charge_value).toLocaleString("en-IN")}%`
                    : currency(displayRateSet.making_charge_value)}
                </p>
              </article>
              <article className="rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 to-white p-5">
                <p className="text-sm font-medium text-slate-500">Wastage</p>
                <p className="mt-2 text-2xl font-black text-slate-900">{Number(displayRateSet.wastage_percentage).toLocaleString("en-IN")}%</p>
              </article>
            </div>
          </section>}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <p className="flex items-start gap-2 text-xs leading-5 text-slate-500">
              <FiCheckCircle className={`mt-0.5 shrink-0 ${upcomingRateBatch ? "text-amber-600" : "text-emerald-600"}`} />
              {upcomingRateBatch
                ? "This scheduled rate set will apply when its effective time is reached. Existing invoice prices remain unchanged."
                : "Activation applies to new calculations. Previously saved invoices retain their recorded prices."}
            </p>
          </div>
        </div>
      </section>

      {formOpen && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-sm sm:p-6" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) setFormOpen(false); }}>
      <form onSubmit={handleSave} className="flex max-h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-white/70 bg-white shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/80 px-5 py-5 sm:px-7">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-emerald-700">{form.id ? "Draft rate set" : "New rate set"}</p>
            <h2 className="mt-1 text-xl font-extrabold text-slate-900">{form.id ? "Update Draft Rates" : "Create Rate Set"}</h2>
            <p className="mt-1 text-sm text-slate-500">Save and activate this rate set in one step.</p>
          </div>
          <div className="flex items-center gap-3">
            {form.id && <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-800">Draft #{form.id}</span>}
            <button type="button" disabled={saving} onClick={() => setFormOpen(false)} aria-label="Close rate set form" className="rounded-xl border border-slate-200 bg-white p-2.5 text-slate-500 transition hover:bg-slate-100 disabled:opacity-50"><FiX size={18} /></button>
          </div>
        </div>

        <div className="space-y-7 overflow-y-auto p-5 sm:p-7">
          <section>
            <div className="mb-4 flex items-center gap-3">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-50 text-sm font-black text-emerald-800">01</span>
              <div><h3 className="font-bold text-slate-900">Schedule & charges</h3><p className="text-xs text-slate-500">Choose when this rate takes effect and set default jewellery charges.</p></div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
              <label className="text-xs font-bold text-slate-600">Rate Date<input className={inputClassName} type="date" required value={form.rate_date} onChange={(event) => setField("rate_date", event.target.value)} /></label>
              <label className="text-xs font-bold text-slate-600">Effective From<input className={inputClassName} type="datetime-local" required value={form.effective_from} onChange={(event) => setField("effective_from", event.target.value)} /></label>
              <label className="text-xs font-bold text-slate-600">Making Charge Type<CustomSelect className={inputClassName} value={form.making_charge_type} onChange={(event) => setField("making_charge_type", event.target.value)}><option>Percentage</option><option>Fixed Amount</option></CustomSelect></label>
              <label className="text-xs font-bold text-slate-600">Default Making Charge ({form.making_charge_type === "Percentage" ? "%" : "₹"})<input className={inputClassName} type="number" min="0" step="0.01" value={form.making_charge_value} onChange={(event) => setField("making_charge_value", event.target.value)} placeholder="0.00" /></label>
              <label className="text-xs font-bold text-slate-600">Wastage Percentage<input className={inputClassName} type="number" min="0" max="100" step="0.01" value={form.wastage_percentage} onChange={(event) => setField("wastage_percentage", event.target.value)} placeholder="0.00" /></label>
            </div>
          </section>

          <section className="border-t border-slate-100 pt-6">
            <div className="mb-4 flex items-center gap-3">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-amber-50 text-sm font-black text-amber-700">02</span>
              <div><h3 className="font-bold text-slate-900">Metal & purity rates</h3><p className="text-xs text-slate-500">Enter one or more rates; leave unused purities blank.</p></div>
            </div>
            {metalsLoading ? <p className="text-sm text-slate-500">Loading active metals and purities...</p> : !form.rate_specs.length ? (
              <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">No active metals with configured purities are available. Add a metal and purity in Metals Management first.</p>
            ) : <div className="space-y-6">
              {groupRates(form.rate_specs).map(([metal, metalRates]) => (
                <div key={metal} className="border-t border-slate-100 pt-5 first:border-t-0 first:pt-0">
                  <h4 className="mb-3 text-sm font-bold text-slate-800">{metal}</h4>
                  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    {metalRates.map(({ key, purity, rate_unit }) => (
                      <label key={key} className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs font-bold text-slate-700 transition focus-within:border-emerald-500 focus-within:bg-emerald-50/60">
                        <span className="flex items-center justify-between gap-2"><span>{formatRateLabel(metal, purity)}</span><span className="rounded-md bg-white px-2 py-1 text-[10px] font-semibold text-slate-500">₹ / {rate_unit === "carat" ? "carat" : "gram"}</span></span>
                        <div className="relative mt-2">
                          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-400">₹</span>
                          <input className="block w-full rounded-lg border border-slate-200 bg-white py-3 pl-8 pr-3 text-sm font-bold text-slate-900 outline-none transition placeholder:font-normal placeholder:text-slate-400 focus:border-emerald-600 focus:ring-4 focus:ring-emerald-100" type="number" min="0.01" step="0.01" value={form.rates[key]} onChange={(event) => setRate(key, event.target.value)} placeholder="Optional" />
                        </div>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>}
          </section>

          <section className="border-t border-slate-100 pt-6">
            <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-950">
              Review pending work before activation. The system cannot identify open transactions automatically. Previously saved product and loan valuations are not recalculated.
            </p>
          </section>
        </div>

        <div className="flex shrink-0 flex-col gap-4 border-t border-slate-100 bg-slate-50/95 px-5 py-5 sm:px-7">
          <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-500">
            <span>Rate status: <strong className="text-slate-700">{form.id ? form.status : "Unsaved"}</strong></span>
            {form.id && <span>Last updated: <strong>{new Date(form.updated_at || form.expected_updated_at).toLocaleString()}</strong></span>}
            {form.id && <span>Updated by: <strong>{form.updated_by_name || `Admin ${form.updated_by}`}</strong></span>}
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" disabled={saving} onClick={() => setFormOpen(false)} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50">Cancel</button>
            <button type="submit" disabled={saving} className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 py-3 text-sm font-extrabold text-emerald-950 shadow-sm transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-50"><FiSave />{saving ? "Saving..." : "Save & Activate"}</button>
          </div>
        </div>
      </form>
      </div>}

    </main>
  );
}
