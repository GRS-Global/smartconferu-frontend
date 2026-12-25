"use client";

import dynamic from "next/dynamic";
import { ExternalLink, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Spinner } from "@/components/ui/load-more";

const PdfViewer = dynamic(() => import("@/components/ui/pdf-viewer").then((m) => m.PdfViewer), { ssr: false, loading: () => null });

export interface PdfRequest {
  /** Gives the address of the file (a temporary one is fine). */
  load: () => Promise<string>;
  /** Shown at the top of the popup. */
  title?: string;
  /** The file's name: a file that is not a PDF (a Word file) can't be shown here, so it is handed to the browser to save. */
  name?: string;
}

interface State { title: string; url: string | null; error: string }

const isPdfName = (name?: string) => !name || /\.pdf$/i.test(name);

/* One popup for the whole app: `viewPdf()` from any screen, and <PdfPopupHost /> mounted once (signed-in layout). */
let show: ((s: State | null) => void) | null = null;
let seq = 0;

/**
 * "View PDF" everywhere opens the paper in a popup over the page, not a new tab. The reader is the same one as the paper page's side
 * preview (pages, zoom, search); "Open in a new tab" stays in the popup's header. A file that is not a PDF is saved by the browser instead.
 */
export function viewPdf(request: PdfRequest): void {
  const id = ++seq;
  const title = request.title ?? request.name ?? "Paper";
  const pdf = isPdfName(request.name);
  if (pdf) show?.({ title, url: null, error: "" });
  request.load().then((url) => {
    if (seq !== id) return;
    if (pdf) { show?.({ title, url, error: "" }); return; }
    const a = document.createElement("a");
    a.href = url; a.download = request.name ?? ""; a.rel = "noopener";
    document.body.appendChild(a); a.click(); a.remove();
  }).catch((e: unknown) => {
    if (seq === id) show?.({ title, url: null, error: e instanceof Error && e.message ? e.message : "Couldn't open the file." });
  });
}

export function PdfPopupHost() {
  const [state, setState] = useState<State | null>(null);
  const ref = useRef<HTMLDialogElement>(null);
  const open = state !== null;

  useEffect(() => {
    show = setState;
    return () => { show = null; };
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) { el.showModal(); el.tabIndex = -1; el.focus({ preventScroll: true }); }
    if (!open && el.open) el.close();
  }, [open]);

  const close = () => { seq += 1; setState(null); };

  return (
    <dialog
      ref={ref}
      onClose={(e) => { if (e.target === e.currentTarget) close(); }}
      onClick={(e) => { if (e.target === ref.current) close(); }}
      aria-label={state ? `Paper: ${state.title}` : "Paper"}
      className="m-auto h-[92vh] w-[min(1280px,96vw)] max-w-none overflow-hidden rounded-2xl border-0 bg-white p-0 shadow-pop outline-none backdrop:bg-slate-900/60 open:flex open:flex-col"
    >
      {state && (
        <>
          <div className="flex shrink-0 items-center gap-3 border-b border-line bg-canvas px-4 py-2.5">
            <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-danger-soft text-[0.5938rem] font-extrabold tracking-wide text-[#B91C1C]">PDF</span>
            <span className="min-w-0 flex-1 truncate text-[0.8125rem] font-semibold text-ink">{state.title}</span>
            <button type="button" disabled={!state.url} onClick={() => { if (state.url) window.open(state.url, "_blank", "noopener"); }} aria-label="Open in a new tab" title="Open in a new tab" className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-ink-soft hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"><ExternalLink size="0.9375rem" aria-hidden="true" /></button>
            <button type="button" onClick={close} aria-label="Close" title="Close (Esc)" className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-ink-faint hover:bg-white hover:text-ink-soft"><X size="1.125rem" aria-hidden="true" /></button>
          </div>
          <div className="relative min-h-0 flex-1 bg-canvas">
            {state.url ? <PdfViewer url={state.url} onOpenExternal={() => window.open(state.url ?? "", "_blank", "noopener")} />
              : state.error ? <div role="alert" className="absolute inset-0 flex items-center justify-center px-6 text-center text-sm text-danger-ink">{state.error}</div>
              : <div className="absolute inset-0 flex items-center justify-center gap-2 text-sm text-ink-muted"><Spinner size={14} /> Loading the paper…</div>}
          </div>
        </>
      )}
    </dialog>
  );
}
