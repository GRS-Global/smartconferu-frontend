import { CATEGORY_LABELS, METHOD_LABELS, type AuthorRow } from "@/types/registration";
import { PAYMENT_LABELS } from "@/types/chair";
import type { TableData } from "@/features/certificates/bulk/table-file";

/* The registration import sheet: its columns (the same headers in the template the chair downloads and in the file they upload), the
   template filled with every author of every accepted paper and what is recorded for them, an Excel (.xlsx) writer for it, and the reading
   of an uploaded sheet back into rows for the server's check. An author whose Payment cell is empty is left out of the import, so an
   untouched template changes nothing. */

export interface Column { key: string; header: string; help: string; example: string }

export const COLUMNS: Column[] = [
  { key: "paperId", header: "Paper ID", help: "The paper, as the table shows it (e.g. ICAI-12). Keep it as it is.", example: "ICAI-12" },
  { key: "category", header: "Category", help: "Author (keep it for paper authors).", example: "Author" },
  { key: "name", header: "Name", help: "The author's name. Leave empty to keep the one on the paper.", example: "Asha Rao" },
  { key: "email", header: "Email", help: "The author's email: this is how the row finds the author. Keep it as it is.", example: "asha@uni.edu" },
  { key: "affiliation", header: "Affiliation", help: "Optional.", example: "IIT Delhi" },
  { key: "country", header: "Country", help: "Optional.", example: "India" },
  { key: "attendance", header: "Attends", help: "Physical or Virtual. Empty: not known yet.", example: "Physical" },
  { key: "registered", header: "Registered", help: "Yes or No.", example: "Yes" },
  { key: "registeredOn", header: "Registered on", help: "The registration date, YYYY-MM-DD or DD/MM/YYYY. Empty: today.", example: "2026-12-01" },
  { key: "payment", header: "Payment", help: "Paid, Not paid or Waived. Leave empty to skip this author.", example: "Paid" },
  { key: "amount", header: "Fee", help: "The fee before tax, e.g. 200 (for Paid).", example: "200" },
  { key: "currency", header: "Currency", help: "A 3-letter code, e.g. USD, INR, EUR.", example: "USD" },
  { key: "taxes", header: "Taxes", help: "Each tax as name and percent, separated by ; (e.g. GST 18%; VAT 5%). Empty: no tax.", example: "GST 18%" },
  { key: "method", header: "Method", help: "Online or Offline.", example: "Online" },
  { key: "paidOn", header: "Paid on", help: "The payment date, YYYY-MM-DD or DD/MM/YYYY.", example: "2026-12-01" },
  { key: "transactionRef", header: "Reference", help: "Optional: the transaction or cheque number.", example: "TXN 88213" },
  { key: "payerName", header: "Payer name", help: "Optional: the name on the receipt when someone else paid.", example: "" },
  { key: "note", header: "Note", help: "Optional: a note for the chairs.", example: "" },
];

const taxText = (taxes: Array<{ name: string; rate: number }>) => taxes.map((t) => `${t.name} ${t.rate}%`).join("; ");

/** One line per author of every accepted paper, with what is recorded for them (an author with nothing recorded has an empty Payment). */
export function templateRows(rows: AuthorRow[]): string[][] {
  return rows.map((r) => {
    const rec = r.record;
    const values: Record<string, string> = {
      paperId: r.paperId,
      category: CATEGORY_LABELS.author,
      name: rec?.name || r.name,
      email: rec?.email || r.email,
      affiliation: rec?.affiliation ?? r.affiliation ?? "",
      country: rec?.country ?? r.country ?? "",
      attendance: rec?.attendance === "physical" ? "Physical" : rec?.attendance === "virtual" ? "Virtual" : "",
      registered: rec ? (rec.registered ? "Yes" : "No") : "",
      registeredOn: rec?.registeredOn ?? "",
      payment: rec ? PAYMENT_LABELS[rec.payment] : "",
      amount: rec?.amount != null ? String(rec.amount) : "",
      currency: rec?.currency ?? "",
      taxes: rec ? taxText(rec.taxes) : "",
      method: rec?.method ? METHOD_LABELS[rec.method] : "",
      paidOn: rec?.paidOn ?? "",
      transactionRef: rec?.transactionRef ?? "",
      payerName: rec?.payerName ?? "",
      note: rec?.note ?? "",
    };
    return COLUMNS.map((c) => values[c.key] ?? "");
  });
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const BY_HEADER = new Map<string, string>(COLUMNS.flatMap((c) => [[norm(c.header), c.key], [norm(c.key), c.key]]));
// Older or hand-made sheets.
for (const [alias, key] of [["amount", "amount"], ["attendance", "attendance"], ["tax", "taxes"], ["paymentdate", "paidOn"], ["transactionref", "transactionRef"], ["paymentmethod", "method"], ["registrationdate", "registeredOn"]] as const) BY_HEADER.set(alias, key);

export interface ReadSheet {
  /** Rows for the server: the sheet's line number (`row`) and a value per known column. */
  rows: Array<Record<string, string | number>>;
  /** Authors left out because their Payment cell is empty. */
  skipped: number;
  /** Headers of the file that aren't import columns (ignored). */
  unknown: string[];
  /** Columns the import needs that the file doesn't have. */
  missing: string[];
}

/** An uploaded sheet back into rows: headers matched to the import columns (any order, any case); empty-Payment rows left out. */
export function readSheet(table: TableData): ReadSheet {
  const keys = table.headers.map((h) => BY_HEADER.get(norm(h)) ?? null);
  const unknown = table.headers.filter((h, i) => h.trim() && !keys[i]);
  const missing = ["paperId", "email", "payment"].filter((k) => !keys.includes(k)).map((k) => COLUMNS.find((c) => c.key === k)!.header);
  const rows: ReadSheet["rows"] = [];
  let skipped = 0;
  table.rows.forEach((cells, i) => {
    const row: Record<string, string | number> = { row: i + 2 };
    keys.forEach((k, j) => { if (k) row[k] = (cells[j] ?? "").trim(); });
    if (!row.payment) { skipped += 1; return; }
    rows.push(row);
  });
  return { rows, skipped, unknown, missing };
}

/* ---- A small .xlsx writer: every cell is text (so Excel keeps dates and paper IDs as typed), the header bold and frozen. ---- */

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");
const colName = (i: number) => { let s = ""; for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s; return s; };

function sheetXml(rows: string[][], widths: number[], freeze: boolean): string {
  const cols = widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" style="2" customWidth="1"/>`).join("");
  const body = rows.map((r, ri) => `<row r="${ri + 1}">${r.map((v, ci) => `<c r="${colName(ci)}${ri + 1}" t="inlineStr" s="${ri === 0 ? 1 : 2}"><is><t xml:space="preserve">${esc(v)}</t></is></c>`).join("")}</row>`).join("");
  const pane = freeze ? `<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>` : "";
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${pane}<cols>${cols}</cols><sheetData>${body}</sheetData></worksheet>`;
}

/** The template as an Excel file: sheet 1 the authors, sheet 2 how to fill each column. */
export async function templateXlsx(rows: string[][]): Promise<Blob> {
  const { default: JSZip } = await import("jszip");
  const zip = new JSZip();
  const headers = COLUMNS.map((c) => c.header);
  const widths = COLUMNS.map((c, i) => Math.min(40, Math.max(c.header.length + 4, ...rows.slice(0, 200).map((r) => (r[i] ?? "").length + 2))));
  const help = [["Column", "What to put", "Example"], ...COLUMNS.map((c) => [c.header, c.help, c.example])];
  zip.file("[Content_Types].xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`);
  zip.file("_rels/.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
  zip.file("xl/workbook.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Registrations" sheetId="1" r:id="rId1"/><sheet name="How to fill" sheetId="2" r:id="rId2"/></sheets></workbook>`);
  zip.file("xl/_rels/workbook.xml.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`);
  zip.file("xl/styles.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1E3A5F"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="3"><xf/><xf numFmtId="49" fontId="1" fillId="2" applyFont="1" applyFill="1" applyNumberFormat="1"/><xf numFmtId="49" applyNumberFormat="1"/></cellXfs></styleSheet>`);
  zip.file("xl/worksheets/sheet1.xml", sheetXml([headers, ...rows], widths, true));
  zip.file("xl/worksheets/sheet2.xml", sheetXml(help, [18, 90, 18], true));
  return zip.generateAsync({ type: "blob", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}
