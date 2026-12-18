"use client";

import { useEffect, useRef, useState } from "react";
import { docPage, docPaper, type StudioDoc, type StudioElement } from "@/features/certificates/studio/model";
import { StudioPage } from "@/features/certificates/studio/render";
import type { ReceiptData } from "@/types/registration";
import { receiptValues } from "./receipt-fields";
import { defaultReceiptDoc } from "./receipt-templates";

/* A payment receipt as it prints: the conference's design in use (made in the design studio; the Classic template while it has none)
   drawn with this receipt's values by the same page component as the studio, the certificates and the PDF. */

/** The design a receipt is drawn with (and the PDF): with a tax line when the payment has tax and the design prints none (withTaxLine). */
export const receiptDoc = (r: ReceiptData): StudioDoc => {
  const d = r.design?.design ?? defaultReceiptDoc();
  return r.taxes?.length ? withTaxLine(d) : d;
};

const TAX_TOKENS = /{{s*(taxSummary|taxLines|taxNames|taxAmounts|taxTotal|fee)s*}}/;
const textOf = (e: StudioElement) => (e.type === "text" ? e.text ?? "" : "");
const overlaps = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const inside = (a: Box, b: Box) => a.x >= b.x && a.y >= b.y && a.x + a.w <= b.x + b.w && a.y + a.h <= b.y + b.h;
interface Box { x: number; y: number; w: number; h: number }

/**
 * A design made before taxes (or one the chair took the tax line out of) still shows the taxes of a payment that has them: a tax line
 * ({{taxSummary}}: the fee, each tax and the tax number) is added for drawing, under the amount in words, else under the amount, else under
 * the box around the amount, wherever it covers no other text and crosses no box edge. The saved design is not changed; a design that
 * already prints any tax field is drawn as it is.
 */
export function withTaxLine(d: StudioDoc): StudioDoc {
  if (d.elements.some((e) => TAX_TOKENS.test(textOf(e)))) return d;
  const words = d.elements.find((e) => /{{s*amountInWordss*}}/.test(textOf(e)));
  const amount = d.elements.find((e) => /{{s*amounts*}}/.test(textOf(e)));
  const box = amount && d.elements.filter((e) => e.type === "shape" && e.w > amount.w && inside(amount, e)).sort((a, b) => a.w * a.h - b.w * b.h)[0];
  const { w: pageW, h: pageH } = docPage(d);
  const fits = (b: Box) => b.y + b.h <= pageH && d.elements.every((e) => {
    if (!overlaps(b, e) || e.type === "image") return true;
    return e.type === "shape" ? inside(b, e) : false;
  });
  const below = (e: StudioElement, size: number, align: StudioElement["align"]): StudioElement => {
    const h = Math.round(size * 1.35);
    return { id: "auto-tax-line", type: "text", name: "Tax", rotation: 0, opacity: 1, x: e.x, y: Math.round(e.y + e.h + size * 0.3), w: e.w, h, text: "{{taxSummary}}", size, font: words?.font ?? amount?.font ?? "sans", weight: 400, color: "#475569", align, lineHeight: 1.3, showWhen: "hasTax" };
  };
  const small = (e?: StudioElement) => Math.max(9, Math.round((e?.size ?? 14) * 0.85));
  const tries = [
    words && below(words, small(words), words.align ?? "left"),
    amount && below(amount, Math.max(9, Math.round((amount.size ?? 20) * 0.45)), amount.align ?? "left"),
    box && below({ ...box, h: box.h + 4 }, small(words ?? amount), "left"),
  ].filter((e): e is StudioElement => Boolean(e));
  const line = tries.find(fits) ?? tries[0] ?? below({ x: Math.round(pageW * 0.06), y: Math.round(pageH * 0.8), w: Math.round(pageW * 0.88), h: 0 } as StudioElement, 11, "left");
  return { ...d, elements: [...d.elements, line] };
}

/** The receipt at its design's size (base pixels: 1000 along the long side). `doc` overrides the design (previews). A payment with tax
 *  always shows it (withTaxLine). */
export function ReceiptView({ receipt, doc }: { receipt: ReceiptData; doc?: StudioDoc }) {
  const base = doc ?? receiptDoc(receipt);
  const d = receipt.taxes?.length ? withTaxLine(base) : base;
  const { w, h } = docPage(d);
  return <StudioPage doc={d} values={receiptValues(receipt)} serial="" w={w} h={h} />;
}

/** The receipt scaled down to `width` px (previews, the designs list, the template gallery). `fit`: `width` is the most it takes; in a
 *  narrower box (a phone) the whole receipt is drawn smaller instead of being cut off. Screen only: print and the PDF use ReceiptView. */
export function ScaledReceipt({ receipt, doc, width: most, fit = false }: { receipt: ReceiptData; doc?: StudioDoc; width: number; fit?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState(most);
  useEffect(() => {
    const el = box.current;
    if (!fit || !el || typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(() => { if (el.clientWidth) setRoom(el.clientWidth); });
    ro.observe(el);
    return () => ro.disconnect();
  }, [fit]);
  const width = fit ? Math.min(most, room) : most;
  const d = doc ?? receiptDoc(receipt);
  const { w, h } = docPage(d);
  const scale = width / w;
  return (
    <div ref={box} style={{ width: fit ? "100%" : width, maxWidth: fit ? most : undefined, height: Math.round(h * scale), overflow: "hidden", position: "relative" }}>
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
