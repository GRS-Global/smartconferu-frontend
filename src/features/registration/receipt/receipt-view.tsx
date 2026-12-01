"use client";

import { docPage, docPaper, type StudioDoc } from "@/features/certificates/studio/model";
import { StudioPage } from "@/features/certificates/studio/render";
import type { ReceiptData } from "@/types/registration";
import { receiptValues } from "./receipt-fields";
import { defaultReceiptDoc } from "./receipt-templates";

/* A payment receipt as it prints: the conference's design in use (made in the design studio; the Classic template while it has none)
   drawn with this receipt's values by the same page component as the studio, the certificates and the PDF. */

/** The design a receipt is drawn with. */
export const receiptDoc = (r: ReceiptData): StudioDoc => r.design?.design ?? defaultReceiptDoc();

/** The receipt at its design's size (base pixels: 1000 along the long side). `doc` overrides the design (previews). */
export function ReceiptView({ receipt, doc }: { receipt: ReceiptData; doc?: StudioDoc }) {
  const d = doc ?? receiptDoc(receipt);
  const { w, h } = docPage(d);
  return <StudioPage doc={d} values={receiptValues(receipt)} serial="" w={w} h={h} />;
}

/** The receipt scaled down to `width` px (previews, the designs list, the template gallery). */
export function ScaledReceipt({ receipt, doc, width }: { receipt: ReceiptData; doc?: StudioDoc; width: number }) {
  const d = doc ?? receiptDoc(receipt);
  const { w, h } = docPage(d);
  const scale = width / w;
  return (
    <div style={{ width, height: Math.round(h * scale), overflow: "hidden", position: "relative" }}>
      <div style={{ width: w, height: h, transform: `scale(${scale})`, transformOrigin: "top left", position: "absolute", top: 0, left: 0 }}>
        <ReceiptView receipt={receipt} doc={d} />
      </div>
    </div>
  );
}

/** The design's paper in millimetres as printed (landscape: long side across), for the PDF page and @page. */
export function receiptSheetMm(d: StudioDoc): { w: number; h: number } {
  const p = docPaper(d);
  return d.orientation === "landscape" ? { w: p.h, h: p.w } : { w: p.w, h: p.h };
}
