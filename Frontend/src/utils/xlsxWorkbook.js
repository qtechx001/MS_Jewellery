import { strToU8, unzipSync, zipSync } from "fflate";

function escapeXml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll("\"", "&quot;")
    .replaceAll("'", "&apos;");
}

function columnName(index) {
  let number = index + 1;
  let name = "";
  while (number > 0) {
    const remainder = (number - 1) % 26;
    name = String.fromCharCode(65 + remainder) + name;
    number = Math.floor((number - 1) / 26);
  }
  return name;
}

function worksheetXml(sheet) {
  const rows = sheet.rows;
  const headerRows = new Set(sheet.headerRows || []);
  const titleRows = new Set(sheet.titleRows || []);
  const rowXml = rows.map((row, rowIndex) => {
    const rowNumber = rowIndex + 1;
    const rowStyle = titleRows.has(rowNumber) ? 2 : headerRows.has(rowNumber) ? 1 : null;
    const rowHeight = titleRows.has(rowNumber) ? ' ht="26" customHeight="1"' : headerRows.has(rowNumber) ? ' ht="22" customHeight="1"' : "";
    const cells = row.map((value, columnIndex) => {
      if (value == null || value === "") return "";
      const reference = `${columnName(columnIndex)}${rowNumber}`;
      const style = rowStyle ?? (sheet.labelColumn && columnIndex === 0 ? 3 : null);
      const styleAttribute = style == null ? "" : ` s="${style}"`;
      if (typeof value === "number" && Number.isFinite(value)) {
        return `<c r="${reference}"${styleAttribute}><v>${value}</v></c>`;
      }
      return `<c r="${reference}" t="inlineStr"${styleAttribute}><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`;
    }).join("");
    return `<row r="${rowNumber}"${rowHeight}>${cells}</row>`;
  }).join("");
  const columns = sheet.columnWidths?.length
    ? `<cols>${sheet.columnWidths.map((width, index) => `<col min="${index + 1}" max="${index + 1}" width="${width}" customWidth="1"/>`).join("")}</cols>`
    : "";
  const freezeRows = Number(sheet.freezeRows) || 0;
  const views = freezeRows
    ? `<sheetViews><sheetView workbookViewId="0"><pane ySplit="${freezeRows}" topLeftCell="A${freezeRows + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>`
    : "";
  const autoFilter = sheet.autoFilter && rows.length > 0 && rows[0].length > 0
    ? `<autoFilter ref="A${sheet.autoFilter.headerRow || 1}:${columnName(rows[0].length - 1)}${rows.length}"/>`
    : "";
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${views}${columns}<sheetData>${rowXml}</sheetData>${autoFilter}</worksheet>`;
}

export function downloadXlsx(sheets, filename) {
  const sheetDefinitions = sheets.map((sheet, index) => (
    `<sheet name="${escapeXml(sheet.name)}" sheetId="${index + 1}" r:id="rId${index + 1}"/>`
  )).join("");
  const relationships = sheets.map((_, index) => (
    `<Relationship Id="rId${index + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${index + 1}.xml"/>`
  )).join("") + `<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>`;
  const overrides = sheets.map((_, index) => (
    `<Override PartName="/xl/worksheets/sheet${index + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
  )).join("") + `<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>`;
  const files = {
    "[Content_Types].xml": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${overrides}</Types>`),
    "_rels/.rels": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`),
    "xl/workbook.xml": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheetDefinitions}</sheets></workbook>`),
    "xl/_rels/workbook.xml.rels": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${relationships}</Relationships>`),
    "xl/styles.xml": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="0"/><fonts count="4"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="16"/><color rgb="FF0A416E"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FF0A416E"/><name val="Calibri"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0A416E"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFEAF3F8"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FFD7E1E8"/></left><right style="thin"><color rgb="FFD7E1E8"/></right><top style="thin"><color rgb="FFD7E1E8"/></top><bottom style="thin"><color rgb="FFD7E1E8"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="1" applyFont="1" applyFill="1" applyBorder="1"/><xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="0" fontId="3" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`)
  };
  sheets.forEach((sheet, index) => {
    files[`xl/worksheets/sheet${index + 1}.xml`] = strToU8(worksheetXml(sheet));
  });
  const bytes = zipSync(files, { level: 6 });
  const url = URL.createObjectURL(new Blob([bytes], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function parseXml(xml, label) {
  const parsed = new DOMParser().parseFromString(xml, "application/xml");
  if (parsed.getElementsByTagName("parsererror").length) {
    throw new Error(`The Excel file has invalid ${label} data.`);
  }
  return parsed;
}

function normalizeZipPath(path) {
  const segments = [];
  for (const segment of path.split("/")) {
    if (!segment || segment === ".") continue;
    if (segment === "..") segments.pop();
    else segments.push(segment);
  }
  return segments.join("/");
}

function columnIndex(reference) {
  const letters = reference.match(/^[A-Z]+/i)?.[0]?.toUpperCase();
  if (!letters) return -1;
  return [...letters].reduce((index, letter) => index * 26 + letter.charCodeAt(0) - 64, 0) - 1;
}

export function readXlsxRows(bytes, sheetName) {
  const files = unzipSync(bytes);
  const decoder = new TextDecoder();
  const readFile = (path) => {
    const file = files[path];
    if (!file) throw new Error("The Excel workbook is missing required worksheet data.");
    return decoder.decode(file);
  };
  const workbook = parseXml(readFile("xl/workbook.xml"), "workbook");
  const relationships = parseXml(readFile("xl/_rels/workbook.xml.rels"), "workbook relationship");
  const sheets = [...workbook.getElementsByTagNameNS("*", "sheet")];
  const selectedSheet = (sheetName
    ? sheets.find((sheet) => sheet.getAttribute("name") === sheetName)
    : null) || sheets[0];
  if (!selectedSheet) throw new Error("The workbook does not contain any worksheets.");

  const relationshipId = selectedSheet.getAttributeNS(
    "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
    "id"
  ) || selectedSheet.getAttribute("r:id");
  const relation = [...relationships.getElementsByTagNameNS("*", "Relationship")]
    .find((item) => item.getAttribute("Id") === relationshipId);
  if (!relation) throw new Error("The Excel worksheet reference is invalid.");

  const target = relation.getAttribute("Target");
  const worksheetPath = normalizeZipPath(target.startsWith("/")
    ? target.slice(1)
    : target.startsWith("xl/") ? target : `xl/${target}`);
  const worksheet = parseXml(readFile(worksheetPath), "worksheet");
  const sharedStrings = files["xl/sharedStrings.xml"]
    ? [...parseXml(readFile("xl/sharedStrings.xml"), "shared strings")
      .getElementsByTagNameNS("*", "si")]
      .map((item) => item.textContent || "")
    : [];

  return [...worksheet.getElementsByTagNameNS("*", "row")].map((row) => {
    const values = [];
    for (const cell of row.getElementsByTagNameNS("*", "c")) {
      const index = columnIndex(cell.getAttribute("r"));
      if (index < 0) continue;
      const type = cell.getAttribute("t");
      const value = type === "inlineStr"
        ? cell.getElementsByTagNameNS("*", "is")[0]?.textContent || ""
        : cell.getElementsByTagNameNS("*", "v")[0]?.textContent || "";
      values[index] = type === "s" ? sharedStrings[Number(value)] || "" : value;
    }
    return values;
  });
}
