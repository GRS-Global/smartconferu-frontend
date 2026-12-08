import { A4_SPEC, type PaperSpec } from "@/features/certificates/paper";
import { newId, pageSize, shapeEl, textEl, type FontKey, type StudioDoc, type StudioElement } from "@/features/certificates/studio/model";
import type { Orientation } from "@/features/certificates/data";

/* The built-in payment-receipt templates: starting layouts in the design studio (the same documents certificates use), so the chair
   can move, restyle, add or remove anything. Text uses the receipt fields ({{receiptNo}}, {{amount}}…, receipt-fields.ts) and pictures
   use slots (the payment's signature, the organiser and conference logos), filled in for each receipt. A receipt is for a conference
   registration fee: no products or quantities. Each has a tax line ({{taxSummary}}) printed only on receipts with tax (showWhen "hasTax").

   Layouts are drawn on A5 landscape (1000 × 705 base pixels) in fractions of the page, so they follow any paper the chair picks. */

export const A5_SPEC: PaperSpec = { key: "a5", w: 148, h: 210 };
export const DEFAULT_RECEIPT_PAPER = A5_SPEC;
export const DEFAULT_RECEIPT_ORIENTATION: Orientation = "landscape";

export interface ReceiptTemplate {
  key: string;
  name: string;
  blurb: string;
  build(paper?: PaperSpec, orientation?: Orientation): StudioDoc;
}

/* ---- drawing helpers: positions in fractions of the page, sizes in pixels of the A5 layout (scaled with the page) ---- */
interface Pen {
  w: number; h: number;
  /** Text: x, y, width as fractions; size in layout pixels. */
  t(name: string, x: number, y: number, w: number, text: string, o?: Partial<StudioElement> & { size?: number; lines?: number }): StudioElement;
  /** A rectangle (fill / border) in fractions. */
  r(name: string, x: number, y: number, w: number, h: number, o?: Partial<StudioElement>): StudioElement;
  /** A picture slot (or a fixed picture) in fractions. */
  p(name: string, src: string, x: number, y: number, w: number, h: number): StudioElement;
  /** A size in layout pixels, scaled to the page. */
  s(px: number): number;
}
function pen(paper: PaperSpec, orientation: Orientation): Pen {
  const { w, h } = pageSize(orientation, paper);
  const k = Math.min(w / 1000, h / 705);
  const X = (f: number) => Math.round(f * w), Y = (f: number) => Math.round(f * h), s = (px: number) => Math.max(1, Math.round(px * k));
  return {
    w, h, s,
    t: (name, x, y, ww, text, o = {}) => {
      const { size = 16, lines = 1, ...rest } = o;
      const sz = s(size);
      return textEl({ name, x: X(x), y: Y(y), w: X(ww), text, size: sz, font: "sans", color: "#0F172A", align: "left", lineHeight: 1.3, h: Math.round(sz * 1.35 * lines), ...rest });
    },
    r: (name, x, y, ww, hh, o = {}) => shapeEl({ name, x: X(x), y: Y(y), w: Math.max(1, X(ww)), h: Math.max(1, Y(hh)), ...o }),
    p: (name, src, x, y, ww, hh) => ({ id: newId("i"), type: "image", name, x: X(x), y: Y(y), w: X(ww), h: Y(hh), rotation: 0, opacity: 1, src, fit: "contain" }),
  };
}
const doc = (paper: PaperSpec, orientation: Orientation, background: string, elements: StudioElement[]): StudioDoc =>
  ({ version: 2, orientation, background: { kind: "color", color: background }, elements, paper });

const INK = "#0F172A", MUTED = "#475569", FAINT = "#94A3B8";
const SIG = "slot:signature", ORG_LOGO = "slot:organiserLogo", CONF_LOGO = "slot:conferenceLogo";

/** The tax line: the fee, each tax and the tax number, printed only on a receipt with tax. */
function tax(d: Pen, x: number, y: number, w: number, o: Partial<StudioElement> & { size?: number; lines?: number } = {}): StudioElement {
  return { ...d.t("Tax", x, y, w, "{{taxSummary}}", { size: 11, color: MUTED, lines: 2, ...o }), showWhen: "hasTax" };
}

/** The signature block: the picture, "Authorized Signature" and the signatory, centred in a column. */
function signature(d: Pen, x: number, y: number, w: number, ink = INK, font: FontKey = "sans"): StudioElement[] {
  const g = newId("g");
  return [
    { ...d.p("Signature", SIG, x, y, w, 0.1), groupId: g },
    { ...d.r("Signature line", x, y + 0.105, w, 0.0015, { fill: ink }), groupId: g },
    { ...d.t("Signature label", x, y + 0.115, w, "Authorized Signature", { size: 12, weight: 700, align: "center", color: ink, font }), groupId: g },
    { ...d.t("Signatory", x, y + 0.145, w, "{{signatoryName}}\n{{signatoryTitle}}", { size: 10, align: "center", color: MUTED, lines: 2, font }), groupId: g },
  ];
}

/* ---------------------------------------------------------------- the templates */

const classic: ReceiptTemplate = {
  key: "classic", name: "Classic", blurb: "The conference's paper receipt: boxed number and date, amount box, conference band.",
  build(paper = A5_SPEC, o = "landscape") {
    const d = pen(paper, o);
    return doc(paper, o, "#FFFFFF", [
      d.r("Border", 0.025, 0.035, 0.95, 0.93, { stroke: INK, strokeWidth: d.s(2) }),
      d.p("Organiser logo", ORG_LOGO, 0.06, 0.07, 0.34, 0.11),
      d.r("Organiser plate", 0.6, 0.09, 0.35, 0.07, { fill: INK, radius: d.s(18) }),
      d.t("Organiser name", 0.6, 0.1, 0.35, "{{organiserName}}", { size: 21, weight: 700, color: "#FFFFFF", align: "center", font: "display", upper: true, autoFit: true }),
      d.r("Receipt no label", 0.06, 0.235, 0.12, 0.07, { fill: INK }),
      d.t("Receipt no label text", 0.06, 0.25, 0.12, "Receipt No :", { size: 16, color: "#FFFFFF", align: "center" }),
      d.r("Receipt no box", 0.18, 0.235, 0.14, 0.07, { stroke: INK, strokeWidth: d.s(1.5) }),
      d.t("Receipt no", 0.18, 0.25, 0.14, "{{receiptNo}}", { size: 16, align: "center" }),
      d.t("Title", 0.36, 0.235, 0.28, "RECEIPT", { size: 32, weight: 800, align: "center", letterSpacing: d.s(1) }),
      d.r("Date label", 0.68, 0.235, 0.1, 0.07, { fill: INK }),
      d.t("Date label text", 0.68, 0.25, 0.1, "Date :", { size: 16, color: "#FFFFFF", align: "center" }),
      d.r("Date box", 0.78, 0.235, 0.16, 0.07, { stroke: INK, strokeWidth: d.s(1.5) }),
      d.t("Date", 0.78, 0.25, 0.16, "{{receiptDate}}", { size: 16, align: "center" }),
      d.t("Sum", 0.06, 0.37, 0.88, "Received with thanks the sum of {{currency}}: {{amountInWords}}", { size: 17, weight: 600 }),
      d.t("Mode", 0.06, 0.435, 0.88, "Mode of Payment : {{paymentMode}}", { size: 17, weight: 600 }),
      d.t("Reference", 0.06, 0.5, 0.88, "{{refLabel}} : {{referenceNo}}", { size: 17, weight: 600 }),
      d.t("Received from", 0.06, 0.565, 0.88, "M/S : {{receivedFrom}}", { size: 17, weight: 600, upper: true }),
      d.t("Paper", 0.06, 0.625, 0.88, "Paper {{paperId}}: {{paperTitle}}", { size: 12, color: MUTED }),
      d.r("Currency label", 0.06, 0.69, 0.13, 0.065, { fill: INK }),
      d.t("Currency", 0.06, 0.703, 0.13, "{{currency}}", { size: 18, weight: 800, color: "#FFFFFF", align: "center" }),
      d.r("Amount box", 0.19, 0.69, 0.2, 0.065, { stroke: INK, strokeWidth: d.s(1.5) }),
      d.t("Amount", 0.19, 0.703, 0.2, "{{amount}}", { size: 18, weight: 800, align: "center" }),
      tax(d, 0.41, 0.695, 0.53),
      d.r("Conference band", 0.045, 0.785, 0.91, 0.16, { fill: "#F4F5F7" }),
      d.p("Conference logo", CONF_LOGO, 0.06, 0.8, 0.1, 0.13),
      d.t("Conference abbreviation", 0.17, 0.82, 0.16, "{{conferenceAcronym}}", { size: 24, weight: 800, color: "#1E2B4A", autoFit: true }),
      d.t("Conference name", 0.34, 0.805, 0.3, "{{conferenceName}}", { size: 13, weight: 700, color: "#1E2B4A", lines: 3 }),
      d.r("Dates plate", 0.655, 0.82, 0.17, 0.045, { fill: INK }),
      d.t("Dates", 0.655, 0.828, 0.17, "{{conferenceDates}}", { size: 10, weight: 700, color: "#FFFFFF", align: "center", autoFit: true }),
      d.t("Place", 0.655, 0.88, 0.17, "{{conferencePlace}}", { size: 11, color: "#1E2B4A", align: "center", upper: true }),
      d.r("Band divider", 0.835, 0.8, 0.002, 0.13, { fill: INK }),
      d.p("Signature", SIG, 0.845, 0.795, 0.1, 0.09),
      d.t("Signature label", 0.84, 0.895, 0.11, "Authorized Signature", { size: 10, weight: 700, align: "center" }),
    ]);
  },
};

const modern: ReceiptTemplate = {
  key: "modern", name: "Modern", blurb: "A blue header bar, information cards and a highlighted amount.",
  build(paper = A5_SPEC, o = "landscape") {
    const d = pen(paper, o), A = "#1D4ED8";
    const card = (n: string, x: number, label: string, value: string) => [
      d.r(`${n} card`, x, 0.47, 0.28, 0.12, { fill: "#F1F5F9", radius: d.s(10) }),
      d.t(`${n} label`, x + 0.015, 0.485, 0.25, label, { size: 10, weight: 700, color: MUTED, upper: true, letterSpacing: d.s(1) }),
      d.t(n, x + 0.015, 0.525, 0.25, value, { size: 15, weight: 700, autoFit: true }),
    ];
    return doc(paper, o, "#FFFFFF", [
      d.r("Header", 0, 0, 1, 0.2, { fill: A }),
      d.r("Logo plate", 0.04, 0.035, 0.09, 0.13, { fill: "#FFFFFF", radius: d.s(10) }),
      d.p("Conference logo", CONF_LOGO, 0.045, 0.045, 0.08, 0.11),
      d.t("Conference abbreviation", 0.15, 0.04, 0.5, "{{conferenceAcronym}}", { size: 22, weight: 800, color: "#FFFFFF" }),
      d.t("Conference name", 0.15, 0.095, 0.5, "{{conferenceName}}", { size: 12, color: "#DBEAFE", lines: 2 }),
      d.t("Title", 0.6, 0.04, 0.36, "RECEIPT", { size: 28, weight: 800, color: "#FFFFFF", align: "right", letterSpacing: d.s(4) }),
      d.t("Number and date", 0.6, 0.12, 0.36, "No. {{receiptNo}}  ·  {{receiptDate}}", { size: 13, color: "#DBEAFE", align: "right" }),
      d.t("Received from label", 0.05, 0.26, 0.6, "Received with thanks from", { size: 12, color: MUTED }),
      d.t("Received from", 0.05, 0.3, 0.6, "{{receivedFrom}}", { size: 24, weight: 800, autoFit: true }),
      d.t("Paper", 0.05, 0.37, 0.9, "{{registrationType}} · Paper {{paperId}}: {{paperTitle}}", { size: 12, color: MUTED }),
      ...card("Mode", 0.05, "Mode of payment", "{{paymentMode}}"),
      ...card("Reference", 0.36, "{{refLabel}}", "{{referenceNo}}"),
      ...card("Conference", 0.67, "Conference", "{{conferenceDates}}"),
      d.r("Amount card", 0.05, 0.63, 0.9, 0.13, { stroke: A, strokeWidth: d.s(2), radius: d.s(14) }),
      d.t("Amount label", 0.075, 0.65, 0.55, "Amount received ({{currency}})", { size: 10, weight: 700, color: MUTED, upper: true, letterSpacing: d.s(1) }),
      d.t("Amount in words", 0.075, 0.69, 0.55, "{{amountInWords}} only", { size: 14 }),
      d.t("Amount", 0.6, 0.66, 0.33, "{{amount}}", { size: 30, weight: 800, color: A, align: "right", autoFit: true }),
      tax(d, 0.075, 0.722, 0.55, { size: 10, lines: 1 }),
      d.p("Organiser logo", ORG_LOGO, 0.05, 0.82, 0.2, 0.1),
      d.t("Issued by", 0.26, 0.86, 0.4, "Issued by {{organiserName}}", { size: 12, color: MUTED }),
      ...signature(d, 0.74, 0.76, 0.2),
    ]);
  },
};

const minimal: ReceiptTemplate = {
  key: "minimal", name: "Minimal", blurb: "Plain rows of label and value with fine lines. Quiet and print-friendly.",
  build(paper = A5_SPEC, o = "landscape") {
    const d = pen(paper, o);
    const rows: Array<[string, string]> = [["Receipt no.", "{{receiptNo}}"], ["Date", "{{receiptDate}}"], ["Received from (M/S)", "{{receivedFrom}}"], ["Paper", "{{paperId}} · {{paperTitle}}"], ["Mode of payment", "{{paymentMode}}"], ["{{refLabel}}", "{{referenceNo}}"], ["Sum of {{currency}}", "{{amountInWords}}"]];
    return doc(paper, o, "#FFFFFF", [
      d.r("Border", 0.02, 0.03, 0.96, 0.94, { stroke: "#CBD5E1", strokeWidth: d.s(1) }),
      d.t("Kicker", 0.06, 0.07, 0.5, "PAYMENT RECEIPT", { size: 12, color: MUTED, letterSpacing: d.s(4) }),
      d.t("Conference abbreviation", 0.06, 0.11, 0.6, "{{conferenceAcronym}}", { size: 22, weight: 800 }),
      d.t("Conference name", 0.06, 0.165, 0.6, "{{conferenceName}}", { size: 12, color: MUTED }),
      d.p("Organiser logo", ORG_LOGO, 0.74, 0.07, 0.2, 0.09),
      d.t("Organiser name", 0.6, 0.17, 0.34, "{{organiserName}}", { size: 11, color: MUTED, align: "right" }),
      ...rows.flatMap(([label, value], i) => {
        const y = 0.27 + i * 0.065;
        return [
          d.t(`${label} label`, 0.06, y, 0.25, label, { size: 13, color: MUTED }),
          d.t(`${label} value`, 0.32, y, 0.62, value, { size: 14, weight: 600, autoFit: true }),
          d.r(`${label} rule`, 0.06, y + 0.05, 0.88, 0.0015, { fill: "#E2E8F0" }),
        ];
      }),
      d.t("Amount", 0.06, 0.8, 0.5, "{{currency}} {{amount}}", { size: 28, weight: 800 }),
      tax(d, 0.06, 0.74, 0.6, { lines: 1 }),
      ...signature(d, 0.72, 0.74, 0.22),
    ]);
  },
};

const corporate: ReceiptTemplate = {
  key: "corporate", name: "Corporate", blurb: "Black and white, formal, two columns and a boxed total. Ideal for printing.",
  build(paper = A5_SPEC, o = "landscape") {
    const d = pen(paper, o);
    const pair = (n: string, x: number, y: number, label: string, value: string) => [
      d.t(`${n} label`, x, y, 0.4, label, { size: 10, weight: 700, color: MUTED, upper: true, letterSpacing: d.s(1) }),
      d.t(n, x, y + 0.035, 0.4, value, { size: 15, weight: 600, autoFit: true }),
    ];
    return doc(paper, o, "#FFFFFF", [
      d.r("Top rule", 0.05, 0.06, 0.9, 0.012, { fill: INK }),
      d.p("Organiser logo", ORG_LOGO, 0.05, 0.1, 0.22, 0.1),
      d.t("Organiser name", 0.05, 0.21, 0.45, "{{organiserName}}", { size: 13, weight: 700 }),
      d.t("Title", 0.5, 0.1, 0.45, "PAYMENT RECEIPT", { size: 26, weight: 800, align: "right", letterSpacing: d.s(2) }),
      d.t("Number", 0.5, 0.16, 0.45, "No. {{receiptNo}}", { size: 14, align: "right", color: MUTED }),
      d.t("Date", 0.5, 0.2, 0.45, "Date: {{receiptDate}}", { size: 14, align: "right", color: MUTED }),
      d.r("Rule", 0.05, 0.27, 0.9, 0.002, { fill: INK }),
      ...pair("Received from", 0.05, 0.31, "Received from (M/S)", "{{receivedFrom}}"),
      ...pair("Registration", 0.55, 0.31, "Registration", "{{registrationType}} · {{paperId}}"),
      ...pair("Mode", 0.05, 0.42, "Mode of payment", "{{paymentMode}}"),
      ...pair("Reference", 0.55, 0.42, "{{refLabel}}", "{{referenceNo}}"),
      ...pair("Conference", 0.05, 0.53, "Conference", "{{conferenceAcronym}} · {{conferenceDates}}"),
      ...pair("Place", 0.55, 0.53, "Venue", "{{conferencePlace}}"),
      d.r("Total box", 0.05, 0.66, 0.6, 0.12, { stroke: INK, strokeWidth: d.s(2) }),
      d.t("Total label", 0.07, 0.68, 0.3, "TOTAL RECEIVED", { size: 11, weight: 800, letterSpacing: d.s(1.5) }),
      d.t("Amount in words", 0.07, 0.72, 0.56, "{{amountInWords}} only", { size: 12, color: MUTED }),
      d.t("Amount", 0.35, 0.675, 0.28, "{{amount}}", { size: 26, weight: 800, align: "right", autoFit: true }),
      tax(d, 0.07, 0.75, 0.56, { size: 10, lines: 1 }),
      ...signature(d, 0.72, 0.64, 0.23),
      d.r("Bottom rule", 0.05, 0.92, 0.9, 0.004, { fill: INK }),
      d.t("Footer", 0.05, 0.93, 0.9, "{{conferenceName}}", { size: 10, color: MUTED, align: "center" }),
    ]);
  },
};

const elegant: ReceiptTemplate = {
  key: "elegant", name: "Elegant", blurb: "Ivory paper, a gold double frame and serif lettering.",
  build(paper = A5_SPEC, o = "landscape") {
    const d = pen(paper, o), G = "#B08D3C", BROWN = "#3F2D16";
    const serif = { font: "serif" as FontKey };
    return doc(paper, o, "#FFFDF7", [
      d.r("Outer frame", 0.02, 0.03, 0.96, 0.94, { stroke: G, strokeWidth: d.s(3) }),
      d.r("Inner frame", 0.035, 0.05, 0.93, 0.9, { stroke: G, strokeWidth: d.s(1) }),
      d.p("Conference logo", CONF_LOGO, 0.45, 0.08, 0.1, 0.11),
      d.t("Conference name", 0.1, 0.2, 0.8, "{{conferenceName}}", { size: 18, weight: 600, color: BROWN, align: "center", ...serif, lines: 2 }),
      d.t("Title", 0.1, 0.3, 0.8, "Payment Receipt", { size: 34, italic: true, color: G, align: "center", ...serif }),
      d.r("Ornament", 0.46, 0.39, 0.08, 0.003, { fill: G }),
      d.t("Body", 0.1, 0.43, 0.8, "Received with thanks from {{receivedFrom}}\nthe sum of {{currency}} {{amountInWords}} ({{amount}})\nby {{paymentMode}}, reference {{referenceNo}}.", { size: 17, color: BROWN, align: "center", ...serif, lines: 3, lineHeight: 1.5 }),
      d.t("Paper", 0.1, 0.62, 0.8, "for {{registrationType}} registration · Paper {{paperId}}", { size: 13, italic: true, color: MUTED, align: "center", ...serif }),
      tax(d, 0.1, 0.67, 0.8, { align: "center", italic: true, font: "serif" }),
      d.t("Receipt no", 0.08, 0.78, 0.3, "Receipt No. {{receiptNo}}", { size: 13, color: BROWN, ...serif }),
      d.t("Date", 0.08, 0.82, 0.3, "{{receiptDateLong}}", { size: 13, color: BROWN, ...serif }),
      d.t("Place", 0.08, 0.86, 0.3, "{{conferenceDates}} · {{conferencePlace}}", { size: 11, color: MUTED, ...serif }),
      ...signature(d, 0.68, 0.7, 0.24, BROWN, "serif"),
    ]);
  },
};

const boldBand: ReceiptTemplate = {
  key: "bold-band", name: "Bold Band", blurb: "A strong colour band down the side and a large amount.",
  build(paper = A5_SPEC, o = "landscape") {
    const d = pen(paper, o), A = "#6D28D9";
    return doc(paper, o, "#FFFFFF", [
      d.r("Band", 0, 0, 0.27, 1, { fill: A }),
      d.p("Conference logo", CONF_LOGO, 0.04, 0.06, 0.19, 0.14),
      d.t("Conference abbreviation", 0.03, 0.24, 0.21, "{{conferenceAcronym}}", { size: 22, weight: 800, color: "#FFFFFF", autoFit: true }),
      d.t("Conference name", 0.03, 0.3, 0.21, "{{conferenceName}}", { size: 11, color: "#EDE9FE", lines: 4 }),
      d.t("Dates", 0.03, 0.46, 0.21, "{{conferenceDates}}", { size: 11, weight: 700, color: "#FFFFFF" }),
      d.t("Place", 0.03, 0.5, 0.21, "{{conferencePlace}}", { size: 11, color: "#EDE9FE" }),
      d.t("Amount label", 0.03, 0.7, 0.21, "AMOUNT PAID", { size: 10, weight: 700, color: "#EDE9FE", letterSpacing: d.s(1.5) }),
      d.t("Amount", 0.03, 0.74, 0.21, "{{amount}}", { size: 26, weight: 800, color: "#FFFFFF", autoFit: true }),
      d.t("Currency", 0.03, 0.82, 0.21, "{{currency}}", { size: 12, weight: 700, color: "#EDE9FE" }),
      d.t("Title", 0.31, 0.06, 0.4, "RECEIPT", { size: 34, weight: 800, color: A, letterSpacing: d.s(3) }),
      d.t("Number", 0.72, 0.07, 0.24, "No. {{receiptNo}}", { size: 14, weight: 700, align: "right" }),
      d.t("Date", 0.72, 0.115, 0.24, "{{receiptDate}}", { size: 13, color: MUTED, align: "right" }),
      d.p("Organiser logo", ORG_LOGO, 0.31, 0.17, 0.2, 0.08),
      d.t("Received from label", 0.31, 0.3, 0.6, "RECEIVED FROM", { size: 10, weight: 700, color: MUTED, letterSpacing: d.s(1.5) }),
      d.t("Received from", 0.31, 0.335, 0.64, "{{receivedFrom}}", { size: 22, weight: 800, autoFit: true }),
      d.t("Amount in words", 0.31, 0.4, 0.64, "The sum of {{currency}} {{amountInWords}} only", { size: 14, color: MUTED }),
      d.r("Rule", 0.31, 0.47, 0.64, 0.002, { fill: "#E2E8F0" }),
      d.t("Details", 0.31, 0.5, 0.64, "Paper {{paperId}}: {{paperTitle}}\nRegistration: {{registrationType}}\nMode of payment: {{paymentMode}}\n{{refLabel}}: {{referenceNo}}", { size: 13, lines: 4, lineHeight: 1.55 }),
      tax(d, 0.31, 0.64, 0.4),
      ...signature(d, 0.72, 0.72, 0.23, INK),
    ]);
  },
};

const ticketStub: ReceiptTemplate = {
  key: "ticket-stub", name: "Ticket Stub", blurb: "A main receipt with a tear-off stub holding the number and the amount.",
  build(paper = A5_SPEC, o = "landscape") {
    const d = pen(paper, o), A = "#0F766E";
    const dashes = Array.from({ length: 22 }, (_, i) => d.r(`Perforation ${i + 1}`, 0.7, 0.04 + i * 0.042, 0.002, 0.022, { fill: FAINT }));
    return doc(paper, o, "#FFFFFF", [
      d.r("Ticket", 0.02, 0.03, 0.96, 0.94, { stroke: A, strokeWidth: d.s(2), radius: d.s(18) }),
      d.r("Header", 0.02, 0.03, 0.68, 0.17, { fill: A }),
      d.p("Conference logo", CONF_LOGO, 0.04, 0.05, 0.09, 0.13),
      d.t("Conference abbreviation", 0.15, 0.06, 0.5, "{{conferenceAcronym}}", { size: 22, weight: 800, color: "#FFFFFF" }),
      d.t("Conference dates", 0.15, 0.12, 0.5, "{{conferenceDates}} · {{conferencePlace}}", { size: 12, color: "#CCFBF1" }),
      d.t("Title", 0.05, 0.25, 0.6, "REGISTRATION FEE RECEIPT", { size: 18, weight: 800, color: A, letterSpacing: d.s(1.5) }),
      d.t("Received from", 0.05, 0.33, 0.62, "Received with thanks from {{receivedFrom}}", { size: 15, weight: 600 }),
      d.t("Amount in words", 0.05, 0.39, 0.62, "the sum of {{currency}} {{amountInWords}} only.", { size: 14, color: MUTED }),
      d.t("Details", 0.05, 0.47, 0.62, "Paper {{paperId}}: {{paperTitle}}\nRegistration: {{registrationType}} · {{attendance}}\nMode of payment: {{paymentMode}}\n{{refLabel}}: {{referenceNo}}", { size: 13, lines: 4, lineHeight: 1.55 }),
      tax(d, 0.05, 0.62, 0.62),
      d.p("Organiser logo", ORG_LOGO, 0.05, 0.78, 0.18, 0.1),
      d.t("Organiser name", 0.24, 0.82, 0.22, "{{organiserName}}", { size: 11, color: MUTED }),
      ...signature(d, 0.46, 0.72, 0.21),
      ...dashes,
      d.t("Stub title", 0.72, 0.08, 0.24, "RECEIPT", { size: 16, weight: 800, color: A, align: "center", letterSpacing: d.s(3) }),
      d.t("Stub number label", 0.72, 0.2, 0.24, "No.", { size: 11, color: MUTED, align: "center" }),
      d.t("Stub number", 0.72, 0.235, 0.24, "{{receiptNo}}", { size: 30, weight: 800, align: "center" }),
      d.t("Stub date", 0.72, 0.34, 0.24, "{{receiptDate}}", { size: 13, align: "center", color: MUTED }),
      d.r("Stub amount plate", 0.735, 0.45, 0.21, 0.16, { fill: "#F0FDFA", radius: d.s(12) }),
      d.t("Stub amount label", 0.735, 0.47, 0.21, "AMOUNT", { size: 10, weight: 700, color: A, align: "center", letterSpacing: d.s(1.5) }),
      d.t("Stub amount", 0.735, 0.51, 0.21, "{{amount}}", { size: 22, weight: 800, align: "center", autoFit: true }),
      d.t("Stub paper", 0.72, 0.66, 0.24, "Paper {{paperId}}", { size: 12, align: "center" }),
      d.t("Stub name", 0.72, 0.7, 0.24, "{{receivedFrom}}", { size: 11, align: "center", color: MUTED, lines: 2 }),
    ]);
  },
};

const summary: ReceiptTemplate = {
  key: "registration-summary", name: "Registration Summary", blurb: "What the fee covers (registration, paper, attendance) and the total.",
  build(paper = A5_SPEC, o = "landscape") {
    const d = pen(paper, o), A = "#0369A1";
    const rows: Array<[string, string]> = [["Registration", "{{registrationType}}"], ["Paper", "{{paperId}} · {{paperTitle}}"], ["Attendance", "{{attendance}}"], ["Mode of payment", "{{paymentMode}}"], ["{{refLabel}}", "{{referenceNo}}"]];
    return doc(paper, o, "#FFFFFF", [
      d.p("Organiser logo", ORG_LOGO, 0.05, 0.05, 0.22, 0.1),
      d.t("Organiser name", 0.05, 0.16, 0.4, "{{organiserName}}", { size: 12, color: MUTED }),
      d.t("Title", 0.5, 0.05, 0.45, "Payment Receipt", { size: 26, weight: 800, align: "right", color: A }),
      d.t("Number and date", 0.5, 0.11, 0.45, "No. {{receiptNo}}  ·  {{receiptDate}}", { size: 13, align: "right", color: MUTED }),
      d.r("Payer plate", 0.05, 0.22, 0.9, 0.11, { fill: "#F0F9FF", radius: d.s(10) }),
      d.t("Payer label", 0.07, 0.235, 0.4, "RECEIVED FROM (M/S)", { size: 10, weight: 700, color: A, letterSpacing: d.s(1) }),
      d.t("Payer", 0.07, 0.27, 0.5, "{{receivedFrom}}", { size: 18, weight: 800, autoFit: true }),
      d.t("Conference", 0.55, 0.245, 0.38, "{{conferenceAcronym}}\n{{conferenceDates}} · {{conferencePlace}}", { size: 12, align: "right", color: MUTED, lines: 2 }),
      d.t("Summary heading", 0.05, 0.37, 0.4, "REGISTRATION SUMMARY", { size: 11, weight: 800, color: MUTED, letterSpacing: d.s(1.5) }),
      d.r("Summary rule", 0.05, 0.41, 0.9, 0.002, { fill: INK }),
      ...rows.flatMap(([label, value], i) => {
        const y = 0.43 + i * 0.058;
        return [
          d.t(`${label} label`, 0.05, y, 0.25, label, { size: 13, color: MUTED }),
          d.t(`${label} value`, 0.3, y, 0.65, value, { size: 13, weight: 600, align: "right", autoFit: true }),
          d.r(`${label} rule`, 0.05, y + 0.045, 0.9, 0.0015, { fill: "#E2E8F0" }),
        ];
      }),
      d.t("Total label", 0.05, 0.74, 0.3, "Total received", { size: 15, weight: 800 }),
      d.t("Total", 0.35, 0.73, 0.6, "{{amount}}", { size: 24, weight: 800, align: "right", color: A }),
      d.t("Amount in words", 0.05, 0.8, 0.55, "{{currency}} {{amountInWords}} only", { size: 12, color: MUTED }),
      tax(d, 0.05, 0.845, 0.6, { size: 10 }),
      ...signature(d, 0.72, 0.79, 0.23),
    ]);
  },
};

const academic: ReceiptTemplate = {
  key: "academic", name: "Academic", blurb: "Centred, with a seal-style mark. Suits universities and societies.",
  build(paper = A5_SPEC, o = "landscape") {
    const d = pen(paper, o), N = "#1E3A8A";
    const display = { font: "display" as FontKey };
    return doc(paper, o, "#FFFFFF", [
      d.r("Frame", 0.03, 0.04, 0.94, 0.92, { stroke: N, strokeWidth: d.s(1.5) }),
      { ...d.r("Seal", 0.455, 0.07, 0.09, 0.128, { stroke: N, strokeWidth: d.s(3), fill: "#EFF6FF" }), shape: "ellipse" as const },
      d.p("Conference logo", CONF_LOGO, 0.465, 0.085, 0.07, 0.1),
      d.t("Conference name", 0.1, 0.22, 0.8, "{{conferenceName}}", { size: 17, weight: 700, color: N, align: "center", ...display, lines: 2 }),
      d.t("Conference details", 0.1, 0.3, 0.8, "{{conferenceDates}} · {{conferencePlace}}", { size: 12, color: MUTED, align: "center", ...display }),
      d.t("Title", 0.1, 0.37, 0.8, "OFFICIAL RECEIPT", { size: 24, weight: 700, color: N, align: "center", letterSpacing: d.s(4), ...display }),
      d.t("Body", 0.1, 0.46, 0.8, "Received with thanks from {{receivedFrom}} the sum of {{currency}} {{amountInWords}} ({{amount}}) towards the {{registrationType}} registration fee for paper {{paperId}}.", { size: 15, color: INK, align: "center", ...display, lines: 3, lineHeight: 1.55 }),
      d.t("Payment", 0.1, 0.62, 0.8, "Paid by {{paymentMode}} · {{refLabel}}: {{referenceNo}}", { size: 12, color: MUTED, align: "center", ...display }),
      tax(d, 0.1, 0.67, 0.8, { align: "center", font: "display" }),
      d.t("Receipt no", 0.07, 0.8, 0.3, "Receipt No. {{receiptNo}}", { size: 13, color: N, weight: 700, ...display }),
      d.t("Date", 0.07, 0.84, 0.3, "Date: {{receiptDateLong}}", { size: 12, color: MUTED, ...display }),
      d.p("Organiser logo", ORG_LOGO, 0.4, 0.78, 0.2, 0.1),
      ...signature(d, 0.7, 0.72, 0.23, N, "display"),
    ]);
  },
};

const soft: ReceiptTemplate = {
  key: "soft", name: "Soft", blurb: "A light tint, rounded cards and friendly spacing.",
  build(paper = A5_SPEC, o = "landscape") {
    const d = pen(paper, o), A = "#DB2777";
    return doc(paper, o, "#FDF2F8", [
      d.r("Card", 0.04, 0.05, 0.92, 0.9, { fill: "#FFFFFF", radius: d.s(24) }),
      d.p("Conference logo", CONF_LOGO, 0.07, 0.09, 0.08, 0.11),
      d.t("Conference abbreviation", 0.17, 0.095, 0.45, "{{conferenceAcronym}}", { size: 20, weight: 800 }),
      d.t("Conference dates", 0.17, 0.145, 0.45, "{{conferenceDates}} · {{conferencePlace}}", { size: 12, color: MUTED }),
      d.r("Title pill", 0.7, 0.1, 0.23, 0.07, { fill: "#FCE7F3", radius: d.s(30) }),
      d.t("Title", 0.7, 0.112, 0.23, "Payment receipt", { size: 15, weight: 700, color: A, align: "center" }),
      d.t("Greeting", 0.07, 0.26, 0.86, "Thank you, {{receivedFrom}}!", { size: 22, weight: 800, autoFit: true }),
      d.t("Line", 0.07, 0.33, 0.86, "We received {{currency}} {{amountInWords}} for your {{registrationType}} registration (paper {{paperId}}).", { size: 14, color: MUTED, lines: 2 }),
      d.r("Amount card", 0.07, 0.45, 0.4, 0.2, { fill: "#FDF2F8", radius: d.s(16) }),
      d.t("Amount label", 0.09, 0.47, 0.36, "Amount", { size: 12, color: A, weight: 700 }),
      d.t("Amount", 0.09, 0.52, 0.36, "{{amount}}", { size: 28, weight: 800, autoFit: true }),
      d.r("Details card", 0.5, 0.45, 0.43, 0.2, { fill: "#F8FAFC", radius: d.s(16) }),
      d.t("Details", 0.52, 0.47, 0.39, "Receipt no. {{receiptNo}}\nDate {{receiptDate}}\n{{paymentMode}}\n{{refLabel}} {{referenceNo}}", { size: 12, lines: 4, lineHeight: 1.5 }),
      tax(d, 0.07, 0.675, 0.86, { lines: 1 }),
      d.p("Organiser logo", ORG_LOGO, 0.07, 0.76, 0.2, 0.1),
      d.t("Organiser name", 0.28, 0.8, 0.3, "{{organiserName}}", { size: 11, color: MUTED }),
      ...signature(d, 0.68, 0.7, 0.24),
    ]);
  },
};

export const RECEIPT_TEMPLATES: ReceiptTemplate[] = [classic, modern, minimal, corporate, elegant, boldBand, ticketStub, summary, academic, soft];
export const getReceiptTemplate = (key: string | undefined): ReceiptTemplate => RECEIPT_TEMPLATES.find((t) => t.key === key) ?? classic;
/** The Classic design on A5 landscape: what a conference starts with (and what is drawn while it has no design yet). */
export const defaultReceiptDoc = (): StudioDoc => classic.build(A5_SPEC, "landscape");
export { A4_SPEC };
