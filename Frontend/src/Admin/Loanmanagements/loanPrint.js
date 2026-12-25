import { toast } from "react-hot-toast";
import api from "../../api";
import {
  formatCurrency as money,
  formatCurrencyInTamilWords,
  formatCurrencyInWords
} from "../../utils/currency";
import { getReceiptSettings } from "../Pages/receiptSettings";
import { getLoanTerms } from "../Pages/loanTerms";

const escapeHtml = (value) => String(value ?? "—")
  .replaceAll("&", "&amp;")
  .replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;")
  .replaceAll('"', "&quot;")
  .replaceAll("'", "&#39;");

function dateText(value) {
  if (!value) return "—";
  const text = String(value);
  const date = /^\d{4}-\d{2}-\d{2}/.test(text)
    ? new Date(`${text.slice(0, 10)}T00:00:00`)
    : new Date(value);
  return Number.isNaN(date.valueOf()) ? escapeHtml(value) : date.toLocaleDateString("en-IN");
}

function translated(english, tamil) {
  return `<span class="english">${escapeHtml(english)}</span><span class="tamil">${escapeHtml(tamil)}</span>`;
}

function numberedTranslated(number, english, tamil) {
  return `<span class="numbered-label"><span class="row-number">${escapeHtml(number)}.</span><span class="numbered-label-text">${translated(english, tamil)}</span></span>`;
}

function receiptLogoUrl(value) {
  if (!value) return "";
  if (/^data:image\/(?:png|jpeg|webp);base64,/i.test(value)) return value;
  const parsedUrl = new URL(value, window.location.origin);
  if (!["http:", "https:"].includes(parsedUrl.protocol)) {
    throw new Error("Receipt logo URL must use HTTP or HTTPS.");
  }
  return parsedUrl.href;
}

function formatAmount(value) {
  return value == null || value === "" ? "—" : money(value);
}

function formatWeight(value, unit) {
  if (value == null || value === "") return "—";
  const weight = Number(value);
  return `${Number.isFinite(weight) ? weight.toFixed(2) : String(value)} ${unit}`;
}

function createDocument(loan, receiptSettings, loanTerms = [], initialPrintSide = "") {
  const logoUrl = receiptLogoUrl(receiptSettings.logoUrl);
  const customerAddress = [
    loan.customer_address,
    loan.customer_city,
    loan.customer_district,
    loan.customer_state,
    loan.customer_pincode
  ].filter(Boolean).join(", ");
  const itemNames = Array.isArray(loan.pledged_products)
    ? loan.pledged_products.filter((item) => typeof item === "string" && item.trim())
    : String(loan.jewellery_type || "").split(",").map((item) => item.trim()).filter(Boolean);
  const metalDescription = [loan.metal_type, loan.gold_purity].filter(Boolean).join(" · ");
  const items = itemNames.length
    ? itemNames.map((item) => `${item}${metalDescription ? ` (${metalDescription})` : ""}`).join("\n")
    : "—";
  const terms = Array.isArray(loanTerms)
    ? loanTerms.filter((condition) => condition && (
      typeof condition.english === "string" && condition.english.trim()
      || typeof condition.tamil === "string" && condition.tamil.trim()
    )).map(({ english, tamil }) => ({
      english: typeof english === "string" ? english.trim() : "",
      tamil: typeof tamil === "string" ? tamil.trim() : ""
    }))
    : [];
  const billNumber = loan.manual_bill_no || loan.loan_number || "—";
  const unit = loan.rate_unit === "carat" ? "ct" : "g";
  const isDraft = !loan.id;
  const interestFrequency = String(loan.interest_frequency || "monthly").replaceAll("_", " ");
  const interestRate = loan.interest_type === "fixed"
    ? `${formatAmount(loan.fixed_interest_amount)} / ${interestFrequency} (fixed)`
    : `${Number(loan.interest_rate || 0).toFixed(2)}% / ${interestFrequency}`;
  const firstMonthInterestCollected = Number(loan.first_month_interest_collected) === 1;
  const principalInWords = formatCurrencyInWords(loan.principal_amount);
  const principalInTamilWords = formatCurrencyInTamilWords(loan.principal_amount);
  const backSheetOnly = initialPrintSide === "back";
  const termsMarkup = terms.length
    ? `<ol>${terms.map(({ english, tamil }) => `<li>${english ? `<span class="english">${escapeHtml(english)}</span>` : ""}${tamil ? `<span class="tamil">${escapeHtml(tamil)}</span>` : ""}</li>`).join("")}</ol>`
    : `<p class="empty-terms">No loan terms have been configured.</p>`;
  const renderCopy = (copyLabel) => `
  <section class="ticket">
    ${logoUrl ? `<img class="watermark" src="${escapeHtml(logoUrl)}" alt="" aria-hidden="true">` : ""}
    <div class="ticket-content">
      <p class="copy-label">${copyLabel}</p>
      ${isDraft ? `<p class="draft">DRAFT</p>` : ""}
      <header class="shop-header">
        <div class="bill-entry header-number loan-number">
          <div class="header-number-label">
            <span>Loan No</span>
            <span class="tamil">கடன் எண்</span>
          </div>
          <strong>${escapeHtml(loan.loan_number || "—")}</strong>
        </div>
        <div class="shop-identity">
          ${logoUrl ? `<img class="logo" src="${escapeHtml(logoUrl)}" alt="">` : ""}
          <div>
            <h1 class="shop-name">${escapeHtml(receiptSettings.shopName)}</h1>
            ${receiptSettings.address ? `<p class="shop-contact">${escapeHtml(receiptSettings.address)}</p>` : ""}
            ${receiptSettings.phone ? `<p class="shop-contact">Ph. No: ${escapeHtml(receiptSettings.phone)}</p>` : ""}
          </div>
        </div>
        <div class="bill-entry header-number bill-id">
          <div class="header-number-label">
            <span>Bill No</span>
            <span class="tamil">ரசீது எண்</span>
          </div>
          <strong>${escapeHtml(billNumber)}</strong>
        </div>
      </header>
      <div class="bill-number">
        <div class="bill-entry date-entry">
          <span>${translated("Loan date", "அடகு வைத்த தேதி")}</span>
          <strong>${dateText(loan.loan_date)}</strong>
        </div>
        <div class="bill-entry amount-entry">
          <span>${translated("Loan amount", "கடன் தொகை")}</span>
          <div class="bill-amount">
            <strong class="loan-amount-value">${escapeHtml(formatAmount(loan.principal_amount))}</strong>
            <small class="amount-words">${escapeHtml(principalInWords)}</small>
            <small class="amount-words amount-words-tamil">${escapeHtml(principalInTamilWords)}</small>
          </div>
        </div>
      </div>
      <div class="doc-heading">
        <h1>அடகு சீட்டு</h1>
      </div>
      <table class="ticket-table">
        <tbody>
          <tr><th>${numberedTranslated(1, "Customer name & address", "வாடிக்கையாளர் பெயர் மற்றும் முகவரி")}</th><td>${escapeHtml(loan.customer_name)}${customerAddress ? `<br>${escapeHtml(customerAddress)}` : ""}</td></tr>
          <tr><th>${numberedTranslated(2, "Phone number", "தொலைபேசி எண்")}</th><td>${escapeHtml(loan.customer_mobile)}</td></tr>
          <tr class="pledged-row">
            <th>${numberedTranslated(3, "Pledged item details", "அடகு வைத்த நகைகளின் விவரம்")}</th>
            <td>
              <div class="pledged-details">
                <strong class="item-list">${escapeHtml(items)}</strong>
                <strong class="pledged-weight">${escapeHtml(formatWeight(loan.gross_weight, unit))}</strong>
              </div>
            </td>
          </tr>
          <tr><th>${numberedTranslated(4, "Appraised value", "பொருளின் மதிப்பு")}</th><td><strong class="gold-valuation">${escapeHtml(formatAmount(loan.gold_total_value ?? loan.gold_valuation))}</strong></td></tr>
          <tr><th>${numberedTranslated(5, "Interest rate", "வட்டி விகிதம்")}</th><td>${escapeHtml(interestRate)}</td></tr>
          <tr>
            <th>${numberedTranslated(6, "First-month interest", "முதல் மாத வட்டி")}</th>
            <td>
              <strong class="interest-status ${firstMonthInterestCollected ? "collected" : "not-collected"}">
                ${firstMonthInterestCollected ? "Collected" : "Not collected"}
              </strong>
              <span class="tamil interest-status-tamil ${firstMonthInterestCollected ? "collected" : "not-collected"}">
                ${firstMonthInterestCollected ? "முதல் மாத வட்டி வசூலிக்கப்பட்டது" : "முதல் மாத வட்டி வசூலிக்கப்படவில்லை"}
              </span>
            </td>
          </tr>
          <tr><th>${numberedTranslated(7, "Due date", "செலுத்த வேண்டிய தேதி")}</th><td>${dateText(loan.maturity_date)}</td></tr>
        </tbody>
      </table>
      <div class="signatures">
        <div class="signature">${translated("Borrower signature / thumb impression", "கையெழுத்து")}</div>
        <div class="signature">${translated("Authorized representative", "அங்கீகரிக்கப்பட்ட பிரதிநிதி")}</div>
      </div>
    </div>
  </section>`;
  const renderTermsCopy = (copyLabel) => `
  <section class="ticket terms-copy">
    ${logoUrl ? `<img class="watermark" src="${escapeHtml(logoUrl)}" alt="" aria-hidden="true">` : ""}
    <div class="ticket-content">
      ${copyLabel ? `<p class="copy-label">${copyLabel}</p>` : ""}
      <h1 class="back-title">${translated("Loan terms & conditions", "கடன் விதிமுறைகள் மற்றும் நிபந்தனைகள்")}</h1>
      <section class="terms">${termsMarkup}</section>
      <div class="back-signatures">
        <div class="back-signature">${translated("Borrower signature / thumb impression", "கடன் பெறுபவர் கையொப்பம் / கைரேகை")}</div>
        <div class="back-signature">${translated("Authorized representative", "அங்கீகரிக்கப்பட்ட பிரதிநிதி")}</div>
      </div>
    </div>
  </section>`;
  const frontSheetMarkup = backSheetOnly ? "" : `
  <main class="sheet sheet-front single-customer-copy">
    ${renderCopy("")}
  </main>`;
  const termsSheetMarkup = backSheetOnly ? `
  <main class="sheet sheet-back single-terms-copy">
    ${renderTermsCopy("LOAN TERMS COPY")}
  </main>` : "";

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${backSheetOnly ? "Loan Terms & Conditions" : `Loan Receipt - ${escapeHtml(loan.loan_number || "Draft")}`}</title>
  <style>
    * { box-sizing: border-box; }
    @page { size: A4 portrait; margin: 0.1in; }
    body { margin: 0; padding: 22px; background: #e9eef4; color: #172b3b; font: 11px/1.4 Arial, sans-serif; }
    .toolbar { display: flex; flex-wrap: wrap; justify-content: center; gap: 10px; margin: 0 auto 18px; }
    .toolbar button { border: 0; border-radius: 9px; padding: 11px 18px; background: #075b93; box-shadow: 0 4px 10px #075b9330; color: white; font-weight: 700; cursor: pointer; }
    .toolbar .close { background: #475569; }
    .toolbar p { flex-basis: 100%; margin: 0; color: #536a7d; font-size: 12px; text-align: center; }
    .sheet { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); grid-template-rows: repeat(2, minmax(0, 1fr)); width: 100%; max-width: 8in; height: 1100px; margin: 0 auto 18px; background: white; box-shadow: 0 10px 32px #172b3b20; }
    .sheet-front.single-customer-copy { grid-template-rows: repeat(2, minmax(0, 1fr)); }
    .sheet-back.single-terms-copy { grid-template-columns: minmax(0, 1fr); grid-template-rows: repeat(2, minmax(0, 1fr)); }
    .sheet-front, .sheet-back { break-inside: avoid; page-break-inside: avoid; }
    .sheet-back { break-before: page; page-break-before: always; }
    .back-sheet-only .sheet-front { display: none !important; }
    .back-sheet-only .sheet-back { break-before: auto; page-break-before: auto; }
    .ticket { position: relative; isolation: isolate; overflow: hidden; min-height: 0; padding: 12px; border: 1px solid #9db4c8; background: linear-gradient(145deg, #fff 0%, #fff 65%, #f8fbff 100%); break-inside: avoid; page-break-inside: avoid; }
    .ticket:nth-child(2n) { border-left: 1px dashed #7f91a1; }
    .ticket:nth-child(n+3) { border-top: 1px dashed #7f91a1; }
    .ticket::before { position: absolute; z-index: 2; inset: 7px; border: 1px solid #d5e0ea; content: ""; pointer-events: none; }
    .watermark { position: absolute; z-index: 0; top: 52%; left: 50%; width: 72%; max-height: 62%; object-fit: contain; transform: translate(-50%, -50%); opacity: .055; filter: grayscale(1); pointer-events: none; }
    .ticket-content { position: relative; z-index: 1; }
    .copy-label { margin: 0 0 3px; color: #64788a; font-size: 7px; font-weight: 700; letter-spacing: .12em; text-align: right; }
    .shop-header { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.25fr) minmax(0, 1fr); gap: 4px; align-items: center; padding: 3px 8px 5px; border-bottom: 2px solid #245c9a; }
    .shop-identity { display: flex; flex-direction: column; gap: 3px; align-items: center; min-width: 0; text-align: center; }
    .shop-identity > div { width: 100%; min-width: 0; text-align: center; }
    .logo { width: 54px; height: 50px; padding: 3px; border: 1px solid #d7e3ed; border-radius: 9px; background: white; object-fit: contain; }
    .shop-name { margin: 0; color: #174b81; font: 700 19px Georgia, serif; letter-spacing: .01em; }
    .shop-contact { margin: 3px 0 0; color: #4a5d6e; font-size: 9px; }
    .bill-number { display: grid; grid-template-columns: minmax(0, 1fr); gap: 0; min-width: 0; padding-top: 4px; border-top: 1px solid #d7e3ed; text-align: left; }
    .bill-entry { display: flex; flex-direction: column; justify-content: center; align-items: flex-start; gap: 2px; min-width: 0; padding: 3px 0; border-bottom: 1px solid #e6edf3; text-align: left; }
    .bill-entry:last-child { border-bottom: 0; }
    .header-number { align-self: start; padding: 5px 7px; border: 1px solid #d59b32; border-radius: 6px; background: #fff8e7; }
    .header-number-label { color: #174b81; font-size: 11px; font-weight: 700; line-height: 1.15; }
    .header-number-label .tamil { margin-top: 2px; color: #51677a; font-size: 10px; }
    .header-number strong { font-weight: 800; white-space: normal; overflow-wrap: anywhere; }
    .bill-entry.loan-number { padding-left: 0; align-items: flex-start; text-align: left; }
    .bill-entry.bill-id { align-items: flex-end; text-align: right; }
    .bill-entry.date-entry, .bill-entry.amount-entry { grid-column: 1 / -1; flex-direction: row; justify-content: space-between; align-items: center; gap: 8px; text-align: left; }
    .bill-entry.amount-entry { align-items: flex-start; padding: 5px 7px; border: 1px solid #d59b32; border-radius: 6px; background: #fff8e7; }
    .bill-amount { display: flex; min-width: 0; flex-direction: column; align-items: flex-end; }
    .bill-number span { color: #51677a; font-size: 8px; font-weight: 700; }
    .bill-number strong, .header-number strong { margin: 0; color: #b54949; text-align: inherit; }
    .bill-number strong { font-size: 10px; }
    .header-number strong { font-size: 15px; }
    .bill-number .loan-amount-value { color: #b52929; font-size: 12px; font-weight: 800; }
    .ticket-table .gold-valuation { display: inline-block; padding: 2px 6px; border: 1px solid #d59b32; border-radius: 5px; background: #fff8e7; color: #b52929; font-size: 12px; font-weight: 800; }
    .doc-heading { position: relative; margin: 4px 0 5px; padding: 4px 6px; border-radius: 5px; background: linear-gradient(110deg, #174b81, #2879ad); box-shadow: 0 3px 8px #174b8125; color: white; text-align: center; }
    .doc-heading h1 { margin: 0; font-size: 13px; }
    .interest-status { display: block; font-size: 8px; font-weight: 700; }
    .interest-status.collected { color: #15803d; }
    .interest-status.not-collected { color: #b45309; }
    .interest-status-tamil { margin-top: 2px; font-size: 8px; }
    .amount-words { margin-top: 2px; color: #536a7d; font-size: 6px; line-height: 1.15; text-align: right; overflow-wrap: anywhere; }
    .amount-words-tamil { font-family: "Nirmala UI", "Latha", "Noto Sans Tamil", "Arial Unicode MS", sans-serif; }
    .ticket-table { width: 100%; border-collapse: separate; border-spacing: 0; table-layout: fixed; border: 1px solid #c8d5e0; border-radius: 7px; overflow: hidden; }
    .ticket-table tr:nth-child(even) { background: #f9fbfd; }
    .ticket-table th, .ticket-table td { border-bottom: 1px solid #d8e1e9; padding: 6px; text-align: left; vertical-align: top; overflow-wrap: anywhere; }
    .ticket-table th + td { border-left: 1px solid #c8d5e0; }
    .ticket-table tr:last-child th, .ticket-table tr:last-child td { border-bottom: 0; }
    .ticket-table th { width: 43%; color: #244e78; font-weight: 700; }
    .ticket-table td { color: #263a4d; font-weight: 700; }
    .numbered-label { display: flex; align-items: flex-start; gap: 4px; }
    .numbered-label-text { min-width: 0; }
    .pledged-details { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 5px; align-items: start; }
    .pledged-details > strong { font-size: 9px; }
    .pledged-details > .pledged-weight { padding: 2px 5px; border: 1px solid #d59b32; border-radius: 5px; background: #fff8e7; color: #b52929; font-size: 10px; font-weight: 800; white-space: nowrap; }
    .row-number { display: inline-flex; flex: 0 0 16px; width: 16px; height: 16px; align-items: center; justify-content: center; margin: 0; border-radius: 5px; background: #e8f2fb; color: #17588c; font-size: 8px; }
    .english, .tamil { display: block; }
    .english { font-size: 9px; }
    .tamil { margin-top: 3px; color: #4d6173; font-family: "Nirmala UI", "Latha", "Noto Sans Tamil", "Arial Unicode MS", sans-serif; font-size: 10px; }
    .item-list { white-space: pre-line; }
    .terms { margin-top: 5px; padding: 5px 6px; border: 1px solid #d9e3eb; border-left: 3px solid #b38a3d; border-radius: 6px; background: #fcfdff; }
    .terms h2 { margin: 0 0 7px; color: #244e78; font-size: 10px; }
    .terms ol { margin: 0; padding-left: 18px; }
    .terms li { margin: 0 0 6px; padding-left: 2px; color: #394e61; break-inside: avoid; }
    .terms li:last-child { margin-bottom: 0; }
    .empty-terms { margin: 0; color: #64788a; font-size: 8px; }
    .signatures { display: grid; grid-template-columns: 1fr 1fr; gap: 18px; margin-top: 12px; }
    .signature { min-height: 38px; padding: 20px 5px 4px; border: 1px solid #d8e1e9; border-radius: 6px; background: #ffffffc9; text-align: center; }
    .back-title { margin: 8px 0 2px; color: #174b81; font-size: 15px; text-align: center; }
    .back-signatures { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: auto; padding-top: 12px; }
    .back-signature { min-height: 34px; padding-top: 22px; border-bottom: 1px solid #879bad; color: #536a7d; font-size: 7px; text-align: center; }
    .draft { margin: 0 0 8px; padding: 5px; background: #fff3cd; color: #7c5200; font-weight: 700; text-align: center; }
    @media print {
      body { padding: 0; background: white; font-size: 10px; line-height: 1.3; print-color-adjust: exact; -webkit-print-color-adjust: exact; }
      .toolbar { display: none !important; }
      .sheet { width: 8in; max-width: 8in; height: 11.49in; grid-template-columns: repeat(2, 4in); grid-template-rows: repeat(2, minmax(0, 1fr)); margin: 0 auto; box-shadow: none; }
      .sheet-front.single-customer-copy { grid-template-rows: repeat(2, minmax(0, 1fr)); }
      .sheet-back.single-terms-copy { grid-template-columns: minmax(0, 1fr); grid-template-rows: repeat(2, minmax(0, 1fr)); }
      .sheet-back { break-before: page; page-break-before: always; }
      body[data-print-side="front"] .sheet-back { display: none !important; }
      body[data-print-side="back"] .sheet-front { display: none !important; }
      body[data-print-side="back"] .sheet-back { break-before: auto; page-break-before: auto; }
      .ticket { overflow: visible; padding: .06in; border: 1px solid #9db4c8; }
      .ticket::before { inset: .03in; }
      .ticket-content { display: flex; flex-direction: column; min-height: 100%; }
      .copy-label { margin-bottom: 4px; font-size: 8px; }
      .watermark { width: 65%; max-height: 58%; opacity: .045; }
      .shop-header { gap: 3px; padding: 1px 3px 3px; }
      .shop-identity { gap: 3px; }
      .logo { width: 38px; height: 36px; padding: 2px; border-radius: 4px; }
      .shop-name { font-size: 13px; }
      .shop-contact { margin-top: 1px; font-size: 6.5px; line-height: 1.15; }
      .bill-number { gap: 2px; padding-top: 3px; }
      .bill-entry { gap: 1px; }
      .bill-entry.date-entry, .bill-entry.amount-entry { gap: 5px; }
      .bill-entry.amount-entry { padding: 3px 4px; }
      .bill-number span { font-size: 8px; }
      .bill-number strong { font-size: 10px; }
      .header-number { padding: 3px 4px; }
      .header-number-label { font-size: 8px; }
      .header-number-label .tamil { margin-top: 1px; font-size: 7px; }
      .header-number strong { font-size: 12px; }
      .doc-heading { margin: 3px 0 4px; padding: 3px 5px; border-radius: 4px; }
      .doc-heading h1 { font-size: 9px; }
      .amount-words { margin-top: 1px; font-size: 5.5px; line-height: 1.1; }
      .amount-words-tamil { font-size: 6px; }
      .ticket-table { flex: 1; min-height: 0; border-radius: 3px; }
      .ticket-table th, .ticket-table td { padding: 5px; }
      .numbered-label { gap: 3px; }
      .row-number { flex-basis: 13px; width: 13px; height: 13px; margin: 0; border-radius: 3px; font-size: 8px; }
      .english { font-size: 9px; }
      .tamil { margin-top: 1px; font-size: 9px; line-height: 1.15; }
      .interest-status, .interest-status-tamil { font-size: 8px; }
      .pledged-details { gap: 4px; }
      .pledged-details > strong { font-size: 8px; }
      .pledged-details > .pledged-weight { padding: 1px 3px; font-size: 8px; }
      .bill-number .loan-amount-value { font-size: 10px; }
      .ticket-table .gold-valuation { padding: 1px 4px; font-size: 10px; }
      .terms { margin-top: 3px; padding: 4px; border-radius: 3px; }
      .terms h2 { margin-bottom: 3px; font-size: 7px; }
      .terms ol { padding-left: 11px; }
      .terms li { margin-bottom: 2px; padding-left: 0; font-size: 5.5px; line-height: 1.12; }
      .terms .english, .terms .tamil { display: block; font-size: 5.5px; }
      .terms .tamil { margin-left: 0; }
      .terms-copy .terms { display: flex; flex: 1; flex-direction: column; min-height: 0; margin-top: 5px; }
      .terms-copy .terms ol { display: flex; flex: 1; flex-direction: column; justify-content: space-evenly; min-height: 0; padding-left: 24px; list-style: none; counter-reset: loan-term; }
      .terms-copy .terms li { position: relative; margin: 0; padding-left: 16px; font-size: 16px; line-height: 1.45; overflow-wrap: anywhere; counter-increment: loan-term; }
      .terms-copy .terms li::before { position: absolute; left: 0; content: counter(loan-term) "."; }
      .terms-copy .terms .english, .terms-copy .terms .tamil { font-size: 16px; line-height: 1.45; }
      .single-terms-copy .ticket { padding: .18in; }
      .single-terms-copy .terms { padding: 14px; }
      .empty-terms { font-size: 5.5px; }
      .signatures { gap: 4px; margin-top: auto; padding-top: 3px; }
      .signature { min-height: 28px; padding: 16px 3px 2px; border-radius: 3px; font-size: 8px; }
      .back-title { margin: 8px 0 4px; font-size: 20px; }
      .back-signatures { gap: 12px; padding-top: 18px; }
      .back-signature { min-height: 60px; padding-top: 40px; font-size: 11px; }
      .draft { margin-bottom: 4px; padding: 3px; font-size: 8px; }
    }
    @media screen and (max-width: 420px) {
      body { padding: 8px; }
      .sheet { height: auto; grid-template-columns: 1fr; grid-template-rows: repeat(4, minmax(440px, auto)); }
      .ticket { min-height: 0; padding: 12px; }
      .ticket:nth-child(n) { border-top: 1px dashed #7f91a1; border-left: 1px solid #9db4c8; }
      .single-customer-copy .ticket { grid-row: 1; }
      .shop-header { grid-template-columns: minmax(0, 1fr) minmax(0, 1.25fr) minmax(0, 1fr); gap: 3px; }
      .logo { width: 36px; height: 38px; }
      .shop-name { font-size: 14px; }
      .ticket-table th, .ticket-table td { padding: 5px; }
    }
  </style>
</head>
<body${backSheetOnly ? ' class="back-sheet-only" data-print-side="back"' : ""}>
  <div class="toolbar">
    ${backSheetOnly
      ? `<button type="button" onclick="window.printLoanSide('back')">Print Loan Sheet</button>`
      : `<button type="button" onclick="window.printLoanSide('front')">Print Customer Copy</button>`}
    <button type="button" class="close" onclick="window.close()">Close</button>
    ${backSheetOnly ? `<p>One loan terms copy prints at half-page height.</p>` : `<p>One customer copy prints on the left at half-page height.</p>`}
  </div>
  ${frontSheetMarkup}
  ${termsSheetMarkup}
  <script>
    window.printLoanSide = (side) => {
      document.body.dataset.printSide = side;
      window.print();
    };
  </script>
</body>
</html>`;
}

export async function printLoanAgreement(loanId) {
  return openLoanDocument(loanId);
}

export async function printLoanTermsSheet() {
  const sheetUrl = new URL(window.location.href);
  sheetUrl.hash = "/loan-backsheet";
  const printWindow = window.open(sheetUrl.href, "_blank");
  if (!printWindow) {
    toast.error("Allow pop-ups for this site to open the loan terms sheet.");
    return;
  }
}

async function openLoanDocument(loanId) {
  const printWindow = window.open("", "_blank");
  if (!printWindow) {
    toast.error("Allow pop-ups for this site to print or download the loan document.");
    return;
  }

  showLoading(printWindow);

  try {
    const [{ data: loan }, receiptSettings, loanTerms] = await Promise.all([
      api.get(`/loans/${loanId}`),
      getReceiptSettings(),
      getLoanTerms()
    ]);
    if (!loan || !loan.id) throw new Error("The server returned invalid loan details.");
    showPrintDocument(printWindow, loan, receiptSettings, loanTerms);
  } catch (error) {
    console.error("Failed to prepare loan document:", error);
    printWindow.close();
    toast.error(error.response?.data?.message || error.message || "Could not prepare the loan document.");
  }
}

function showLoading(printWindow, message = "Loading loan document...") {
  printWindow.document.write(`<!doctype html><title>Loading loan document</title><p style='font:16px Arial;padding:24px'>${escapeHtml(message)}</p>`);
  printWindow.document.close();
}

function showPrintDocument(printWindow, loan, receiptSettings, loanTerms = [], initialPrintSide = "") {
  if (printWindow.closed) return;
  printWindow.document.open();
  printWindow.document.write(createDocument(loan, receiptSettings, loanTerms, initialPrintSide));
  printWindow.document.close();
  const focusPrintWindow = () => {
    if (printWindow.closed) return;
    printWindow.focus();
  };
  const images = Array.from(printWindow.document.images);
  if (images.every((image) => image.complete && image.naturalWidth > 0)) {
    window.setTimeout(focusPrintWindow, 100);
    return;
  }
  Promise.all(images.map((image) => new Promise((resolve, reject) => {
    if (image.complete) {
      if (image.naturalWidth > 0) resolve();
      else reject(new Error("The shop logo could not be displayed."));
      return;
    }
    image.addEventListener("load", resolve, { once: true });
    image.addEventListener("error", () => reject(new Error("The shop logo could not be displayed.")), { once: true });
  }))).then(focusPrintWindow).catch((error) => {
    console.error("Failed to display the loan receipt logo:", error);
    printWindow.close();
    toast.error(error.message || "Could not display the shop logo.");
  });
}

export async function printLoanDraft(loan) {
  const printWindow = window.open("", "_blank");
  if (!printWindow) {
    toast.error("Allow pop-ups for this site to print or download the loan document.");
    return;
  }

  showLoading(printWindow);
  try {
    const [receiptSettings, loanTerms] = await Promise.all([
      getReceiptSettings(),
      getLoanTerms()
    ]);
    showPrintDocument(printWindow, loan, receiptSettings, loanTerms);
  } catch (error) {
    console.error("Failed to prepare loan document:", error);
    printWindow.close();
    toast.error(error.response?.data?.message || error.message || "Could not prepare the loan document.");
  }
}
