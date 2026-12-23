import type { ReviewRow } from "@/types/chair";
import type { ReviewField } from "../reviewer/form-schema";

/* "Export Excel" on Peer Review › Manage › Reviews, in the layout the owner gave (test.xlsx, sheet "Raw"): one row per paper, and for each of
   its reviewers a block of seven columns. Only submitted reviews are in it. The words of the evaluation and the confidence are the sheet's
   own (EasyChair's), with its space in front: " accept", " (high)". The confidential remarks column is always left blank, on purpose. */

export type Cell = string | number;
export interface ReviewSheet { header: string[]; rows: Cell[][]; reviewers: number }

/** The form's stars in the sheet's words, as the Dashboard names the scores (5 Strong accept … 1 Reject). */
const BY_SCORE = ["reject", "weak reject", "borderline paper", "accept", "strong accept"];
/** What a reviewer could choose where the form asks for a decision, in the sheet's words. */
const BY_DECISION: Record<string, string> = { "re-review": "borderline paper", revise: "borderline paper", revision: "borderline paper" };

const text = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

function evaluationOf(r: NonNullable<ReviewRow["review"]>, fields: ReviewField[]): string {
  const chosen = text(r.answers["f-decision"]).toLowerCase();
  if (chosen) return ` ${BY_DECISION[chosen] ?? chosen}`;
  const given = Number(r.answers["f-score"] ?? r.score ?? 0);
  if (!given) return "";
  // A form may score out of another number than 5.
  const max = r.answers["f-score"] != null ? fields.find((f) => f.id === "f-score")?.max ?? 5 : 5;
  const five = max === 5 ? given : 1 + ((given - 1) / (max - 1)) * 4;
  return ` ${BY_SCORE[Math.min(5, Math.max(1, Math.round(five))) - 1]}`;
}

function confidenceOf(r: NonNullable<ReviewRow["review"]>): string {
  const v = (text(r.answers["f-confidence"]) || text(r.confidence)).toLowerCase();
  return v ? ` (${v})` : "";
}

/** "Review of the submission"; without it (another form, or an older review) the review's other texts, never the remarks for the chair. */
function reviewText(r: NonNullable<ReviewRow["review"]>, fields: ReviewField[]): string {
  const main = text(r.answers["f-summary"]);
  if (main) return main;
  const others = fields.filter((f) => f.type === "long_text" && f.id !== "f-to-chair").map((f) => text(r.answers[f.id])).filter(Boolean);
  return others.join("\n\n") || text(r.answers["f-to-author"]) || text(r.commentsToAuthor);
}

/** First and last name as in the profile; from the full name when the profile has none. */
function nameOf(r: ReviewRow): [string, string] {
  const first = text(r.reviewerFirstName), last = text(r.reviewerLastName);
  if (first || last) return [first, last];
  if (r.reviewer.includes("@")) return ["", ""];
  const parts = r.reviewer.trim().split(/\s+/);
  return parts.length > 1 ? [parts.slice(0, -1).join(" "), parts[parts.length - 1]] : [parts[0] ?? "", ""];
}

export function reviewSheet(rows: ReviewRow[], fields: ReviewField[], paperNo: (id: string) => string): ReviewSheet {
  const papers = new Map<string, ReviewRow[]>();
  for (const r of rows) {
    if (r.state !== "done" || !r.review) continue;
    papers.set(r.paperDbId, [...(papers.get(r.paperDbId) ?? []), r]);
  }
  const reviewers = Math.max(1, ...[...papers.values()].map((l) => l.length));
  const header = ["Sr. No.", "Paper ID"];
  for (let i = 1; i <= reviewers; i++) header.push("First name:", "Last name:", "Email:", "Overall evaluation.", `Review ${i}`, "Reviewer's confidence.", "Confidential remarks for the program committee.");
  const body = [...papers.values()].map((list, i) => {
    const id = paperNo(list[0].paperId);
    const row: Cell[] = [i + 1, /^\d+$/.test(id) ? Number(id) : id];
    for (const r of list) row.push(...nameOf(r), text(r.reviewerEmail), evaluationOf(r.review!, fields), reviewText(r.review!, fields), confidenceOf(r.review!), "");
    while (row.length < header.length) row.push("");
    return row;
  });
  return { header, rows: body, reviewers };
}

// The file ----------------------------------------------------------------------------------------

/** The most a cell can hold in Excel. */
const CELL_MAX = 32767;
const xml = (s: string) => s.slice(0, CELL_MAX).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]|[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const column = (i: number): string => (i < 26 ? "" : column(Math.floor(i / 26) - 1)) + String.fromCharCode(65 + (i % 26));
const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const MAIN = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
/** Column widths of the owner's sheet: the first two, then a reviewer's seven. */
const WIDTHS = [18.6, 18.6], BLOCK = [18.6, 18.6, 27, 20, 78, 22.5, 45.5];

export async function reviewWorkbook(sheet: ReviewSheet): Promise<Blob> {
  const { default: JSZip } = await import("jszip");
  const strings = new Map<string, number>();
  let used = 0;
  const shared = (s: string) => { used++; const at = strings.get(s); if (at !== undefined) return at; strings.set(s, strings.size); return strings.size - 1; };
  // Styles: 1 = Times New Roman 12, centred; 2 = the review texts, Calibri 10 at the top left. Both with thin borders, as in the sheet.
  const row = (cells: Cell[], n: number) => `<row r="${n}" ht="15.75" customHeight="1">${cells.map((v, i) => {
    const at = `${column(i)}${n}`, style = i > 1 && (i - 2) % 7 === 4 && n > 1 ? 2 : 1;
    return v === "" ? `<c r="${at}" s="${style}"/>` : typeof v === "number" ? `<c r="${at}" s="${style}"><v>${v}</v></c>` : `<c r="${at}" s="${style}" t="s"><v>${shared(v)}</v></c>`;
  }).join("")}</row>`;
  const data = [sheet.header, ...sheet.rows].map((r, i) => row(r, i + 1)).join("");
  const widths = [...WIDTHS, ...Array.from({ length: sheet.reviewers }, () => BLOCK).flat()];
  const side = (s: string) => `<${s} style="thin"><color auto="1"/></${s}>`;

  const zip = new JSZip();
  zip.file("[Content_Types].xml", `${HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/></Types>`);
  zip.file("_rels/.rels", `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
  zip.file("xl/workbook.xml", `${HEAD}<workbook xmlns="${MAIN}" xmlns:r="${REL}"><sheets><sheet name="Raw" sheetId="1" r:id="rId1"/></sheets></workbook>`);
  zip.file("xl/_rels/workbook.xml.rels", `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${REL}/styles" Target="styles.xml"/><Relationship Id="rId3" Type="${REL}/sharedStrings" Target="sharedStrings.xml"/></Relationships>`);
  zip.file("xl/worksheets/sheet1.xml", `${HEAD}<worksheet xmlns="${MAIN}"><dimension ref="A1:${column(sheet.header.length - 1)}${sheet.rows.length + 1}"/><sheetViews><sheetView workbookViewId="0"/></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("")}</cols><sheetData>${data}</sheetData></worksheet>`);
  zip.file("xl/styles.xml", `${HEAD}<styleSheet xmlns="${MAIN}"><fonts count="3"><font><sz val="11"/><name val="Calibri"/><family val="2"/></font><font><sz val="12"/><name val="Times New Roman"/><family val="1"/></font><font><sz val="10"/><name val="Calibri"/><family val="2"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border>${["left", "right", "top", "bottom"].map(side).join("")}<diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf><xf numFmtId="0" fontId="2" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="top"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`);
  zip.file("xl/sharedStrings.xml", `${HEAD}<sst xmlns="${MAIN}" count="${used}" uniqueCount="${strings.size}">${[...strings.keys()].map((s) => `<si><t xml:space="preserve">${xml(s)}</t></si>`).join("")}</sst>`);
  return zip.generateAsync({ type: "blob", compression: "DEFLATE", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}
