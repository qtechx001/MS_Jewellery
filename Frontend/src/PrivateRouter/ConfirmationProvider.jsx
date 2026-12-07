import { useCallback, useEffect, useRef, useState } from "react";
import { CircleHelp } from "lucide-react";
import { ConfirmationContext } from "./ConfirmationContext";

export function ConfirmationProvider({ children }) {
  const [confirmation, setConfirmation] = useState(null);
  const resolveConfirmation = useRef(null);
  const cancelButtonRef = useRef(null);

  const confirm = useCallback((options) => new Promise((resolve) => {
    resolveConfirmation.current?.(false);
    resolveConfirmation.current = resolve;
    setConfirmation({
      title: options.title,
      message: options.message,
      confirmLabel: options.confirmLabel || "Confirm",
      cancelLabel: options.cancelLabel || "Cancel"
    });
  }), []);

  const finishConfirmation = useCallback((confirmed) => {
    resolveConfirmation.current?.(confirmed);
    resolveConfirmation.current = null;
    setConfirmation(null);
  }, []);

  useEffect(() => {
    if (!confirmation) return undefined;

    const previousOverflow = document.body.style.overflow;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") finishConfirmation(false);
    };

    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [confirmation, finishConfirmation]);

  useEffect(() => {
    if (confirmation) cancelButtonRef.current?.focus();
  }, [confirmation]);

  return (
    <ConfirmationContext.Provider value={confirm}>
      {children}
      {confirmation && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center bg-brand-blue-dark/65 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) finishConfirmation(false);
          }}
        >
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirmation-dialog-title"
            aria-describedby="confirmation-dialog-message"
            className="w-full max-w-md overflow-hidden rounded-2xl border border-brand-orange/35 bg-white shadow-2xl"
          >
            <div className="flex items-start gap-4 p-5 sm:p-6">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-brand-orange/15 text-brand-orange-dark">
                <CircleHelp size={23} aria-hidden="true" />
              </span>
              <div className="min-w-0 pt-0.5">
                <h2 id="confirmation-dialog-title" className="font-serif text-xl font-bold text-brand-blue-dark">
                  {confirmation.title}
                </h2>
                <p id="confirmation-dialog-message" className="mt-2 text-sm leading-6 text-brand-blue-dark/75">
                  {confirmation.message}
                </p>
              </div>
            </div>

            <div className="flex flex-col-reverse justify-end gap-2 border-t border-brand-blue-dark/10 bg-brand-blue-dark/[0.03] p-4 sm:flex-row sm:p-5">
              <button
                ref={cancelButtonRef}
                type="button"
                onClick={() => finishConfirmation(false)}
                className="rounded-full border border-brand-blue-dark/20 bg-white px-5 py-2.5 text-sm font-semibold text-brand-blue-dark transition hover:bg-brand-blue-dark/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange"
              >
                {confirmation.cancelLabel}
              </button>
              <button
                type="button"
                onClick={() => finishConfirmation(true)}
                className="rounded-full border border-brand-orange/70 bg-brand-blue-dark px-5 py-2.5 text-sm font-bold text-brand-orange-light transition hover:border-brand-orange-light hover:bg-brand-orange-light hover:text-brand-blue-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange"
              >
                {confirmation.confirmLabel}
              </button>
            </div>
          </section>
        </div>
      )}
    </ConfirmationContext.Provider>
  );
}
