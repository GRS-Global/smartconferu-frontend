"use client";

import { Download, Printer, Receipt } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { registrations } from "@/services/registrations";
import type { ReceiptData } from "@/types/registration";
import { useReceiptDownload } from "./receipt/receipt-dialog";
import { ReceiptView, ScaledReceipt, receiptDoc, receiptSheetMm } from "./receipt/receipt-view";

/* A payment receipt opened from the link in its email (no sign-in): the receipt, Download PDF and Print. A public page, so it stands on
   its own without the app shell. */

const CARD = { border: "1px solid var(--border)", boxShadow: "var(--shadow-card)" } as const;

export function PublicReceiptPage({ token }: { token: string }) {
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);
  const [failed, setFailed] = useState(false);
  const [width, setWidth] = useState(900);
  const { busy, error, download } = useReceiptDownload(receipt);

  useEffect(() => {
    let cancelled = false;
    registrations.publicReceipt(token).then((r) => { if (!cancelled) setReceipt(r); }).catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, [token]);
  useEffect(() => {
    const fit = () => setWidth(Math.min(900, window.innerWidth - 40));
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

  return (
    <div style={{ background: "var(--canvas)", minHeight: "100vh" }} className="px-5 py-10">
      {receipt && (() => {
        // Prints on the design's own paper, the page filled by the receipt.
        const mm = receiptSheetMm(receiptDoc(receipt));
        return <style>{`@media print { body * { visibility: hidden } .receipt-print, .receipt-print * { visibility: visible } .receipt-print { position: absolute; left: 0; top: 0; width: ${mm.w}mm; height: ${mm.h}mm; overflow: hidden } .receipt-print > div { transform-origin: top left; zoom: ${(mm.w / 25.4 * 96) / 1000} } @page { size: ${mm.w}mm ${mm.h}mm; margin: 0 } }`}</style>;
      })()}
      <div className="mx-auto flex max-w-[56.25rem] flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="flex items-center gap-2 text-lg font-extrabold text-navy"><Receipt size="1.25rem" aria-hidden="true" className="text-primary" />Payment receipt</h1>
          {receipt && (
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => window.print()}><Printer size="0.875rem" aria-hidden="true" />Print</Button>
              <Button size="sm" disabled={busy} onClick={() => { void download(); }}><Download size="0.875rem" aria-hidden="true" />{busy ? "Making the PDF…" : "Download PDF"}</Button>
            </div>
          )}
        </div>
        {failed ? (
          <div style={CARD} className="rounded-2xl bg-white px-8 py-12 text-center">
            <h2 className="text-base font-bold text-navy">This receipt can&apos;t be found</h2>
            <p className="mt-2 text-sm text-ink-soft">The link may be incomplete. Copy the whole link from the email, or ask the organisers to send the receipt again.</p>
          </div>
        ) : !receipt ? (
          <p className="py-16 text-center text-sm text-ink-faint">Loading the receipt…</p>
        ) : (
          <>
            <div style={CARD} className="overflow-hidden rounded-2xl bg-white"><ScaledReceipt receipt={receipt} width={width} /></div>
            {error && <p role="alert" className="text-sm font-semibold text-danger-ink">{error}</p>}
            <div className="receipt-print hidden print:block"><ReceiptView receipt={receipt} /></div>
          </>
        )}
      </div>
    </div>
  );
}
