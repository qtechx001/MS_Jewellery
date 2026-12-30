import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { downloadXlsx } from "../../utils/xlsxWorkbook.js";

const LOAN_COLUMNS = [
  ["id", "Loan ID"],
  ["loan_number", "Loan Number"],
  ["manual_bill_no", "Manual Bill Number"],
  ["invest_shop", "Investment Shop"],
  ["customer_id", "Customer ID"],
  ["gold_pledge_number", "Gold Pledge Number"],
  ["jewellery_type", "Jewellery Type"],
  ["pledged_products", "Pledged Products"],
  ["metal_type", "Metal Type"],
  ["gold_purity", "Gold Purity"],
  ["gross_weight", "Gross Weight"],
  ["stone_weight", "Stone Weight"],
  ["net_gold_weight", "Net Gold Weight"],
  ["gold_total_value", "Gold Total Value"],
  ["gold_valuation", "Gold Valuation"],
  ["gold_valuation_override", "Gold Valuation Override"],
  ["gold_rate_per_gram", "Gold Rate per Gram"],
  ["rate_unit", "Rate Unit"],
  ["gold_rate_date", "Gold Rate Date"],
  ["principal_amount", "Principal Amount"],
  ["outstanding_principal", "Outstanding Principal"],
  ["interest_type", "Interest Type"],
  ["interest_rate", "Interest Rate (%)"],
  ["fixed_interest_amount", "Fixed Interest Amount"],
  ["first_month_interest_collected", "First Month Interest Collected"],
  ["first_month_interest_collected_until", "First Month Interest Collected Until"],
  ["interest_frequency", "Interest Frequency"],
  ["custom_period_days", "Custom Period (Days)"],
  ["interest_calculation_start_date", "Interest Calculation Start Date"],
  ["compounding_frequency", "Compounding Frequency"],
  ["day_count_convention", "Day Count Convention"],
  ["grace_period_days", "Grace Period (Days)"],
  ["late_payment_interest_rate", "Late Payment Interest Rate (%)"],
  ["interest_free_days", "Interest-Free Days"],
  ["minimum_interest_amount", "Minimum Interest Amount"],
  ["maximum_interest_amount", "Maximum Interest Amount"],
  ["processing_fee", "Processing Fee"],
  ["other_charges", "Other Charges"],
  ["loan_date", "Loan Date"],
  ["maturity_date", "Maturity Date"],
  ["payment_frequency", "Payment Frequency"],
  ["loan_status", "Loan Status"],
  ["release_status", "Release Status"],
  ["gold_released_at", "Gold Released At"],
  ["gold_released_to", "Gold Released To"],
  ["notes", "Notes"],
  ["gold_image_url", "Gold Image URL"],
  ["interest_due", "Interest Due"],
  ["export_status", "Displayed Status"],
  ["created_by", "Created By User ID"],
  ["created_at", "Record Created At"],
  ["updated_at", "Record Updated At"]
];

const CUSTOMER_COLUMNS = [
  ["customer_code", "Customer Code"],
  ["customer_name", "Customer Name"],
  ["customer_mobile", "Mobile"],
  ["customer_alternate_mobile", "Alternate Mobile"],
  ["customer_email", "Email"],
  ["customer_address", "Address"],
  ["customer_city", "City"],
  ["customer_district", "District"],
  ["customer_state", "State"],
  ["customer_pincode", "PIN Code"],
  ["customer_date_of_birth", "Date of Birth"],
  ["customer_gender", "Gender"],
  ["customer_occupation", "Occupation"],
  ["customer_kyc_status", "KYC Status"],
  ["guarantor_name", "Guarantor Name"],
  ["guarantor_mobile", "Guarantor Mobile"],
  ["guarantor_email", "Guarantor Email"],
  ["guarantor_relationship", "Guarantor Relationship"],
  ["guarantor_address", "Guarantor Address"]
];

const NUMERIC_COLUMNS = new Set([
  "gross_weight", "stone_weight", "net_gold_weight", "gold_total_value", "gold_valuation",
  "gold_valuation_override", "gold_rate_per_gram", "principal_amount", "outstanding_principal",
  "interest_rate", "fixed_interest_amount", "custom_period_days", "grace_period_days",
  "late_payment_interest_rate", "interest_free_days", "minimum_interest_amount",
  "maximum_interest_amount", "processing_fee", "other_charges", "interest_due"
]);

function exportValue(value, key) {
  if (value == null || value === "") return "";
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (key === "pledged_products" && typeof value !== "string") return JSON.stringify(value);
  if (NUMERIC_COLUMNS.has(key)) {
    const number = Number(value);
    return Number.isFinite(number) ? number : String(value);
  }
  return String(value);
}

function sheetRows(columns, loans, includeLoanNumber = false) {
  const selectedColumns = includeLoanNumber
    ? [["loan_number", "Loan Number"], ...columns]
    : columns;
  return [
    selectedColumns.map(([, label]) => label),
    ...loans.map((loan) => selectedColumns.map(([key]) => exportValue(loan[key], key)))
  ];
}

export function buildLoanExportSheets(loans, { dateRange, statusFilter, searchTerm, exportedAt }) {
  const summaryRows = [
    ["Customer Loan Export", ""],
    ["Exported At", exportedAt],
    ["Date From", dateRange.startDate || "All dates"],
    ["Date To", dateRange.endDate || "All dates"],
    ["Status Filter", statusFilter],
    ["Search Filter", searchTerm.trim() || "None"],
    ["Exported Loan Count", loans.length],
    ["Total Principal Amount", loans.reduce((total, loan) => total + (Number(loan.principal_amount) || 0), 0)],
    ["Total Outstanding Principal", loans.reduce((total, loan) => total + (Number(loan.outstanding_principal ?? loan.principal_amount) || 0), 0)]
  ];

  return [
    {
      name: "Summary",
      rows: summaryRows,
      titleRows: [1],
      labelColumn: true,
      columnWidths: [32, 48]
    },
    {
      name: "Loan Register",
      rows: sheetRows(LOAN_COLUMNS, loans),
      headerRows: [1],
      freezeRows: 1,
      autoFilter: { headerRow: 1 },
      columnWidths: LOAN_COLUMNS.map(() => 20)
    },
    {
      name: "Customer Details",
      rows: sheetRows(CUSTOMER_COLUMNS, loans, true),
      headerRows: [1],
      freezeRows: 1,
      autoFilter: { headerRow: 1 },
      columnWidths: [20, ...CUSTOMER_COLUMNS.map(() => 22)]
    }
  ];
}

function pdfValue(value, key) {
  const normalized = exportValue(value, key);
  if (normalized === "") return "—";
  if (key.endsWith("_date") || key === "loan_date" || key === "maturity_date") {
    const dateText = String(normalized).slice(0, 10);
    const match = dateText.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (match) return `${match[3]}/${match[2]}/${match[1]}`;
  }
  return normalized;
}

export function downloadLoansPdf(loans, { dateRange, statusFilter, searchTerm }) {
  const document = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const pageWidth = document.internal.pageSize.getWidth();
  const pageHeight = document.internal.pageSize.getHeight();
  const generatedAt = new Date().toLocaleString("en-IN");

  document.setFont("helvetica", "bold");
  document.setFontSize(19);
  document.setTextColor(10, 65, 110);
  document.text("Customer Loan Details", 14, 18);
  document.setFont("helvetica", "normal");
  document.setFontSize(9);
  document.setTextColor(75, 85, 99);
  document.text(`Loans: ${loans.length}`, 14, 27);
  document.text(`Date range: ${dateRange.startDate || "All dates"} to ${dateRange.endDate || "All dates"}`, 56, 27);
  document.text(`Status: ${statusFilter}  |  Search: ${searchTerm.trim() || "None"}`, 150, 27);
  document.text(`Generated: ${generatedAt}`, pageWidth - 14, 27, { align: "right" });

  loans.forEach((loan, index) => {
    if (index > 0) document.addPage();
    const customerName = loan.customer_name || "Customer";
    document.setFont("helvetica", "bold");
    document.setFontSize(12);
    document.setTextColor(10, 65, 110);
    document.text(`${loan.loan_number || "Loan"}  |  ${customerName}`, 14, 18);

    const fields = [
      ...CUSTOMER_COLUMNS.map(([key, label]) => [label, pdfValue(loan[key], key)]),
      ...LOAN_COLUMNS.map(([key, label]) => [label, pdfValue(loan[key], key)])
    ];
    const pairedRows = [];
    for (let fieldIndex = 0; fieldIndex < fields.length; fieldIndex += 2) {
      pairedRows.push([
        fields[fieldIndex][0],
        fields[fieldIndex][1],
        fields[fieldIndex + 1]?.[0] || "",
        fields[fieldIndex + 1]?.[1] || ""
      ]);
    }

    autoTable(document, {
      startY: 23,
      head: [["Customer / Loan Field", "Details", "Customer / Loan Field", "Details"]],
      body: pairedRows,
      theme: "grid",
      margin: { left: 14, right: 14, top: 23, bottom: 14 },
      tableWidth: pageWidth - 28,
      styles: {
        font: "helvetica",
        fontSize: 7,
        cellPadding: 1.5,
        overflow: "linebreak",
        valign: "top",
        lineColor: [220, 228, 235],
        textColor: [51, 65, 85]
      },
      headStyles: { fillColor: [10, 65, 110], textColor: 255, fontStyle: "bold" },
      columnStyles: {
        0: { cellWidth: 42, fontStyle: "bold" },
        1: { cellWidth: (pageWidth - 112) / 2 },
        2: { cellWidth: 42, fontStyle: "bold" },
        3: { cellWidth: (pageWidth - 112) / 2 }
      },
      didDrawPage: () => {
        document.setFont("helvetica", "normal");
        document.setFontSize(8);
        document.setTextColor(100, 116, 139);
        document.text(
          `Loan ${loan.loan_number || index + 1}  |  Page ${document.internal.getCurrentPageInfo().pageNumber}`,
          pageWidth - 14,
          pageHeight - 6,
          { align: "right" }
        );
      }
    });
  });

  document.save("customer-loan-details.pdf");
}

export function downloadLoansExcel(loans, filters) {
  const exportedAt = new Date().toLocaleString("en-IN");
  downloadXlsx(buildLoanExportSheets(loans, { ...filters, exportedAt }), "customer-loan-details.xlsx");
}
