import { toast } from "react-hot-toast";
import api, { getPrivateFile } from "../../api";
import { formatCurrency as money } from "../../utils/currency";
import { getReceiptSettings } from "../Pages/receiptSettings";
import { getLoanTerms } from "../Pages/loanTerms";
const TAMIL_LABELS = {
  "Customer name": "வாடிக்கையாளர் பெயர்",
  "Customer ID": "வாடிக்கையாளர் எண்",
  "Mobile number": "கைபேசி எண்",
  "Alternate mobile": "மாற்று கைபேசி எண்",
  Email: "மின்னஞ்சல்",
  "Date of birth": "பிறந்த தேதி",
  Gender: "பாலினம்",
  Occupation: "தொழில்",
  "KYC status": "KYC நிலை",
  Address: "முகவரி",
  "Guarantor name": "உத்தரவாததாரர் பெயர்",
  "Guarantor mobile": "உத்தரவாததாரர் கைபேசி எண்",
  "Guarantor email": "உத்தரவாததாரர் மின்னஞ்சல்",
  "Guarantor relationship": "உத்தரவாததாரருடனான உறவு",
  "Guarantor address": "உத்தரவாததாரர் முகவரி",
  "Jewellery type": "நகை வகை",
  Metal: "உலோகம்",
  "Purity / quality": "தூய்மை / தரம்",
  "Gross weight": "மொத்த எடை",
  "Stone weight": "கல் எடை",
  "Net weight": "நிகர எடை",
  "Rate snapshot": "பதிவு செய்யப்பட்ட விலை",
  "Rate effective date": "விலை அமலான தேதி",
  "Pledged metal valuation": "அடகு உலோக மதிப்பு",
  "Pledged gold image": "அடகு நகை படம்",
  "Pledged photo": "அடகு நகை படம்",
  "Manual bill number": "கைமுறை பில் எண்",
  "Invest shop": "மதிப்பீடு செய்த கடை",
  "Principal amount": "கடன் அசல் தொகை",
  "Maturity date": "முதிர்வு தேதி",
};

const escapeHtml = (value) => String(value ?? "—")
  .replaceAll("&", "&amp;")
  .replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;")
  .replaceAll('"', "&quot;")
  .replaceAll("'", "&#39;");

const dateText = (value) => {
  if (!value) return "—";
  const text = String(value);
  const date = /^\d{4}-\d{2}-\d{2}/.test(text)
    ? new Date(`${text.slice(0, 10)}T00:00:00`)
    : new Date(value);
  return Number.isNaN(date.valueOf()) ? escapeHtml(value) : date.toLocaleDateString("en-IN");
};

const titleCase = (value) => String(value || "—")
  .replaceAll("_", " ")
  .replace(/\b\w/g, (character) => character.toUpperCase());

const tamilLoanStatus = (value) => ({
  active: "செயலில்",
  inactive: "செயலற்றது",
  suspended: "இடைநிறுத்தப்பட்டது",
  completed: "முடிக்கப்பட்டது"
}[String(value || "").toLowerCase()] || titleCase(value));

function detail(label, value, tamilValue) {
  const tamilLabel = TAMIL_LABELS[label] || label;
  const valueMarkup = tamilValue == null
    ? escapeHtml(value)
    : `<span class="translation-en">${escapeHtml(value)}</span><span class="translation-ta">${escapeHtml(tamilValue)}</span>`;
  return `<div class="detail"><span class="detail-label"><span class="translation-en">${escapeHtml(label)}</span><span class="translation-ta">${escapeHtml(tamilLabel)}</span></span><strong>${valueMarkup}</strong></div>`;
}

function translated(english, tamil) {
  return `<span class="translation-en">${escapeHtml(english)}</span><span class="translation-ta">${escapeHtml(tamil)}</span>`;
}

async function prepareLoanImage(loan) {
  if (!loan.gold_image_url) return loan;
  if (typeof loan.gold_image_url === "string" && loan.gold_image_url.startsWith("data:image/")) {
    return { ...loan, gold_image_data_url: loan.gold_image_url };
  }

  const imageBlob = typeof Blob !== "undefined" && loan.gold_image_url instanceof Blob
    ? loan.gold_image_url
    : (await getPrivateFile(loan.gold_image_url, { responseType: "blob" })).data;
  if (!imageBlob.type.startsWith("image/")) {
    throw new Error("The pledged gold attachment is not a supported image.");
  }
  return {
    ...loan,
    gold_image_data_url: URL.createObjectURL(imageBlob),
    printImageObjectUrl: true
  };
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

function createDocument(loan, receiptSettings, loanTerms = []) {
  const unit = loan.rate_unit === "carat" ? "ct" : "g";
  const logoUrl = receiptLogoUrl(receiptSettings.logoUrl);
  const customerAddress = [
    loan.customer_address,
    loan.customer_city,
    loan.customer_district,
    loan.customer_state,
    loan.customer_pincode
  ].filter(Boolean).join(", ") || "—";
  const guarantorAddress = loan.guarantor_address || "—";
  const rateSnapshot = loan.gold_rate_per_gram == null
    ? "Not recorded"
    : `${money(loan.gold_rate_per_gram)} / ${unit}`;
  const rateSnapshotTamil = loan.gold_rate_per_gram == null
    ? "பதிவு செய்யப்படவில்லை"
    : `${money(loan.gold_rate_per_gram)} / ${unit === "ct" ? "காரட்" : "கிராம்"}`;
  const shopName = escapeHtml(receiptSettings.shopName);
  const shopAddress = escapeHtml(receiptSettings.address);
  const shopPhone = escapeHtml(receiptSettings.phone);
  const shopEmail = escapeHtml(receiptSettings.email);
  const shopGstNumber = escapeHtml(receiptSettings.gstNumber);
  const footerMessage = escapeHtml(receiptSettings.footerMessage);
  const extraTerms = Array.isArray(loanTerms)
    ? loanTerms.filter((condition) => (
      condition
      && (typeof condition.english === "string" && condition.english.trim()
        || typeof condition.tamil === "string" && condition.tamil.trim())
    )).map(({ english, tamil }) => ({
      english: typeof english === "string" ? english.trim() : "",
      tamil: typeof tamil === "string" ? tamil.trim() : ""
    }))
    : [];
  const pledgeConditions = [
    [
      "If pledged jewellery is not redeemed within 1 year and 7 days, it will be put up for public auction.",
      "அடகு வைத்த நகைகளை 1 வருடம் 7 நாட்களுக்குள் மீட்காவிட்டால், அவை பொது ஏலத்தில் விடப்படும்."
    ],
    [
      "Bring this receipt in person to redeem the pledged jewellery; the receipt will be checked before release.",
      "அடகு நகைகளை மீட்க இந்த ரசீதை நேரில் கொண்டு வர வேண்டும்; நகை வழங்குவதற்கு முன் ரசீது சரிபார்க்கப்படும்."
    ],
    [
      "If the receipt is lost, notify the shop immediately and submit the required Magistrate-certified affidavit/declaration to request a duplicate.",
      "ரசீது தொலைந்தால் உடனடியாக கடைக்கு தெரிவித்து, மாஜிஸ்திரேட் சான்றளித்த உறுதிமொழிப் பத்திரத்தை சமர்ப்பித்து புதிய ரசீது கோர வேண்டும்."
    ],
    [
      "Interest must be paid once every three months.",
      "ஒவ்வொரு 3 மாதத்திற்கும் ஒருமுறை வட்டி செலுத்த வேண்டும்."
    ],
    [
      "For interest calculation, any part of a month is counted as a full month.",
      "வட்டி கணக்கிடும்போது ஒரு மாதத்திற்குக் குறைவான காலமும் முழு மாதமாகக் கணக்கிடப்படும்."
    ],
    [
      "After the redemption amount is paid, the pledged jewellery will be returned the following day.",
      "மீட்புத் தொகை செலுத்திய மறுநாள் அடகு நகைகள் திருப்பி வழங்கப்படும்."
    ],
    [
      "The shop is closed on Sundays and major festival holidays.",
      "ஞாயிற்றுக்கிழமைகளிலும் முக்கிய பண்டிகை நாட்களிலும் கடை விடுமுறை."
    ]
  ];
  const isDraft = !loan.id;
  const generatedAt = new Date().toLocaleString("en-IN");
  const generatedAtTamil = new Date().toLocaleString("ta-IN");

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Loan Agreement - ${escapeHtml(loan.loan_number || "Draft")}</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; padding: 24px; color: #17232b; font: 13px/1.4 Arial, sans-serif; background: #edf2f5; }
    .toolbar { display: flex; justify-content: center; align-items: center; gap: 10px; margin: 0 auto 18px; }
    .toolbar button { border: 0; border-radius: 8px; padding: 11px 18px; background: #0A416E; color: white; font-weight: 700; cursor: pointer; }
    .toolbar button.secondary { background: #536475; }
    .translation-en::after { content: " / "; color: #718091; }
    .translation-ta { font-family: "Nirmala UI", "Latha", "Noto Sans Tamil", "Arial Unicode MS", sans-serif; }
    .detail-label .translation-en, .detail-label .translation-ta,
    .detail strong .translation-en, .detail strong .translation-ta { display: inline; }
    .page { position: relative; width: 100%; max-width: 850px; min-height: 1060px; margin: 0 auto 20px; padding: 26px; border: 2px solid #185A9C; background: white; box-shadow: 0 8px 32px #12352b18; }
    .pledge-page { outline: 1px solid #185A9C; outline-offset: -6px; }
    .form-kicker { display: flex; justify-content: space-between; gap: 12px; margin-bottom: 14px; color: #536475; font-size: 10px; font-weight: 700; letter-spacing: .1em; text-transform: uppercase; }
    .form-kicker strong { color: #0A416E; letter-spacing: .04em; }
    .shop { display: flex; align-items: flex-start; justify-content: space-between; gap: 20px; padding-bottom: 14px; border-bottom: 2px solid #0A416E; }
    .brand { display: flex; align-items: center; gap: 10px; margin: 0; color: #073756; font: 700 25px Georgia, serif; }
    .shop-logo { width: 62px; height: 52px; object-fit: contain; }
    .shop p, .meta p { margin: 4px 0 0; color: #536475; }
    .doc-title { max-width: 42%; text-align: right; }
    .doc-title h2 { margin: 0; color: #0A416E; font-size: 18px; text-transform: uppercase; letter-spacing: .06em; }
    .doc-title p { margin: 6px 0 0; color: #293d50; font-size: 12px; font-weight: 700; }
    .meta { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin: 12px 0 16px; padding: 10px 12px; border: 1px solid #d9e5ed; border-left: 3px solid #B38A3D; border-radius: 4px; background: #f6f9fb; }
    .section { margin-top: 18px; break-inside: avoid; }
    .section h3 { margin: 0 0 8px; padding: 0 0 6px; border-bottom: 1px solid #ccd9e2; color: #0A416E; font-size: 12px; text-transform: uppercase; letter-spacing: .06em; }
    .grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px 14px; }
    .detail { min-width: 0; padding: 2px 0; }
    .wide { grid-column: span 2; }
    .detail span { display: block; margin-bottom: 3px; color: #718091; font-size: 9px; text-transform: uppercase; letter-spacing: .04em; }
    .detail strong { display: block; overflow-wrap: anywhere; color: #1e2930; font-size: 11px; }
    .pledge-table { width: 100%; border-collapse: collapse; table-layout: fixed; }
    .pledge-table th, .pledge-table td { padding: 8px 6px; border: 1px solid #aebfcb; text-align: left; vertical-align: top; overflow-wrap: anywhere; }
    .pledge-table th { background: #edf4f8; color: #0A416E; font-size: 9px; text-transform: uppercase; letter-spacing: .03em; }
    .pledge-table td { color: #243746; font-size: 11px; font-weight: 700; }
    .item-extra { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 16px; margin-top: 8px; }
    .pledge-photo-row { display: grid; grid-template-columns: minmax(0, 1fr) 170px; gap: 14px; align-items: stretch; margin-top: 12px; }
    .pledge-photo { display: grid; min-height: 110px; place-items: center; overflow: hidden; border: 1px solid #aebfcb; background: #f8fafc; }
    .pledge-photo img { display: block; max-width: 100%; max-height: 140px; object-fit: contain; }
    .photo-placeholder { padding: 14px; color: #718091; font-size: 10px; text-align: center; }
    .valuation-card { display: flex; flex-direction: column; justify-content: space-between; padding: 12px; border: 1px solid #d9e5ed; background: #f6f9fb; }
    .valuation-card .detail strong { color: #0A416E; font-size: 15px; }
    .business-hours { margin-top: 5px; padding: 4px 7px; border: 1px solid #185A9C; color: #0A416E; text-align: center; font-size: 8px; font-weight: 700; }
    .condition-review { margin: 4px 0; color: #8a4b08; font-size: 7px; font-weight: 700; }
    .conditions-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 3px 12px; margin: 4px 0 0; padding: 0; list-style: none; counter-reset: condition; }
    .conditions-grid li { display: grid; grid-template-columns: 14px minmax(0, 1fr); gap: 4px; align-items: start; color: #243746; font-size: 8px; line-height: 1.25; counter-increment: condition; }
    .conditions-grid li::before { content: counter(condition) "."; color: #0A416E; font-weight: 700; }
    .terms-page { break-before: page; page-break-before: always; }
    .terms-page h2 { margin: 0; color: #0A416E; font-size: 20px; text-align: center; }
    .terms-page-kicker { margin: 0 0 8px; color: #0A416E; font-size: 9px; font-weight: 700; letter-spacing: .12em; text-align: center; text-transform: uppercase; }
    .terms-list { margin: 20px 0 0; padding-left: 24px; }
    .terms-list li { margin: 0 0 14px; padding-left: 4px; color: #243746; font-size: 12px; line-height: 1.5; break-inside: avoid; }
    .terms-english, .terms-tamil { display: block; white-space: pre-line; overflow-wrap: anywhere; }
    .terms-tamil { margin-top: 4px; font-family: "Nirmala UI", "Latha", "Noto Sans Tamil", "Arial Unicode MS", sans-serif; }
    .terms-header { padding-bottom: 12px; border-bottom: 1px solid #dce5eb; }
    .acknowledgment { margin-top: 10px; padding: 8px 9px; border: 1px solid #cbd8e1; color: #445463; font-size: 9px; line-height: 1.35; }
    .draft { margin: 12px 0; padding: 8px 12px; border: 1px solid #f5c45e; background: #fff8e7; color: #805400; font-weight: 700; text-align: center; }
    .signatures { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 18px; margin-top: 18px; break-inside: avoid; }
    .signature { min-height: 34px; padding-top: 5px; border-top: 1px solid #526475; }
    .signature strong { display: block; color: #243746; font-size: 9px; }
    .signature span { display: block; margin-top: 2px; color: #718091; font-size: 8px; }
    .footer { position: absolute; right: 26px; bottom: 12px; left: 26px; padding-top: 5px; border-top: 1px solid #dce5eb; color: #718091; text-align: center; font-size: 8px; }
    @page { size: A4 portrait; margin: 3mm 6mm; }
    @media print {
      body { padding: 0; background: white; font-size: 9px; line-height: 1.2; print-color-adjust: exact; -webkit-print-color-adjust: exact; }
      .toolbar { display: none !important; }
      .page { width: auto; max-width: none; min-height: 291mm; margin: 0; padding: 5mm 6mm; border: 1px solid #185A9C; box-shadow: none; break-inside: avoid; page-break-inside: avoid; }
      .pledge-page { outline: 1px solid #185A9C; outline-offset: -4px; }
      .form-kicker { margin-bottom: 4px; font-size: 7px; }
      .shop { padding-bottom: 5px; gap: 10px; }
      .brand { font-size: 19px; }
      .shop-logo { width: 44px; height: 36px; }
      .shop p, .meta p { margin-top: 1px; font-size: 8px; }
      .doc-title h2 { font-size: 12px; }
      .doc-title p { margin-top: 3px; font-size: 9px; }
      .meta { gap: 4px; margin: 5px 0 7px; padding: 5px 7px; }
      .section { margin-top: 7px; }
      .section h3 { margin-bottom: 3px; padding-bottom: 2px; font-size: 8px; }
      .grid { gap: 2px 7px; }
      .detail span { margin-bottom: 1px; font-size: 7px; }
      .detail strong { font-size: 8px; line-height: 1.15; }
      .pledge-table th, .pledge-table td { padding: 4px 3px; }
      .pledge-table th { font-size: 6px; }
      .pledge-table td { font-size: 8px; }
      .item-extra { gap: 2px 8px; margin-top: 4px; }
      .pledge-photo-row { grid-template-columns: minmax(0, 1fr) 125px; gap: 7px; margin-top: 5px; }
      .pledge-photo { min-height: 72px; }
      .pledge-photo img { max-height: 82px; }
      .valuation-card { padding: 5px; }
      .valuation-card .detail strong { font-size: 10px; }
      .acknowledgment { margin-top: 6px; padding: 5px 6px; font-size: 7px; line-height: 1.2; }
      .signatures { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; margin-top: 12px; }
      .signature { min-height: 26px; padding-top: 3px; }
      .signature strong { font-size: 8px; }
      .signature span { margin-top: 1px; font-size: 7px; }
      .footer { right: 0; bottom: 0; left: 0; padding-top: 5px; font-size: 7px; }
      .business-hours { margin-top: 3px; padding: 3px 5px; font-size: 7px; }
      .condition-review { margin: 3px 0; font-size: 6px; }
      .conditions-grid { gap: 2px 8px; margin-top: 3px; }
      .conditions-grid li { grid-template-columns: 12px minmax(0, 1fr); gap: 3px; font-size: 7px; line-height: 1.15; }
      .terms-page h2 { font-size: 17px; }
      .terms-list { margin-top: 14px; }
      .terms-list li { margin-bottom: 10px; font-size: 10px; }
    }
    @media (max-width: 650px) {
      body { padding: 10px; }
      .page { min-height: 0; padding: 20px; }
      .shop { flex-direction: column; }
      .doc-title { max-width: none; text-align: left; }
      .grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .wide { grid-column: span 2; }
      .meta { grid-template-columns: 1fr; }
      .pledge-photo-row { grid-template-columns: 1fr; }
      .pledge-photo { min-height: 180px; }
      .signatures { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 24px; }
      .footer { position: static; margin-top: 24px; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <button type="button" onclick="printAgreementPage()">Print / Download PDF</button>
    <button type="button" class="secondary" onclick="window.close()">Close</button>
  </div>
  <article class="page pledge-page">
    <div class="form-kicker"><span>${translated("Gold loan agreement · Borrower copy", "தங்கக் கடன் ஒப்பந்தம் · வாடிக்கையாளர் நகல்")}</span><strong>${translated("Pledge form", "அடகு படிவம்")}</strong></div>
    <div class="shop">
      <div>
        <h1 class="brand">${logoUrl ? `<img class="shop-logo" src="${escapeHtml(logoUrl)}" alt="">` : ""}${shopName}</h1>
        ${shopAddress ? `<p>${shopAddress}</p>` : ""}
        ${shopPhone ? `<p>${translated("Phone:", "தொலைபேசி:")} ${shopPhone}</p>` : ""}
        ${shopEmail ? `<p>${translated("Email:", "மின்னஞ்சல்:")} ${shopEmail}</p>` : ""}
        ${shopGstNumber ? `<p>${translated("GST:", "GST:")} ${shopGstNumber}</p>` : ""}
      </div>
      <div class="doc-title">
        <h2>${isDraft ? translated("Gold loan pledge · Draft", "தங்கக் கடன் அடகு · வரைவு") : translated("Gold loan pledge form", "தங்கக் கடன் அடகு படிவம்")}</h2>
        <p>${escapeHtml(loan.loan_number || "Number assigned after saving")}</p>
      </div>
    </div>
    ${isDraft ? `<p class="draft">${translated("DRAFT — This document is not a saved loan agreement.", "வரைவு — இது சேமிக்கப்பட்ட கடன் ஒப்பந்தம் அல்ல.")}</p>` : ""}
    <div class="meta">
      <p><strong>${translated("Agreement date:", "ஒப்பந்த தேதி:")}</strong> ${dateText(loan.loan_date)}</p>
      <p><strong>${translated("Loan status:", "கடன் நிலை:")}</strong> ${translated(titleCase(loan.loan_status), tamilLoanStatus(loan.loan_status))}</p>
      <p><strong>${translated("Pledge number:", "அடகு எண்:")}</strong> ${escapeHtml(loan.gold_pledge_number)}</p>
    </div>
    <section class="section">
      <h3>${translated("Borrower details", "கடன் பெறுபவர் விவரங்கள்")}</h3>
      <div class="grid">
        ${detail("Customer name", loan.customer_name)}
        ${detail("Customer ID", loan.customer_code || loan.customer_id)}
        ${detail("Mobile number", loan.customer_mobile)}
        ${detail("Alternate mobile", loan.customer_alternate_mobile)}
        ${detail("Email", loan.customer_email)}
        ${detail("Date of birth", dateText(loan.customer_date_of_birth))}
        ${detail("Gender", titleCase(loan.customer_gender))}
        ${detail("Occupation", loan.customer_occupation)}
        ${detail("KYC status", titleCase(loan.customer_kyc_status))}
        <div class="wide">${detail("Address", customerAddress)}</div>
        ${detail("Guarantor name", loan.guarantor_name)}
        ${detail("Guarantor mobile", loan.guarantor_mobile)}
        ${detail("Guarantor email", loan.guarantor_email)}
        ${detail("Guarantor relationship", loan.guarantor_relationship)}
        <div class="wide">${detail("Guarantor address", guarantorAddress)}</div>
      </div>
    </section>
    <section class="section">
      <h3>${translated("Pledged jewellery and valuation", "அடகு நகை மற்றும் மதிப்பீடு")}</h3>
      <table class="pledge-table">
        <thead><tr>
          <th>${translated("Pledged products", "அடகு பொருட்கள்")}</th>
          <th>${translated("Metal / purity", "உலோகம் / தூய்மை")}</th>
          <th>${translated("Gross weight", "மொத்த எடை")}</th>
          <th>${translated("Stone weight", "கல் எடை")}</th>
          <th>${translated("Net weight", "நிகர எடை")}</th>
          <th>${translated("Valuation", "மதிப்பீடு")}</th>
        </tr></thead>
        <tbody><tr>
          <td>${escapeHtml(loan.jewellery_type)}</td>
          <td>${escapeHtml(`${loan.metal_type || "Gold"} · ${loan.gold_purity || "—"}`)}</td>
          <td>${escapeHtml(`${loan.gross_weight} ${unit}`)}</td>
          <td>${escapeHtml(`${loan.stone_weight || 0} ${unit}`)}</td>
          <td>${escapeHtml(`${loan.net_gold_weight} ${unit}`)}</td>
          <td>${escapeHtml(money(loan.gold_valuation))}</td>
        </tr></tbody>
      </table>
      <div class="item-extra">
        ${detail("Total value", money(loan.gold_total_value ?? loan.gold_valuation))}
        ${detail("Rate snapshot", rateSnapshot, rateSnapshotTamil)}
        ${detail("Rate effective date", dateText(loan.gold_rate_date))}
        ${detail("Manual bill number", loan.manual_bill_no)}
        ${detail("Invest shop", loan.invest_shop)}
      </div>
      <div class="pledge-photo-row">
        <div>
          <p class="detail"><span>${translated("Pledged gold image", "அடகு நகை படம்")}</span></p>
          <div class="pledge-photo">${loan.gold_image_data_url
            ? `<img src="${escapeHtml(loan.gold_image_data_url)}" alt="Pledged ${escapeHtml(loan.jewellery_type)}">`
            : `<span class="photo-placeholder">${translated("No pledged-item photo attached", "அடகு நகையின் படம் இணைக்கப்படவில்லை")}</span>`}</div>
        </div>
        <div class="valuation-card">
          ${detail("Pledged metal valuation", money(loan.gold_valuation))}
          ${detail("Principal amount", money(loan.principal_amount))}
          ${detail("Maturity date", dateText(loan.maturity_date))}
        </div>
      </div>
    </section>
    <section class="section">
      <h3>${translated("Loan conditions", "கடன் நிபந்தனைகள்")}</h3>
      <div class="business-hours">${translated("Business hours: 9:00 a.m.–1:00 p.m. and 3:00 p.m.–6:00 p.m. Jewellery is released only against the original receipt.", "வியாபார நேரம்: காலை 9.00–1.00, மாலை 3.00–6.00. அசல் ரசீதை கொண்டுவந்தால்தான் நகை வழங்கப்படும்.")}</div>
      <p class="condition-review">${translated("Draft transcription from the supplied image. Confirm the wording and legal validity—especially the auction and lost-receipt clauses—before issuing this form.", "வழங்கிய படத்திலிருந்து தயாரிக்கப்பட்ட வரைவு. இந்தப் படிவத்தை வழங்குவதற்கு முன், குறிப்பாக ஏலம் மற்றும் ரசீது தொலைந்த நிலை தொடர்பான சொற்களையும் சட்டப்பூர்வத்தன்மையையும் சரிபார்க்கவும்.")}</p>
      <ol class="conditions-grid">
        ${pledgeConditions.map(([english, tamil]) => `<li><span>${translated(english, tamil)}</span></li>`).join("")}
      </ol>
    </section>
    <p class="acknowledgment">${translated("The borrower confirms the customer and pledged-item details and accepts the conditions printed above. Both parties should review and sign this agreement and keep a copy.", "வாடிக்கையாளர் மற்றும் அடகு நகை விவரங்கள் சரியானவை என்றும், மேலே உள்ள நிபந்தனைகளை ஏற்றுக்கொள்வதாகவும் கடன் பெறுபவர் உறுதிப்படுத்துகிறார். இரு தரப்பினரும் இந்த ஒப்பந்தத்தைச் சரிபார்த்துக் கையொப்பமிட்டு ஒரு பிரதியை வைத்திருக்க வேண்டும்.")}</p>
    <div class="signatures">
      <div class="signature"><strong>${escapeHtml(loan.customer_name)}</strong><span>${translated("Borrower signature / thumb impression", "கடன் பெறுபவர் கையொப்பம் / விரல் ரேகை")}</span><span>${translated("Date:", "தேதி:")} _________</span></div>
      <div class="signature"><strong>${shopName}</strong><span>${translated("Authorized shop representative", "அங்கீகரிக்கப்பட்ட கடை பிரதிநிதி")}</span><span>${translated("Date:", "தேதி:")} _________</span></div>
      <div class="signature"><strong>${translated("Witness 1", "சாட்சி 1")}</strong><span>${translated("Name and signature", "பெயர் மற்றும் கையொப்பம்")}</span></div>
      <div class="signature"><strong>${translated("Witness 2", "சாட்சி 2")}</strong><span>${translated("Name and signature", "பெயர் மற்றும் கையொப்பம்")}</span></div>
    </div>
    <div class="footer">${footerMessage ? `${footerMessage}<br>` : ""}${translated(`Generated from the loan record on ${generatedAt}. Loan agreement.`, `${generatedAtTamil} அன்று கடன் பதிவிலிருந்து உருவாக்கப்பட்டது. கடன் ஒப்பந்தம்.`)}</div>
  </article>
  ${extraTerms.length ? `<article class="page terms-page">
    <header class="terms-header">
      <p class="terms-page-kicker">${translated("Customer Copy", "வாடிக்கையாளர் நகல்")}</p>
      <h2>${translated("Loan Terms & Conditions", "கடன் விதிமுறைகள் மற்றும் நிபந்தனைகள்")}</h2>
    </header>
    <ol class="terms-list">
      ${extraTerms.map(({ english, tamil }) => `<li>${english ? `<span class="terms-english">${escapeHtml(english)}</span>` : ""}${tamil ? `<span class="terms-tamil">${escapeHtml(tamil)}</span>` : ""}</li>`).join("")}
    </ol>
  </article>` : ""}
  <script>
    function printAgreementPage() {
      window.print();
    }
  </script>
</body>
</html>`;
}

export async function printLoanAgreement(loanId) {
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
    showPrintDocument(printWindow, await prepareLoanImage(loan), receiptSettings, loanTerms);
  } catch (error) {
    console.error("Failed to prepare loan document:", error);
    printWindow.close();
    toast.error(error.response?.data?.message || error.message || "Could not prepare the loan document.");
  }
}

function showLoading(printWindow) {
  printWindow.document.write("<!doctype html><title>Loading loan document</title><p style='font:16px Arial;padding:24px'>Loading loan document...</p>");
  printWindow.document.close();
}

function showPrintDocument(printWindow, loan, receiptSettings, loanTerms = []) {
  if (printWindow.closed) return;
  const releaseImageUrl = () => {
    if (loan.printImageObjectUrl && loan.gold_image_data_url) {
      URL.revokeObjectURL(loan.gold_image_data_url);
    }
  };
  printWindow.addEventListener("afterprint", releaseImageUrl, { once: true });
  printWindow.addEventListener("pagehide", releaseImageUrl, { once: true });
  printWindow.document.open();
  printWindow.document.write(createDocument(loan, receiptSettings, loanTerms));
  printWindow.document.close();
  const printWhenReady = () => {
    if (printWindow.closed) return;
    printWindow.focus();
    printWindow.print();
  };
  const images = Array.from(printWindow.document.images);
  if (images.every((image) => image.complete && image.naturalWidth > 0)) {
    window.setTimeout(printWhenReady, 100);
    return;
  }
  Promise.all(images.map((image) => new Promise((resolve, reject) => {
    if (image.complete) {
      if (image.naturalWidth > 0) resolve();
      else reject(new Error("An image in the loan document could not be displayed."));
      return;
    }
    image.addEventListener("load", resolve, { once: true });
    image.addEventListener("error", () => reject(new Error("An image in the loan document could not be displayed.")), { once: true });
  }))).then(printWhenReady).catch((error) => {
    console.error("Failed to display a loan document image:", error);
    releaseImageUrl();
    printWindow.close();
    toast.error(error.message || "Could not display an image in the loan document.");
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
    const [preparedLoan, receiptSettings, loanTerms] = await Promise.all([
      prepareLoanImage(loan),
      getReceiptSettings(),
      getLoanTerms()
    ]);
    showPrintDocument(printWindow, preparedLoan, receiptSettings, loanTerms);
  } catch (error) {
    console.error("Failed to prepare loan document:", error);
    printWindow.close();
    toast.error(error.response?.data?.message || error.message || "Could not prepare the loan document.");
  }
}
