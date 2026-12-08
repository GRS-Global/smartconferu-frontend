import { publicFileUrl } from "@/lib/api-client";
import { assetImageUrl } from "@/features/certificates/studio/images";
import type { ReceiptData } from "@/types/registration";

/* What a payment-receipt design can print: the {{fields}} its text uses and the picture slots it places, filled from a receipt's data
   (GET …/receipt-data). Every field has real data behind it; one with nothing to print prints nothing. There is no product or quantity:
   a receipt is for a conference registration fee. */

export interface ReceiptField { token: string; label: string }
export const RECEIPT_FIELDS: Array<{ group: string; fields: ReceiptField[] }> = [
  { group: "Receipt", fields: [
    { token: "receiptNo", label: "Receipt no. (0001)" },
    { token: "receiptDate", label: "Date (18-11-2026)" },
    { token: "receiptDateLong", label: "Date (18 November 2026)" },
    { token: "amount", label: "Amount received ($ 306.80/-)" },
    { token: "amountPlain", label: "Amount received (306.80)" },
    { token: "currency", label: "Currency (USD)" },
    { token: "amountInWords", label: "Amount received in words" },
    { token: "paymentMode", label: "Mode of payment" },
    { token: "referenceNo", label: "Reference no." },
    { token: "refLabel", label: "Reference label (ICTIS Ref. No)" },
  ] },
  { group: "Tax (give the tax block \"Only when the payment has tax\")", fields: [
    { token: "fee", label: "Fee before tax ($ 260/-)" },
    { token: "taxNames", label: "Tax names, one per line (GST 18%)" },
    { token: "taxAmounts", label: "Tax amounts, one per line (46.80)" },
    { token: "taxSummary", label: "Tax line (Fee $ 260 + GST 18% $ 46.80 · Tax Reg. No.)" },
    { token: "taxLines", label: "Taxes on one line (GST 18%: $ 46.80)" },
    { token: "taxTotal", label: "All taxes ($ 46.80/-)" },
    { token: "taxRegNo", label: "Tax registration no." },
  ] },
  { group: "Payer", fields: [
    { token: "receivedFrom", label: "Received from (M/S)" },
    { token: "registrationType", label: "Registration type (Author…)" },
    { token: "attendance", label: "Attendance (Physical / Digital)" },
  ] },
  { group: "Paper", fields: [
    { token: "paperId", label: "Paper ID" },
    { token: "paperTitle", label: "Paper title" },
  ] },
  { group: "Conference", fields: [
    { token: "conferenceName", label: "Conference name" },
    { token: "conferenceAcronym", label: "Abbreviation" },
    { token: "conferenceDates", label: "Dates (7 - 9 DECEMBER, 2026)" },
    { token: "conferenceVenue", label: "Venue" },
    { token: "conferencePlace", label: "City, country" },
    { token: "conferenceYear", label: "Year" },
  ] },
  { group: "Organiser & signatory", fields: [
    { token: "organiserName", label: "Organiser name" },
    { token: "signatoryName", label: "Signatory name" },
    { token: "signatoryTitle", label: "Signatory designation" },
  ] },
];

/** The pictures a receipt design places; each receipt fills them in. */
export const RECEIPT_SLOTS: Array<{ src: string; label: string; note: string }> = [
  { src: "slot:signature", label: "Authorized signature", note: "The signature chosen for each payment (or the default one)." },
  { src: "slot:organiserLogo", label: "Organiser logo", note: "From Registration Settings › Organiser." },
  { src: "slot:conferenceLogo", label: "Conference logo", note: "The conference's own logo." },
];

/** The receipt-design conditions: a tax block is printed only on a receipt with tax. */
export const RECEIPT_CONDITIONS = [
  { key: "hasTax", label: "Only when the payment has tax", note: "Left out of receipts without tax, so they show no tax section." },
];

/** 18-11-2026 */
export function receiptDate(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split("-");
  return `${d}-${m}-${y}`;
}

/** "$ 260/-", "₹ 1,25,000/-", "€ 1,250.50/-" */
export function receiptAmount(amount: number, currency: string): string {
  let symbol = currency;
  try {
    symbol = new Intl.NumberFormat("en", { style: "currency", currency, currencyDisplay: "narrowSymbol" }).formatToParts(0).find((p) => p.type === "currency")?.value ?? currency;
  } catch { /* an unknown code is written as it is */ }
  return `${symbol} ${plainAmount(amount, currency, true)}/-`;
}
/** "$ 46.80": the symbol and the amount with its cents, so tax lines line up. */
function money(amount: number, currency: string): string {
  return `${receiptAmount(amount, currency).split(" ")[0]} ${plainAmount(amount, currency)}`;
}
function plainAmount(amount: number, currency: string, trimWhole = false): string {
  return new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", { minimumFractionDigits: trimWhole && Number.isInteger(amount) ? 0 : 2, maximumFractionDigits: 2 }).format(amount);
}

/** "7 - 9 DECEMBER, 2026" (or the single day / two months). */
export function conferenceDates(start: string | null, end: string | null): string {
  if (!start) return "";
  const s = new Date(`${start}T00:00:00Z`);
  const e = end ? new Date(`${end}T00:00:00Z`) : s;
  const month = (d: Date) => d.toLocaleString("en-US", { month: "long", timeZone: "UTC" }).toUpperCase();
  if (s.getTime() === e.getTime()) return `${s.getUTCDate()} ${month(s)}, ${s.getUTCFullYear()}`;
  if (s.getUTCMonth() === e.getUTCMonth() && s.getUTCFullYear() === e.getUTCFullYear()) return `${s.getUTCDate()} - ${e.getUTCDate()} ${month(s)}, ${s.getUTCFullYear()}`;
  return `${s.getUTCDate()} ${month(s)} - ${e.getUTCDate()} ${month(e)}, ${e.getUTCFullYear()}`;
}

/** The pictures of a receipt, as addresses (or "" when it has none). */
export interface ReceiptPictures { conferenceLogo: string; organiserLogo: string; signature: string }
export const receiptPictureUrls = (r: ReceiptData): ReceiptPictures => ({
  conferenceLogo: publicFileUrl(r.conference.logoPath),
  organiserLogo: r.organiser?.logoId ? assetImageUrl(r.organiser.logoId) : "",
  signature: r.signature?.imageUrl ?? "",
});

/** Everything a design's text and picture slots read, for one receipt. */
export function receiptValues(r: ReceiptData): Record<string, string> {
  const pics = receiptPictureUrls(r);
  const taxes = r.taxes ?? [];
  const place = [r.conference.city, r.conference.country].filter(Boolean).join(", ");
  const longDate = new Date(`${r.date.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  return {
    receiptNo: r.receiptNumber ?? String(r.receiptNo).padStart(4, "0"),
    receiptDate: receiptDate(r.date),
    receiptDateLong: longDate,
    amount: receiptAmount(r.amount, r.currency),
    amountPlain: plainAmount(r.amount, r.currency),
    currency: r.currency,
    amountInWords: r.amountInWords,
    fee: receiptAmount(r.fee ?? r.amount, r.currency),
    taxNames: taxes.map((t) => `${t.name} ${t.rate}%`).join("\n"),
    taxAmounts: taxes.map((t) => plainAmount(t.amount, r.currency)).join("\n"),
    taxLines: taxes.map((t) => `${t.name} ${t.rate}%: ${money(t.amount, r.currency)}`).join("  ·  "),
    taxSummary: taxes.length
      ? [`Fee ${money(r.fee ?? r.amount, r.currency)}`, ...taxes.map((t) => `${t.name} ${t.rate}% ${money(t.amount, r.currency)}`)].join(" + ") + (r.taxRegistrationNo ? `  ·  Tax Reg. No. ${r.taxRegistrationNo}` : "")
      : "",
    taxTotal: taxes.length ? receiptAmount(r.taxTotal, r.currency) : "",
    taxRegNo: taxes.length && r.taxRegistrationNo ? r.taxRegistrationNo : "",
    hasTax: taxes.length ? "yes" : "",
    paymentMode: r.methodLabel ?? "",
    referenceNo: r.reference ?? "",
    refLabel: `${r.conference.acronym.split(/\s+/)[0] || r.conference.acronym} Ref. No`,
    receivedFrom: r.name,
    registrationType: r.category ?? "",
    attendance: r.attendance === "physical" ? "Physical" : r.attendance === "virtual" ? "Digital" : "",
    paperId: r.paperId ?? "",
    paperTitle: r.paperTitle ?? "",
    conferenceName: r.conference.title,
    conferenceAcronym: r.conference.acronym,
    conferenceDates: conferenceDates(r.conference.startDate, r.conference.endDate),
    conferenceVenue: r.conference.venue ?? "",
    conferencePlace: place,
    conferenceYear: r.conference.startDate?.slice(0, 4) ?? "",
    organiserName: r.organiser?.name ?? "",
    signatoryName: r.signature?.name ?? "",
    signatoryTitle: r.signature?.designation ?? "",
    "slot:signature": pics.signature,
    "slot:organiserLogo": pics.organiserLogo,
    "slot:conferenceLogo": pics.conferenceLogo,
  };
}

/** Sample data for the template gallery and the studio, with the conference's own details. */
export function sampleReceipt(conference: ReceiptData["conference"], organiser: ReceiptData["organiser"], currency: string, signature?: ReceiptData["signature"], withTax = true, taxRegistrationNo?: string | null): ReceiptData {
  return {
    participantId: "sample",
    design: null,
    category: "Author",
    attendance: "physical",
    receiptNo: 1597,
    receiptNumber: "1597",
    date: new Date().toISOString().slice(0, 10),
    amount: withTax ? 306.8 : 260,
    fee: 260,
    taxes: withTax ? [{ name: "GST", rate: 18, amount: 46.8 }] : [],
    taxTotal: withTax ? 46.8 : 0,
    taxRegistrationNo: withTax ? taxRegistrationNo ?? "27AAJFG1234K1Z5" : null,
    currency,
    amountInWords: withTax ? "Three Hundred And Six And Eighty Cents" : "Two Hundred And Sixty",
    method: "online",
    methodLabel: "Online Payment",
    reference: "20262786",
    name: "Elisha Oketch Ochola",
    paperId: `${conference.acronym.split(/\s+/)[0] || "CONF"}-12`,
    paperNo: 12,
    paperIdFormat: "prefixed",
    paperTitle: "Graph Networks for Protein Folding",
    conference,
    organiser,
    signature: signature ?? null,
  };
}
