import { useEffect, useState } from "react";
import { FiArrowLeft, FiPlus, FiSave, FiTrash2 } from "react-icons/fi";
import { Link } from "react-router-dom";
import { toast } from "react-hot-toast";
import { getLoanTerms, saveLoanTerms } from "./loanTerms";

const MAX_CONDITION_LENGTH = 1500;

const LoanTerms = () => {
  const [conditions, setConditions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    let active = true;
    getLoanTerms()
      .then((savedConditions) => {
        if (active) setConditions(savedConditions);
      })
      .catch((error) => {
        console.error("Failed to load loan terms:", error);
        if (active) {
          setLoadError(error.response?.data?.message || "Could not load loan terms.");
        }
        toast.error(error.response?.data?.message || "Could not load loan terms.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const updateCondition = (index, language, value) => {
    setConditions((current) => current.map((condition, conditionIndex) => (
      conditionIndex === index ? { ...condition, [language]: value } : condition
    )));
  };

  const addCondition = () => {
    setConditions((current) => [...current, { english: "", tamil: "" }]);
  };

  const removeCondition = (index) => {
    setConditions((current) => current.filter((_, conditionIndex) => conditionIndex !== index));
  };

  const saveConditions = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const savedConditions = await saveLoanTerms(conditions);
      setConditions(savedConditions);
      toast.success("Loan terms saved.");
    } catch (error) {
      console.error("Failed to save loan terms:", error);
      toast.error(error.response?.data?.message || "Could not save loan terms.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="mx-auto max-w-7xl space-y-6">
      <header className="rounded-2xl bg-gradient-to-r from-[#0A3556] via-[#003659] to-[#084a75] px-5 py-6 text-white shadow-lg sm:px-7">
        <Link to="/admin/settings" className="inline-flex items-center gap-2 text-sm font-semibold text-white/80 transition hover:text-white">
          <FiArrowLeft aria-hidden="true" /> All Settings
        </Link>
        <p className="mt-4 text-xs font-bold uppercase tracking-[0.18em] text-emerald-200">Loan document preferences</p>
        <h1 className="mt-1 text-2xl font-black sm:text-3xl">Loan Terms &amp; Conditions</h1>
        <p className="mt-2 max-w-2xl text-sm text-white/75">
          Edit the bilingual clauses for all four reverse-side panels here. To print a specific loan’s backside, open that loan document and choose Print Backside.
        </p>
      </header>

      <div className="grid items-start gap-6 xl:grid-cols-2">
        <section aria-label="Loan conditions" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">Conditions</h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">Enter the approved wording in English, Tamil, or both. Conditions are numbered automatically.</p>
            </div>
            <button
              type="button"
              onClick={addCondition}
              disabled={loading || saving || Boolean(loadError) || conditions.length >= 40}
              className="inline-flex items-center gap-2 rounded-lg bg-[#006b5d] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#00564b] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <FiPlus aria-hidden="true" /> Add condition
            </button>
          </div>

          {loadError && <p role="alert" className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-700">{loadError} Reload this page before editing so saved clauses are not overwritten.</p>}

          {loading ? (
            <p role="status" className="mt-5 rounded-xl bg-slate-50 p-5 text-sm text-slate-500">Loading loan terms...</p>
          ) : conditions.length === 0 ? (
            <p className="mt-5 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-5 text-sm text-slate-500">
            No additional conditions yet. Add a clause to include terms on the loan-sheet reverse.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {conditions.map((condition, index) => (
                <article key={index} className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="text-sm font-bold text-slate-700">Condition {index + 1}</h3>
                    <button
                      type="button"
                      onClick={() => removeCondition(index)}
                      disabled={saving}
                      aria-label={`Remove condition ${index + 1}`}
                      className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-bold text-rose-600 transition hover:bg-rose-50 disabled:opacity-50"
                    >
                      <FiTrash2 aria-hidden="true" /> Remove
                    </button>
                  </div>
                  {[
                    { language: "english", label: "English", placeholder: "Enter the approved English condition" },
                    { language: "tamil", label: "Tamil", placeholder: "Enter the approved Tamil condition" }
                  ].map(({ language, label, placeholder }) => (
                    <label key={language} className="block text-xs font-bold text-slate-600">
                      {label}
                      <textarea
                        value={condition[language]}
                        onChange={(event) => updateCondition(index, language, event.target.value)}
                        placeholder={placeholder}
                        maxLength={MAX_CONDITION_LENGTH}
                        rows={3}
                        disabled={saving}
                        className="mt-2 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm font-normal leading-relaxed text-slate-800 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                      />
                      <span className="mt-1 block text-right text-[11px] font-normal text-slate-400">
                        {condition[language].length}/{MAX_CONDITION_LENGTH}
                      </span>
                    </label>
                  ))}
                </article>
              ))}
            </div>
          )}

          <div className="mt-5 flex justify-end border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={saveConditions}
              disabled={loading || saving || Boolean(loadError)}
              className="inline-flex items-center gap-2 rounded-xl bg-[#006b5d] px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#00564b] disabled:cursor-wait disabled:opacity-50"
            >
              <FiSave aria-hidden="true" /> {saving ? "Saving..." : "Save Loan Terms"}
            </button>
          </div>
        </section>

        <aside className="space-y-3 xl:sticky xl:top-6">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">Four-Panel A4 Loan Sheet</h2>
            <p className="mt-1 text-xs text-slate-500">Print four receipts on the front, then use Print Backside for four matching terms panels. The sheet is divided into four cut-out receipts.</p>
          </div>
          <section aria-label="Loan terms preview" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
            <header className="border-b border-slate-200 pb-4 text-center">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#006b5d]">Backside Panel Preview</p>
              <h3 className="mt-2 text-lg font-black text-slate-900">Loan Terms &amp; Conditions</h3>
            </header>
            {conditions.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-400">Your conditions will appear here.</p>
            ) : (
              <ol className="list-decimal space-y-4 pl-6 pt-4 text-sm leading-relaxed text-slate-700">
                {conditions.map((condition, index) => {
                  const english = condition.english.trim();
                  const tamil = condition.tamil.trim();
                  if (!english && !tamil) return null;
                  return (
                    <li key={index} className="whitespace-pre-line">
                      {english && <span className="block">{english}</span>}
                      {tamil && <span className="mt-1 block font-medium text-slate-600">{tamil}</span>}
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
        </aside>
      </div>
    </main>
  );
};

export default LoanTerms;
