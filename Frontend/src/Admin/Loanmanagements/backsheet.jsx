import { useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { getReceiptSettings } from "../Pages/receiptSettings";
import { getLoanTerms } from "../Pages/loanTerms";

const COPY_LABELS = ["TERM & COPY 1", "TERM & COPY 2", "TERM & COPY 3", "TERM & COPY 4"];

function BackSheetCopy({ label, logoUrl, conditions, printedAt }) {
  return (
    <article className="back-sheet-copy">
      {logoUrl && <img className="back-sheet-watermark" src={logoUrl} alt="" aria-hidden="true" />}
      <div className="back-sheet-content">
        <p className="back-sheet-label">{label}</p>
        <header className="back-sheet-heading">
          <p>Loan terms &amp; conditions</p>
          <h1>கடன் விதிமுறைகள் மற்றும் நிபந்தனைகள்</h1>
          {printedAt && (
            <time className="back-sheet-print-time" dateTime={printedAt.toISOString()}>
              Printed: {printedAt.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
            </time>
          )}
        </header>
        {conditions.length ? (
          <ol className="back-sheet-terms">
            {conditions.map((condition, index) => (
              <li key={`${index}-${condition.english}-${condition.tamil}`}>
                {condition.english && <span>{condition.english}</span>}
                {condition.tamil && <span className="back-sheet-tamil">{condition.tamil}</span>}
              </li>
            ))}
          </ol>
        ) : null}
        <section className="back-sheet-note">
          <h2>குறிப்பு</h2>
          <p>மூன்று மாதங்களுக்கு ஒருமுறை வட்டி கட்ட வேண்டும்.</p>
          <p>ரூபாய் பேங்க் மூலம் (G-Pay &amp; PhonePay) பணப்பரிவர்த்தனை செய்ய இயலாது.</p>
        </section>
        <section className="back-sheet-acknowledgement">
          <p>இதில் கண்ட அசல் வட்டி தொகையை செலுத்தி மேற் கொண்ட அடகு பொருளைப் மீண்டும் பெற்றுக் கொண்டேன்.</p>
          <div className="back-sheet-ack-signature">கையெழுத்து</div>
        </section>
        <footer className="back-sheet-signatures">
          <div>
            <span>Borrower signature / thumb impression</span>
            <span className="back-sheet-tamil">கடன் பெறுபவர் கையொப்பம் / கைரேகை</span>
          </div>
          <div>
            <span>Authorized representative</span>
            <span className="back-sheet-tamil">அங்கீகரிக்கப்பட்ட பிரதிநிதி</span>
          </div>
        </footer>
      </div>
    </article>
  );
}

export default function BackSheet() {
  const [settings, setSettings] = useState(null);
  const [conditions, setConditions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [printedAt, setPrintedAt] = useState(null);

  useEffect(() => {
    let active = true;
    Promise.all([getReceiptSettings(), getLoanTerms()])
      .then(([receiptSettings, loanTerms]) => {
        if (!active) return;
        setSettings(receiptSettings);
        setConditions(loanTerms.filter((condition) => (
          condition && (
            (typeof condition.english === "string" && condition.english.trim())
            || (typeof condition.tamil === "string" && condition.tamil.trim())
          )
        )).map((condition) => ({
          english: typeof condition.english === "string" ? condition.english.trim() : "",
          tamil: typeof condition.tamil === "string" ? condition.tamil.trim() : ""
        })));
      })
      .catch((error) => {
        console.error("Failed to load the loan backside:", error);
        if (active) {
          setLoadError(error.response?.data?.message || error.message || "Could not load the loan terms sheet.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, []);

  useEffect(() => {
    const updatePrintedAt = () => {
      flushSync(() => setPrintedAt(new Date()));
    };
    window.addEventListener("beforeprint", updatePrintedAt);
    return () => window.removeEventListener("beforeprint", updatePrintedAt);
  }, []);

  return (
    <main className="back-sheet-page">
      <style>{`
        .back-sheet-page {
          min-height: 100vh;
          padding: 18px;
          background: #e9eef4;
          color: #172b3b;
          font: 11px/1.35 Arial, sans-serif;
        }
        .back-sheet-toolbar {
          display: flex;
          flex-wrap: wrap;
          justify-content: center;
          gap: 10px;
          margin: 0 auto 16px;
        }
        .back-sheet-toolbar button {
          border: 0;
          border-radius: 8px;
          padding: 9px 16px;
          background: #075b93;
          color: #fff;
          font: inherit;
          font-weight: 700;
          cursor: pointer;
        }
        .back-sheet-toolbar .back-sheet-close { background: #475569; }
        .back-sheet-toolbar button:disabled { cursor: wait; opacity: .6; }
        .back-sheet-status {
          flex-basis: 100%;
          margin: 0;
          color: #536a7d;
          text-align: center;
        }
        .back-sheet-error {
          width: min(100%, 8in);
          margin: 0 auto 12px;
          color: #b42318;
          text-align: center;
        }
        .back-sheet-paper {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          grid-template-rows: repeat(2, minmax(0, 1fr));
          width: 100%;
          max-width: 8in;
          min-height: 11.49in;
          margin: 0 auto;
          background: #fff;
          box-shadow: 0 10px 32px #172b3b20;
        }
        .back-sheet-copy {
          position: relative;
          isolation: isolate;
          overflow: hidden;
          min-width: 0;
          min-height: 0;
          padding: .12in;
          border: 1px solid #9db4c8;
          break-inside: avoid;
          page-break-inside: avoid;
        }
        .back-sheet-copy:nth-child(2n) { border-left: 1px dashed #7f91a1; }
        .back-sheet-copy:nth-child(n+3) { border-top: 1px dashed #7f91a1; }
        .back-sheet-copy::before {
          position: absolute;
          z-index: 2;
          inset: 5px;
          border: 1px solid #d5e0ea;
          content: "";
          pointer-events: none;
        }
        .back-sheet-watermark {
          position: absolute;
          z-index: 0;
          top: 50%;
          left: 50%;
          width: 74%;
          max-height: 65%;
          object-fit: contain;
          transform: translate(-50%, -50%);
          opacity: .055;
          filter: grayscale(1);
          pointer-events: none;
        }
        .back-sheet-content {
          position: relative;
          z-index: 1;
          display: flex;
          flex-direction: column;
          height: 100%;
        }
        .back-sheet-label {
          margin: 0 0 5px;
          color: #64788a;
          font-size: 7px;
          font-weight: 700;
          letter-spacing: .08em;
          text-align: right;
        }
        .back-sheet-heading {
          display: block;
          flex-shrink: 0;
          margin: 2px 0 6px;
          padding-bottom: 7px;
          border-bottom: 1px solid #cbd9e8;
          color: #174b81;
          text-align: center;
          break-inside: avoid;
          page-break-inside: avoid;
        }
        .back-sheet-heading p { margin: 0; font-size: 15px; font-weight: 700; }
        .back-sheet-heading h1 {
          margin: 4px 0 0;
          font-family: "Nirmala UI", "Latha", "Noto Sans Tamil", "Arial Unicode MS", sans-serif;
          font-size: 14px;
          line-height: 1.4;
        }
        .back-sheet-print-time {
          display: block;
          margin-top: 3px;
          color: #536a7d;
          font-size: 8px;
          text-align: right;
        }
        .back-sheet-note {
          margin-bottom: 6px;
          padding: 6px 9px;
          border: 1px solid #e1a62e;
          border-radius: 6px;
          background: #fff8e7;
          color: #7a4b0d;
          font-family: "Nirmala UI", "Latha", "Noto Sans Tamil", "Arial Unicode MS", sans-serif;
          font-size: 9px;
          line-height: 1.3;
        }
        .back-sheet-note h2 {
          margin: 0 0 2px;
          color: #8a5708;
          font-size: 10px;
        }
        .back-sheet-note p { margin: 1px 0 0; }
        .back-sheet-acknowledgement {
          margin-top: auto;
          padding: 7px 9px 5px;
          border: 1px solid #cbd9e8;
          border-left: 3px solid #e1a62e;
          border-radius: 6px;
          background: #f8fbff;
          color: #174b81;
          font-family: "Nirmala UI", "Latha", "Noto Sans Tamil", "Arial Unicode MS", sans-serif;
          font-size: 9px;
          line-height: 1.35;
        }
        .back-sheet-acknowledgement p { margin: 0; }
        .back-sheet-ack-signature {
          width: 46%;
          min-height: 28px;
          margin: 6px 0 0 auto;
          padding-bottom: 5px;
          border-bottom: 1px solid #879bad;
          color: #174b81;
          font-weight: 700;
          text-align: center;
        }
        .back-sheet-terms {
          display: flex;
          flex: 1;
          flex-direction: column;
          justify-content: space-evenly;
          min-height: 0;
          margin: 0;
          padding: 8px 8px 8px 28px;
          border: 1px solid #d9e3eb;
          border-left: 3px solid #b38a3d;
          border-radius: 6px;
          background: #fcfdff;
          color: #394e61;
          list-style: none;
          counter-reset: loan-term;
        }
        .back-sheet-terms li {
          position: relative;
          margin: 0;
          padding-left: 3px;
          font-size: 9.5px;
          line-height: 1.2;
          text-align: left;
          overflow-wrap: anywhere;
          counter-increment: loan-term;
          break-inside: avoid;
        }
        .back-sheet-terms li::before {
          position: absolute;
          left: -18px;
          width: 14px;
          content: counter(loan-term) ".";
          text-align: right;
        }
        .back-sheet-terms li span { display: block; text-align: left; }
        .back-sheet-tamil {
          margin-top: 2px;
          font-family: "Nirmala UI", "Latha", "Noto Sans Tamil", "Arial Unicode MS", sans-serif;
          line-height: 1.2;
        }
        .back-sheet-signatures {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 10px;
          margin-top: 12px;
        }
        .back-sheet-signatures div {
          min-height: 42px;
          padding: 22px 2px 2px;
          border-bottom: 1px solid #879bad;
          color: #536a7d;
          font-size: 7px;
          text-align: center;
        }
        .back-sheet-signatures span { display: block; }
        @page { size: A4 portrait; margin: .1in; }
        @media print {
          .back-sheet-page { min-height: 0; padding: 0; background: #fff; print-color-adjust: exact; -webkit-print-color-adjust: exact; }
          .back-sheet-toolbar, .back-sheet-error { display: none !important; }
          .back-sheet-paper {
            width: 8in;
            max-width: 8in;
            height: 11.49in;
            min-height: 0;
            margin: 0 auto;
            box-shadow: none;
          }
          .back-sheet-copy { padding: .1in; }
          .back-sheet-heading { display: block !important; visibility: visible !important; flex-shrink: 0; margin: 2px 0 6px; padding-bottom: 5px; }
          .back-sheet-heading p { font-size: 10px; }
          .back-sheet-heading h1 { margin-top: 3px; font-size: 10px; }
          .back-sheet-print-time { font-size: 7px; }
          .back-sheet-note { margin-bottom: 5px; padding: 5px 7px; font-size: 8px; }
          .back-sheet-note h2 { font-size: 9px; }
          .back-sheet-acknowledgement { margin-top: auto; padding: 6px 7px 4px; font-size: 8px; }
          .back-sheet-ack-signature { min-height: 24px; margin-top: 5px; }
          .back-sheet-terms { padding: 7px 7px 7px 25px; }
          .back-sheet-terms li { font-size: 9.5px; line-height: 1.2; }
          .back-sheet-tamil { font-size: 9.5px; }
          .back-sheet-signatures { gap: 8px; margin-top: 10px; }
          .back-sheet-signatures div { min-height: 38px; padding-top: 20px; font-size: 7px; }
        }
        @media screen and (max-width: 600px) {
          .back-sheet-page { padding: 8px; }
          .back-sheet-paper { min-height: 0; grid-template-columns: 1fr; grid-template-rows: none; }
          .back-sheet-copy { min-height: 520px; }
          .back-sheet-copy:nth-child(n) { border: 1px solid #9db4c8; border-top: 1px dashed #7f91a1; }
        }
      `}</style>

      <div className="back-sheet-toolbar">
        <button type="button" onClick={() => window.print()} disabled={loading || Boolean(loadError)}>
          Print Loan Sheet
        </button>
        <button type="button" className="back-sheet-close" onClick={() => window.close()}>
          Close
        </button>
        <p className="back-sheet-status">
          {loading ? "Loading loan terms..." : "Four loan terms copies print on one A4 sheet."}
        </p>
      </div>

      {loadError && <p className="back-sheet-error" role="alert">{loadError}</p>}

      <section className="back-sheet-paper" aria-label="Four-copy loan terms sheet">
        {settings && COPY_LABELS.map((label) => (
          <BackSheetCopy
            key={label}
            label={label}
            logoUrl={settings.logoUrl}
            conditions={conditions}
            printedAt={printedAt}
          />
        ))}
      </section>
    </main>
  );
}
