"use client";

import { Download, Receipt, Send } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import type { ReceiptData } from "@/types/registration";
import { downloadReceiptPdf } from "./receipt-pdf";
import { ScaledReceipt } from "./receipt-view";

/** Download PDF for a drawn receipt, with its own busy and error state. */
export function useReceiptDownload(receipt: ReceiptData | null) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const download = async () => {
    if (!receipt) return;
    setBusy(true);
    setError("");
    try {
      await downloadReceiptPdf(receipt);
    } catch {
      setError("Couldn't make the PDF. Try again, or print the receipt instead.");
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, download };
}

/**
 * A receipt in a window: the preview, Download PDF and (for chairs) Send by email. `load` fetches what it prints.
 */
export function ReceiptDialog({ title, load, onClose, onSend, signatureNote }: {
  title: string;
  load: () => Promise<ReceiptData>;
  onClose: () => void;
  onSend?: () => Promise<void>;
  /** Chairs: which signature this receipt prints and why (with a way back to the conference's), under the preview. */
  signatureNote?: (receipt: ReceiptData, reload: () => void) => ReactNode;
}) {
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);
  const [version, setVersion] = useState(0);
  const [loadError, setLoadError] = useState("");
  const [sending, setSending] = useState(false);
  const { busy, error, download } = useReceiptDownload(receipt);
  const loadRef = useRef(load);
  useEffect(() => {
    let cancelled = false;
    loadRef.current()
      .then((r) => { if (!cancelled) setReceipt(r); })
      .catch((e: unknown) => { if (!cancelled) setLoadError(e instanceof Error ? e.message : "Couldn't load the receipt."); });
    return () => { cancelled = true; };
  }, [version]);

  const send = async () => {
    if (!onSend) return;
    setSending(true);
    try { await onSend(); } finally { setSending(false); }
  };

  return (
    <Modal
      title={title}
      subtitle={receipt ? `Receipt no. ${receipt.receiptNo}` : undefined}
      icon={Receipt}
      onClose={onClose}
      maxWidth="max-w-3xl"
      actions={receipt ? (
        <>
          {onSend && <Button variant="outline" size="sm" disabled={sending} onClick={() => { void send(); }}><Send size="0.875rem" aria-hidden="true" />{sending ? "Sending…" : "Send by email"}</Button>}
          <Button size="sm" disabled={busy} onClick={() => { void download(); }}><Download size="0.875rem" aria-hidden="true" />{busy ? "Making the PDF…" : "Download PDF"}</Button>
        </>
      ) : undefined}
    >
      {loadError ? <p role="alert" className="text-sm font-semibold text-danger-ink">{loadError}</p>
        : !receipt ? <p className="py-10 text-center text-sm text-ink-faint">Loading the receipt…</p>
          : (
            <div className="space-y-3">
              <div className="overflow-x-auto rounded-xl border border-line bg-canvas p-3"><ScaledReceipt receipt={receipt} width={680} /></div>
              {signatureNote?.(receipt, () => setVersion((v) => v + 1))}
              {error && <p role="alert" className="text-xs font-semibold text-danger-ink">{error}</p>}
            </div>
          )}
    </Modal>
  );
}
