"use client";

import { renderStudioDoc } from "@/features/certificates/bulk/render-image";
import type { ReceiptData } from "@/types/registration";
import { receiptValues } from "./receipt-fields";
import { receiptDoc, receiptSheetMm } from "./receipt-view";

/* A receipt as a one-page PDF, made the way certificates are (features/certificates/bulk/render-image.tsx): the conference's design in
   use is drawn by the studio's page component off screen, with its fonts and pictures (the signature and logo slots included) embedded,
   painted onto a canvas at 3× (sharp when printed) and placed on a page of the design's own paper (A5 landscape by default). */

/** One part of a file name: letters and digits (accents kept), anything else becomes a dash. */
const part = (text: string) => text.normalize("NFKC").replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "");

/**
 * The PDF's name, joined by dashes, following the conference's paper id format (Conference Settings › Submissions):
 * - Prefixed ID: the paper id already carries the abbreviation ("ICTIS-5-Jatin-Gohel.pdf");
 * - Numeric: the conference's abbreviation, the paper number and the name ("ICTIS-2027-5-Jatin-Gohel.pdf");
 * - without a paper: the abbreviation and the name ("ICTIS-2027-Dana-Delegate.pdf").
 * The name is the one printed on the receipt.
 */
export function receiptFileName(r: Pick<ReceiptData, "conference" | "paperId" | "paperNo" | "paperIdFormat" | "name">): string {
  const parts = r.paperId && r.paperIdFormat === "prefixed"
    ? [r.paperId, r.name]
    : [r.conference.acronym, r.paperNo !== null ? String(r.paperNo) : "", r.name];
  return `${parts.map(part).filter(Boolean).join("-") || "receipt"}.pdf`;
}

/** Saves the receipt as a one-page PDF on its design's paper. */
export async function downloadReceiptPdf(receipt: ReceiptData): Promise<void> {
  const doc = receiptDoc(receipt);
  const [{ jsPDF }, picture] = await Promise.all([import("jspdf"), renderStudioDoc(doc, receiptValues(receipt), "", { scale: 3, format: "png" })]);
  const { w, h } = receiptSheetMm(doc);
  const pdf = new jsPDF({ orientation: w > h ? "landscape" : "portrait", unit: "mm", format: [w, h], compress: true });
  pdf.addImage(picture.bytes, "PNG", 0, 0, w, h, undefined, "FAST");
  pdf.save(receiptFileName(receipt));
}
