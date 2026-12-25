"use client";

import { paperNo, showPaperId } from "@/lib/paper-id";
import { AlertTriangle, ArrowDown, ArrowUp, ArrowUpDown, ArrowUpToLine, Check, CalendarClock, ChevronDown, ChevronRight, ClipboardCheck, Download, Eye, FileText, FilterX, Info, Lock, RefreshCw, Send, Settings2, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Spinner } from "@/components/ui/load-more";
import { cn } from "@/lib/cn";
import type { AutoCheck, ChairPaper } from "@/types/chair";
import { EMAILED, isOverdue, type CheckItem, type DecisionMeta } from "../screening";

/* The pieces both screening tables (Initial Check, Plagiarism Check) and their per-paper pages share: a port of the prototype's
   src/chair-plagiarism/ScreeningTables.jsx building blocks, with the same sizes, colours and wording. */

export const CARD = { border: "1px solid var(--border)", boxShadow: "var(--shadow-card)" } as const;
/** The prototype sets a cell control's border inline, so a focused control keeps it (no purple ring): kept the same here. */
export const CELL_INPUT = "h-8 px-2 rounded-md text-xs bg-white outline-none disabled:bg-canvas disabled:text-ink-faint";
export const CELL_INPUT_ST: CSSProperties = { border: "1.5px solid var(--border)", color: "var(--ink)" };
export const RED_ST: CSSProperties = { borderColor: "var(--danger)", color: "var(--danger-ink)" };
/** Clicks on a control inside a row must not toggle the row. */
export const isControl = (el: EventTarget | null) => !!(el as HTMLElement | null)?.closest("button, input, select, label, a, textarea");

/* ---------- toast (the screening pages' own navy toast) ---------- */
export interface ScreeningToastData { title: string; text?: string }
/** How long a toast stays: a short one 6 s, a long message longer (about 60 ms a character, at most 20 s), so it can be read. */
const toastMs = (t: ScreeningToastData) => Math.min(20000, Math.max(6000, 4000 + (t.title.length + (t.text?.length ?? 0)) * 60));
export function ScreeningToast({ toast, onClose }: { toast: ScreeningToastData | null; onClose: () => void }) {
  const [hover, setHover] = useState(false);
  // The timer waits while the mouse is on the toast (to read or select the text) and starts again when it leaves; the cross closes it at once.
  useEffect(() => { if (!toast || hover) return undefined; const t = setTimeout(onClose, toastMs(toast)); return () => clearTimeout(t); }, [toast, hover, onClose]);
  if (!toast) return null;
  const bad = /^couldn['’]t|failed|error/i.test(toast.title);
  return (
    <div role={bad ? "alert" : "status"} onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)} style={{ background: "var(--navy)" }} className="fixed bottom-6 right-6 z-50 flex max-w-sm items-start gap-2.5 rounded-xl py-3 pl-4 pr-2.5 text-white shadow-lg">
      {bad ? <AlertTriangle size="1rem" aria-hidden="true" className="mt-0.5 shrink-0" /> : <Check size="1rem" aria-hidden="true" className="mt-0.5 shrink-0" />}
      <div className="min-w-0 flex-1"><div className="text-sm font-bold">{toast.title}</div>{toast.text && <div className="mt-0.5 text-xs opacity-80">{toast.text}</div>}</div>
      <button type="button" aria-label="Close" onClick={() => { setHover(false); onClose(); }} className="-mt-0.5 flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-white/80 hover:bg-white/15 hover:text-white"><X size="0.875rem" aria-hidden="true" /></button>
    </div>
  );
}

/** A "please wait" cover while an email is sent (the prototype's LoadingOverlay, shared). */
export { LoadingOverlay } from "@/components/ui/load-more";

/* ---------- cells ---------- */
/** Green = yes, red = no. `on: null` = not decided yet: a grey switch with the knob in the middle; the first click says Yes. */
export function YesNoSwitch({ on, onChange, disabled, label, onText = "YES", offText = "NO" }: { on: boolean | null; onChange: (v: boolean) => void; disabled?: boolean; label: string; onText?: string; offText?: string }) {
  // 48 x 24 (was 58 x 28): the same size class as the app's other switches, so a row of them does not dominate the table.
  const width = Math.max(onText.length, offText.length) > 3 ? 72 : 48;
  const unset = on === null;
  return (
    <button type="button" role="switch" aria-checked={unset ? "mixed" : on} aria-label={label} title={`${label}: ${unset ? "not decided yet — click to say Yes" : on ? onText : offText}`} disabled={disabled} onClick={() => onChange(unset ? true : !on)} style={{ width, background: unset ? "var(--border-strong)" : on ? "var(--success-ink)" : "var(--danger-ink)" }} className="relative h-6 shrink-0 cursor-pointer rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-45">
      <span className={`absolute inset-y-0 flex select-none items-center text-[0.5938rem] font-extrabold tracking-normal text-white ${unset ? "right-2" : on ? "left-1.5" : "right-2"}`}>{unset ? "—" : on ? onText : offText}</span>
      <span style={{ transform: `translateX(${unset ? 3 : on ? width - 21 : 3}px)` }} className="absolute left-0 top-[0.1875rem] h-[1.125rem] w-[1.125rem] rounded-full bg-white shadow transition-transform" />
    </button>
  );
}
/** Earlier versions are history: plain values instead of disabled controls. */
export const YesNoText = ({ on }: { on: boolean | null }) => (on === null ? <span className="text-xs font-semibold text-ink-faint">—</span> : <span style={{ color: on ? "var(--success-ink)" : "var(--danger-ink)" }} className="text-xs font-bold">{on ? "Yes" : "No"}</span>);
export const PlainText = ({ children }: { children: ReactNode }) => <span className="text-xs font-semibold text-ink-muted">{children}</span>;
export function DecisionChip({ value, options }: { value: string; options: DecisionMeta[] }) {
  const o = options.find((x) => x.key === value) ?? options[0];
  return <span style={{ color: o.color, background: o.bg }} className="inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-[0.7188rem] font-bold">{o.label}</span>;
}
export const LockNote = () => (
  <div title="Reviewers are assigned to this paper, so its screening can't change here. Use Peer Review instead." className="mt-1 inline-flex items-center gap-1 whitespace-nowrap text-[0.6875rem] text-ink-faint"><Lock size="0.6875rem" aria-hidden="true" /> In peer review</div>
);
/** The row's decision changed and it no longer matches the active filter: it stays until the filter changes. */
export const MovedNote = () => <div style={{ color: "#92400E" }} className="mt-1 text-[0.6563rem] font-semibold leading-tight">Moved out of this filter — stays here until you change the filter</div>;
/** A small line under a cell: the allowed range, or what's wrong (red). */
export const CellHint = ({ bad, children }: { bad?: boolean; children: ReactNode }) => <div style={{ color: bad ? "var(--danger-ink)" : "var(--ink-faint)" }} className="mt-1 whitespace-nowrap text-[0.6563rem] font-semibold">{children}</div>;

/** Checks the decision against the row: Passed while something fails (or the length is missing), or a Revision / Reject with nothing failing. */
export function DecisionWarning({ decision, failing, lengthBlank, noReport }: { decision: string; failing?: CheckItem[]; lengthBlank?: boolean; noReport?: boolean }) {
  let text = ""; let bad = true;
  if (failing) {
    if (decision === "passed" && failing.length) text = `${failing.length} check${failing.length === 1 ? "" : "s"} failing: ${failing.map((i) => i.label).join(", ")}`;
    else if (decision === "passed" && lengthBlank) text = "Length not entered";
    else if (EMAILED.includes(decision) && !failing.length) { text = "No check failed — give the reason in the email"; bad = false; }
  } else if (noReport && ["clear", "revision", "reject"].includes(decision)) text = "No report uploaded";
  if (!text) return null;
  return <div style={{ color: bad ? "var(--danger-ink)" : "var(--ink-faint)" }} className="mt-1 flex items-start gap-1 text-[0.6563rem] font-semibold leading-tight">{bad && <AlertTriangle size="0.6875rem" aria-hidden="true" className="mt-px shrink-0" />} <span>{text}</span></div>;
}

/** The dropdown arrow in the text colour of a coloured select (the global one is slate). */
export const chevronOf = (color: string) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='${/^#[0-9a-f]{3,8}$/i.test(color) ? color : "#64748B"}' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'><path d='m6 9 6 6 6-6'/></svg>`)}")`;
export function DecisionSelect({ value, options, onChange, disabled, title, label }: { value: string; options: DecisionMeta[]; onChange: (v: string) => void; disabled?: boolean; title?: string; label: string }) {
  const o = options.find((x) => x.key === value) ?? options[0];
  return (
    <select value={value} disabled={disabled} title={title} aria-label={label} onChange={(e) => onChange(e.target.value)} style={{ color: o.color, backgroundColor: o.bg, backgroundImage: chevronOf(o.color), backgroundRepeat: "no-repeat", backgroundPosition: "right 0.5rem center", backgroundSize: "0.9rem 0.9rem", border: `1.5px solid ${value === "pending" ? "var(--border)" : "transparent"}` }} className="h-8 w-full cursor-pointer appearance-none rounded-md pl-2 pr-7 text-xs font-bold outline-none disabled:cursor-not-allowed disabled:opacity-60">
      {options.map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}
    </select>
  );
}

/** ID on top, the version under it. The arrow (and the row itself) opens the earlier versions. */
export function IdCell({ paper, n, latest, count, open, onToggle, onOpenCheck, openTitle = "Open this paper's initial check", numberOnly = true }: { numberOnly?: boolean; paper: ChairPaper; n: number; latest: boolean; count: number; open: boolean; onToggle: () => void; onOpenCheck?: (() => void) | null; openTitle?: string }) {
  const canOpen = latest && count > 1;
  const idText = numberOnly ? paperNo(paper.id) : paper.id; // "ISBM-1" → "1"
  return (
    <div className="flex items-start gap-1.5">
      {canOpen ? (
        <button type="button" onClick={onToggle} aria-expanded={open} aria-label={`${open ? "Hide" : "Show"} earlier versions of ${showPaperId(paper.id)}`} style={{ color: open ? "var(--primary)" : "var(--ink-muted)" }} className="-ml-1 inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md hover:bg-primary-soft">
          {open ? <ChevronDown size="0.9375rem" aria-hidden="true" /> : <ChevronRight size="0.9375rem" aria-hidden="true" />}
        </button>
      ) : <span aria-hidden="true" style={{ color: "var(--ink-faint)" }} className={`w-6 shrink-0 text-center ${latest ? "" : "pt-0.5"}`}>{latest ? "" : "└"}</span>}
      <div className="min-w-0">
        {latest && onOpenCheck ? (
          <button type="button" onClick={onOpenCheck} title={openTitle} className="cursor-pointer text-left text-[0.8125rem] font-bold leading-6 text-navy whitespace-nowrap underline-offset-2 hover:text-primary hover:underline">{idText}</button>
        ) : (
          <div style={{ color: latest ? "var(--navy)" : "var(--ink-muted)" }} className="text-[0.8125rem] font-bold leading-6 whitespace-nowrap">{idText}</div>
        )}
        <div className="mt-0.5 flex items-center gap-1.5">
          <span style={{ background: latest ? "var(--primary-soft)" : "var(--muted)", color: latest ? "var(--primary)" : "var(--ink-muted)" }} className="rounded px-1.5 py-0.5 text-[0.6563rem] font-extrabold">V{n}</span>
          {canOpen && <span className="whitespace-nowrap text-[0.6563rem] text-ink-faint">+{count - 1} earlier</span>}
        </div>
      </div>
    </div>
  );
}

/** Title in up to two lines; click it to open the submission's details page. Reading the PDF and downloading it have their own links. */
export function TitleCell({ paper, latest, onOpenDetails, onOpenPdf, onDownload, onOpenCheck, checkTitle = "Everything about this paper's initial check", checkLabel = "Check details", detailsTitle = "Open the submission details" }: { detailsTitle?: string; paper: ChairPaper; latest: boolean; onOpenDetails: () => void; onOpenPdf: () => void; onDownload: () => void; onOpenCheck?: (() => void) | null; checkTitle?: string; checkLabel?: string }) {
  return (
    <div className="min-w-0">
      <button type="button" onClick={onOpenDetails} title={`${paper.title}\n${detailsTitle}`} style={{ color: latest ? "var(--ink)" : "var(--ink-muted)" }} className="cursor-pointer text-left text-[0.8438rem] font-semibold leading-snug underline-offset-2 hover:text-primary hover:underline">{paper.title}</button>
      <div className="mt-1 flex items-center gap-1">
        <button type="button" onClick={onOpenPdf} aria-label="View PDF" title="View PDF" className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-ink-muted hover:bg-primary-soft hover:text-primary"><Eye size="0.875rem" aria-hidden="true" /></button>
        <button type="button" onClick={onDownload} aria-label="Download paper" title="Download paper" className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-ink-muted hover:bg-primary-soft hover:text-primary"><Download size="0.875rem" aria-hidden="true" /></button>
      </div>
      {onOpenCheck && (
        <button type="button" onClick={onOpenCheck} title={checkTitle} className="mt-2 inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md border border-primary-soft-border bg-primary-soft pl-2.5 pr-2 text-[0.7188rem] font-bold text-primary transition-colors hover:border-primary hover:bg-primary hover:text-white">
          <ClipboardCheck size="0.75rem" aria-hidden="true" /> {checkLabel} <ChevronRight size="0.8125rem" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

/** The two figures read from the iThenticate reports, as bare percentages: the first is always Similarity, the second AI (the tooltip says which). Over the conference's limit they turn red; while the reports are being read a loader shows instead. */
export function ReportFigures({ rec, similarityLimit, aiLimit, working, onRead }: { rec: ScreeningRecord | undefined; similarityLimit: number; aiLimit: number; working: string; onRead?: () => void }) {
  if (working) return <span role="status" className="flex items-center justify-center gap-1.5 text-xs font-semibold text-primary"><Spinner size={13} /> {working}</span>;
  const r = rec?.report;
  const sim = r?.similarity ?? null; const ai = r?.ai ?? null;
  const simText = r?.similarityLabel || (sim != null ? `${sim}%` : ""); const aiText = r?.aiLabel || (ai != null ? `${ai}%` : "");
  if (!simText && !aiText) return (
    <span className="flex flex-col items-center gap-1 text-center text-xs text-ink-faint">—
      {onRead && <button type="button" onClick={onRead} title="Read the percentages from the uploaded reports again" className="inline-flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-0.5 text-[0.6875rem] font-semibold text-primary hover:bg-primary-soft"><RefreshCw size="0.6875rem" aria-hidden="true" /> Read</button>}
    </span>
  );
  // One tile per figure: green inside the limit, red over it, grey when the report prints it as "*%" / has none.
  const tile = (label: string, text: string, value: number | null, limit: number) => {
    const over = value != null && value > limit;
    const tone = !text ? { color: "var(--ink-faint)", bg: "var(--muted)" } : over ? { color: "var(--danger-ink)", bg: "var(--danger-soft)" } : value != null ? { color: "var(--success-ink)", bg: "var(--success-soft)" } : { color: "var(--ink-soft)", bg: "var(--muted)" };
    return (
      <span style={{ color: tone.color, background: tone.bg }} title={`${label}: ${text || "not in the report"}${over ? ` — over the limit of ${limit}%` : text ? ` — within the limit of ${limit}%` : ""}`} aria-label={`${label} ${text || "not in the report"}`} className="inline-flex min-w-[3.25rem] justify-center rounded-full px-2.5 py-0.5 text-[0.7813rem] font-extrabold tabular-nums">{text || "—"}</span>
    );
  };
  return <div className="flex flex-col items-center gap-1.5">{tile("Similarity", simText, sim, similarityLimit)}{tile("AI", aiText, ai, aiLimit)}</div>;
}
/** The figure of each report file, in the same row as the file: one slot per file (same height as the file's row), "head" = the upload button / loader row above the files. */
export function ReportFigureSlots({ rec, kinds, head, similarityLimit, aiLimit, working, onRead }: { rec: ScreeningRecord | undefined; kinds: Array<"similarity" | "ai" | "other">; head: boolean; similarityLimit: number; aiLimit: number; working: string; onRead?: () => void }) {
  if (working) return <span role="status" className="flex items-center justify-center gap-1.5 text-xs font-semibold text-primary"><Spinner size={13} /> {working}</span>;
  if (!kinds.length) return <span className="block text-center text-xs text-ink-faint">—</span>;
  const r = rec?.report;
  const sim = r?.similarity ?? null; const ai = r?.ai ?? null;
  const simText = r?.similarityLabel || (sim != null ? `${sim}%` : ""); const aiText = r?.aiLabel || (ai != null ? `${ai}%` : "");
  const none = !simText && !aiText;
  const pill = (label: string, text: string, value: number | null, limit: number) => {
    const over = value != null && value > limit;
    const tone = !text ? { color: "var(--ink-faint)", bg: "var(--muted)" } : over ? { color: "var(--danger-ink)", bg: "var(--danger-soft)" } : value != null ? { color: "var(--success-ink)", bg: "var(--success-soft)" } : { color: "var(--ink-soft)", bg: "var(--muted)" };
    return <span style={{ color: tone.color, background: tone.bg }} title={`${label}: ${text || "not in the report"}${over ? ` — over the limit of ${limit}%` : text ? ` — within the limit of ${limit}%` : ""}`} aria-label={`${label} ${text || "not in the report"}`} className="inline-flex min-w-[3.25rem] justify-center rounded-full px-2.5 py-0.5 text-[0.7813rem] font-extrabold tabular-nums">{text || "—"}</span>;
  };
  return (
    <div className="flex flex-col items-center gap-1.5">
      {head && <div aria-hidden="true" className="h-8" />}
      {kinds.map((k, i) => (
        <div key={i} className="flex h-[2.125rem] items-center justify-center">
          {k === "similarity" ? pill("Similarity", simText, sim, similarityLimit) : k === "ai" ? pill("AI", aiText, ai, aiLimit) : null}
        </div>
      ))}
      {none && onRead && <button type="button" onClick={onRead} title="Read the percentages from the uploaded reports again" className="inline-flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-0.5 text-[0.6875rem] font-semibold text-primary hover:bg-primary-soft"><RefreshCw size="0.6875rem" aria-hidden="true" /> Read</button>}
    </div>
  );
}
export const MISSING_LABEL: Record<string, string> = { title: "title", author_names: "author names", affiliations: "affiliations", abstract: "abstract", keywords: "keywords", references: "references" };
/** Under the upload date: only what needs the chair — a check still running / failed, missing parts. An anonymised PDF has no names by design. */
export function AutoStatus({ auto, doubleBlind = false }: { auto: AutoCheck | null | undefined; doubleBlind?: boolean }) {
  if (!auto) return <div className="mt-1.5 inline-flex items-center gap-1 whitespace-nowrap text-[0.6563rem] font-semibold text-ink-muted"><AlertTriangle size="0.6875rem" aria-hidden="true" /> Check the PDF manually</div>;
  if (auto.status === "running") return <div className="mt-1.5 inline-flex items-center gap-1 whitespace-nowrap text-[0.6563rem] font-semibold text-ink-muted"><Spinner size={11} /> Reading PDF…</div>;
  if (auto.status === "failed") return <div title={auto.error} className="mt-1.5 inline-flex items-center gap-1 whitespace-nowrap text-[0.6563rem] font-semibold text-ink-muted"><AlertTriangle size="0.6875rem" aria-hidden="true" /> Check the PDF manually</div>;
  const missing = (auto.missing ?? []).filter((k) => !(doubleBlind && (k === "author_names" || k === "affiliations"))).map((k) => MISSING_LABEL[k] ?? k);
  if (!missing.length) return null;
  return <div style={{ color: "#B45309" }} className="mt-1.5 text-[0.6563rem] font-semibold leading-tight">Missing: {missing.join(", ")}</div>;
}

const DAY = 86400000;
const parseDay = (label: string | null | undefined) => { const t = Date.parse(label ?? ""); return Number.isNaN(t) ? null : t; };
/** Whole days between an upload date and today (null when the date is unknown). */
export const daysAgo = (label: string | null | undefined): number | null => { const t = parseDay(label); if (t === null) return null; const d = new Date(); d.setHours(0, 0, 0, 0); return Math.round((d.getTime() - t) / DAY); };
export const submittedBucket = (label: string | null | undefined) => { const ago = daysAgo(label); return ago === null ? "older" : ago <= 7 ? "week" : ago <= 30 ? "month" : "older"; };
/** When this version was uploaded, and how long ago — a resubmission says so. */
export function SubmittedCell({ at, n }: { at: string | null | undefined; n: number }) {
  const ago = daysAgo(at);
  return (
    <div className="leading-tight">
      <div className="whitespace-nowrap text-[0.8125rem] font-semibold text-ink">{at || "—"}</div>
      {ago !== null && <div className="mt-1 whitespace-nowrap text-[0.6875rem] text-ink-faint">{n > 1 ? "Resubmitted · " : ""}{ago <= 0 ? "today" : ago === 1 ? "yesterday" : `${ago} days ago`}</div>}
    </div>
  );
}

/** The due date for the author's new version: neutral while there's time, red once it has passed. */
export function DueLine({ deadline }: { deadline: string | undefined }) {
  if (!deadline) return null;
  const late = isOverdue(deadline);
  return (
    <span style={late ? { color: "var(--danger-ink)", background: "var(--danger-soft)" } : { color: "var(--ink-muted)", background: "var(--canvas)" }} className="inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[0.6875rem] font-bold">
      {late ? <AlertTriangle size="0.6875rem" aria-hidden="true" /> : <CalendarClock size="0.6875rem" aria-hidden="true" />} {late ? "Overdue · " : "Due "}{deadline}
    </span>
  );
}

/** `compact`: the list tables show just the paper-plane icon (the title says what it does) so the column stays narrow. */
export function EmailCell({ enabled, sentAt, deadline, onSend, disabledHint, compact = false }: { enabled: boolean; sentAt: string | null; deadline?: string; onSend: (kind?: "last") => void; disabledHint: string; compact?: boolean }) {
  if (sentAt) {
    return (
      <div className="flex flex-col items-center gap-1">
        <span style={{ color: "var(--success-ink)" }} className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-bold"><Check size="0.8125rem" strokeWidth={3} aria-hidden="true" /> Sent · {sentAt}</span>
        <DueLine deadline={deadline} />
        {enabled && (isOverdue(deadline)
          ? <button type="button" onClick={() => onSend("last")} title="The deadline has passed: send the author the last chance email (you can send it as many times as you need)" className="cursor-pointer rounded-md bg-danger-soft px-2 py-0.5 text-[0.6875rem] font-bold text-danger-ink hover:underline">Send last chance</button>
          : <button type="button" onClick={() => onSend()} style={{ color: "var(--primary)" }} className="cursor-pointer text-[0.6875rem] font-semibold hover:underline">Send again</button>)}
      </div>
    );
  }
  return (
    <div className="flex flex-col items-center gap-1">
      <button type="button" onClick={() => onSend()} disabled={!enabled} aria-label="Send Email" title={enabled ? "Write the email to the author" : disabledHint} style={enabled ? { background: "var(--primary)", color: "#FFFFFF" } : { background: "var(--muted)", color: "var(--ink-faint)" }} className={`inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-md text-xs font-bold enabled:hover:bg-primary-hover disabled:cursor-not-allowed ${compact ? "w-8" : "px-3"}`}><Send size="0.75rem" aria-hidden="true" /> {!compact && <span>Send Email</span>}</button>
    </div>
  );
}

/* ---------- table shell: sticky header, a filter under every column title ---------- */
/** `info`: what the column means, shown on hover / focus of the (i) next to the title. `tip`: where the bubble opens. */
export function Th({ label, info, tip = "center", children, className = "", align = "left" }: { label: ReactNode; info?: string; tip?: "left" | "right" | "center"; children?: ReactNode; className?: string; align?: "left" | "center" }) {
  const pos = tip === "left" ? "left-0" : tip === "right" ? "right-0" : "left-1/2 -translate-x-1/2";
  const name = typeof label === "string" ? label : "column";
  return (
    <th style={{ background: "#F8FAFC", boxShadow: "inset 0 -1px 0 var(--border)", color: "var(--ink-muted)" }} className={`sticky top-0 z-10 px-2.5 pb-2 pt-2.5 text-left align-bottom focus-within:z-30 hover:z-30 ${className}`}>
      <div className={`mb-1.5 flex flex-wrap items-center gap-x-1 text-[0.6563rem] font-bold uppercase leading-tight tracking-wider ${align === "center" ? "justify-center" : ""}`}>
        {label}
        {info && (
          <span tabIndex={0} aria-label={`About ${name}`} className="group relative inline-flex cursor-help outline-none">
            <Info size="0.75rem" aria-hidden="true" style={{ color: "var(--ink-faint)" }} className="group-hover:text-primary group-focus:text-primary" />
            <span role="tooltip" style={{ background: "var(--navy)" }} className={`pointer-events-none absolute top-full z-30 mt-1.5 hidden w-64 whitespace-pre-line rounded-lg px-3 py-2 text-left text-[0.7188rem] font-medium normal-case leading-snug tracking-normal text-white shadow-lg group-hover:block group-focus:block ${pos}`}>{info}</span>
          </span>
        )}
      </div>
      {children || <div className="h-7" />}
    </th>
  );
}
export const decisionInfo = (options: DecisionMeta[]) => options.map((d) => `${d.label} — ${d.hint}`).join("\n");
export function FilterSelect({ value, onChange, options, label }: { value: string; onChange: (v: string) => void; options: Array<[string, string] | [string, string, boolean]>; label: string }) {
  return (
    <select value={value} aria-label={label} onChange={(e) => onChange(e.target.value)} style={{ ...CELL_INPUT_ST, color: value === "all" ? "var(--ink-faint)" : "var(--primary)" }} className="h-7 w-full cursor-pointer rounded-md bg-white px-1.5 text-[0.6875rem] font-semibold outline-none">
      {options.map(([k, l, off]) => <option key={k} value={k} disabled={off}>{l}</option>)}
    </select>
  );
}
export function FilterText({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return <input value={value} aria-label={placeholder} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} style={CELL_INPUT_ST} className="h-7 w-full rounded-md bg-white px-2 text-[0.6875rem] font-medium outline-none placeholder:font-normal placeholder:text-slate-400" />;
}
export const YES_NO: Array<[string, string]> = [["all", "All"], ["yes", "Yes"], ["no", "No"]];
export const yesNo = (f: string, v: boolean) => f === "all" || (f === "yes" ? v : !v);
/** Scope: Yes / No / Not set (a paper nobody has judged yet). */
export const SCOPE_FILTER: Array<[string, string]> = [["all", "All"], ["yes", "Yes"], ["no", "No"], ["unset", "Not set"]];
export const scopeMatch = (f: string, v: boolean | null | undefined) => f === "all" || (f === "unset" ? v === null || v === undefined : f === "yes" ? v === true : v === false);
export const SUBMITTED_OPTIONS: Array<[string, string]> = [["all", "All"], ["week", "Last 7 days"], ["month", "8–30 days ago"], ["older", "Older"]];
export const EMAIL_OPTIONS: Array<[string, string]> = [["all", "All"], ["due", "To send"], ["sent", "Sent"], ["overdue", "Overdue"]];

/** The heading of an ID column that sorts: the label with an arrow (first click highest first, second lowest first, third clears). */
export function IdSortLabel({ label, dir, onToggle }: { label: string; dir: "asc" | "desc" | null; onToggle: () => void }) {
  const Icon = !dir ? ArrowUpDown : dir === "asc" ? ArrowUp : ArrowDown;
  const title = !dir ? `Sort by ${label}` : dir === "desc" ? "Highest first · click for lowest first" : "Lowest first · click to clear";
  return (
    <button type="button" onClick={onToggle} title={title} aria-label={`Sort by ${label}`} style={{ color: dir ? "var(--primary)" : "inherit" }} className="inline-flex cursor-pointer items-center gap-1 hover:text-navy">
      {label}
      <Icon size="0.75rem" strokeWidth={2.6} aria-hidden="true" style={{ opacity: dir ? 1 : 0.45 }} className="shrink-0" />
    </button>
  );
}

export function TableFrame({ minWidth, children, empty }: { minWidth: number; children: ReactNode; empty: string | null }) {
  // minWidth 0 = "fit": the columns share the width they are given (percent widths on the headers) and the table never scrolls sideways.
  // A table wider than its box scrolls sideways; while more columns are hidden on the right, a fade and a cue say so (the last column was cut with no sign).
  const box = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);
  const [scrolled, setScrolled] = useState(false); // the list or the page is scrolled down: offer "Back to top"
  // The list is as tall as the screen allows below whatever sits above it, so a short header leaves room for more rows.
  const [room, setRoom] = useState<number | null>(null);
  const measure = useCallback(() => {
    const el = box.current;
    if (el) { setMore(el.scrollWidth - el.clientWidth - el.scrollLeft > 4); setScrolled(el.scrollTop > 160 || window.scrollY > 160); }
  }, []);
  const fit = useCallback(() => {
    const el = box.current;
    if (el) setRoom(Math.max(320, Math.round(window.innerHeight - (el.getBoundingClientRect().top + window.scrollY) - 16)));
  }, []);
  useLayoutEffect(() => { fit(); }, [fit, children]);
  useEffect(() => {
    window.addEventListener("resize", fit);
    window.addEventListener("scroll", measure, { passive: true });
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(fit);
    ro?.observe(document.body);
    return () => { window.removeEventListener("resize", fit); window.removeEventListener("scroll", measure); ro?.disconnect(); };
  }, [fit, measure]);
  const toTop = () => { box.current?.scrollTo({ top: 0, behavior: "smooth" }); window.scrollTo({ top: 0, behavior: "smooth" }); };
  useEffect(() => {
    measure();
    const el = box.current;
    if (!el || typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [measure, children]);
  return (
    <div style={CARD} className="relative overflow-hidden rounded-2xl bg-white">
      <div ref={box} onScroll={measure} style={{ maxHeight: room ?? "calc(100vh - 13.75rem)", minHeight: 320 }} className="overflow-auto">
        {/* Fixed layout: every column keeps its set width; a long title wraps (taller row). */}
        <table style={{ minWidth: minWidth ? `${minWidth / 16}rem` : undefined, tableLayout: "fixed" }} className={`w-full border-separate border-spacing-0 text-sm ${minWidth ? "" : "max-lg:min-w-[60rem]"}`}>{children}</table>
        {empty && <div className="py-16 text-center text-sm text-ink-faint">{empty}</div>}
      </div>
      {scrolled && (
        <button type="button" onClick={toTop} title="Back to the top of the list" className="fixed bottom-6 right-6 z-30 inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full bg-navy px-4 text-xs font-bold text-white shadow-lg transition-colors hover:bg-primary"><ArrowUpToLine size="0.875rem" aria-hidden="true" /> Back to top</button>
      )}
      {more && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 flex w-14 items-center justify-end bg-gradient-to-l from-white via-white/80 to-transparent pr-2">
          <ChevronRight size="1.125rem" className="text-ink-muted" />
        </div>
      )}
    </div>
  );
}

export function Toolbar({ summary, filtersOn, onClear, moved = 0, onRefresh, children }: { summary: ReactNode; filtersOn: boolean; onClear: () => void; moved?: number; onRefresh: () => void; children?: ReactNode }) {
  return (
    <div className="mb-3 flex flex-wrap items-center gap-2">
      <div className="flex flex-wrap items-center gap-1.5">{summary}</div>
      <div className="ml-auto flex items-center gap-2">
        {children}
        {moved > 0 && (
          <button type="button" onClick={onRefresh} title="Re-apply the filters to the list" style={{ color: "#92400E", background: "#FFFBEB", border: "1px solid #FCD9A8" }} className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-xs font-semibold hover:bg-[#FEF3C7]"><RefreshCw size="0.8125rem" aria-hidden="true" /> {moved} changed row{moved === 1 ? "" : "s"} no longer match{moved === 1 ? "es" : ""} · Refresh list</button>
        )}
        {filtersOn && <button type="button" onClick={onClear} style={{ color: "var(--ink-soft)", border: "1px solid var(--border)" }} className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-white px-3 text-xs font-semibold hover:text-primary"><FilterX size="0.8125rem" aria-hidden="true" /> Clear filters</button>}
      </div>
    </div>
  );
}
/** Count chips above the table — click one to filter the Decision column. */
export function SummaryChip({ label, count, color, bg, active, onClick }: { label: string; count: number; color: string; bg: string; active: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active} style={{ color, background: bg, outline: active ? `2px solid ${color}` : "none" }} className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-full px-2.5 text-xs font-bold">
      {label} <span className="tabular-nums opacity-80">{count}</span>
    </button>
  );
}

/** Tick papers (or "select all" in the header), then pick a decision for all of them at once. */
export function BulkBar({ count, options, onPick, onClear, children }: { count: number; options: DecisionMeta[]; onPick: (d: DecisionMeta) => void; onClear: () => void; children?: ReactNode }) {
  if (!count) return null;
  return (
    <div style={{ background: "var(--navy)" }} className="mb-3 flex flex-wrap items-center gap-2.5 rounded-xl px-4 py-2.5 text-white">
      <span className="whitespace-nowrap text-sm font-bold">{count} selected</span>
      <span aria-hidden="true" className="h-5 w-px bg-white/20" />
      <span className="text-xs font-semibold opacity-80">Set decision:</span>
      {options.map((d) => <button key={d.key} type="button" onClick={() => onPick(d)} style={{ background: d.bg, color: d.color }} className="h-7 cursor-pointer rounded-full px-2.5 text-xs font-bold hover:brightness-95">{d.label}</button>)}
      <div className="ml-auto flex items-center gap-2">{children}<button type="button" onClick={onClear} className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg px-2.5 text-xs font-semibold hover:bg-white/10"><X size="0.8125rem" aria-hidden="true" /> Clear selection</button></div>
    </div>
  );
}

/** Header / row checkbox. Rows pass the range-select props (Shift + click, drag); the header passes onChange. */
export function SelectBox({ checked, onChange, label, disabled, indeterminate, ...rest }: { checked: boolean; onChange?: (on: boolean) => void; label: string; disabled?: boolean; indeterminate?: boolean } & Record<string, unknown>) {
  return (
    <input type="checkbox" aria-label={label} title={label} checked={checked} disabled={disabled} onChange={onChange ? (e) => onChange(e.target.checked) : () => undefined} ref={(el) => { if (el) el.indeterminate = !!indeterminate; }} className="h-4 w-4 cursor-pointer accent-primary disabled:cursor-not-allowed" {...rest} />
  );
}

/* ---------- popups ---------- */
export function ScreeningModal({ title, subtitle, onClose, children, footer, width = 640 }: { title: string; subtitle?: string; onClose: () => void; children: ReactNode; footer?: ReactNode; width?: number }) {
  useEffect(() => { const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); }; window.addEventListener("keydown", onKey); return () => window.removeEventListener("keydown", onKey); }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: "rgba(15,23,42,0.45)" }} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-label={title} data-modal="" style={{ maxWidth: width }} className="flex max-h-[90vh] w-full flex-col rounded-2xl bg-white shadow-2xl">
        <div className="ui-modal-head flex items-start gap-3 rounded-t-2xl px-5 py-4">
          <div className="min-w-0 flex-1"><h3 className="text-base font-extrabold text-navy">{title}</h3>{subtitle && <p className="mt-0.5 truncate text-xs text-ink-muted">{subtitle}</p>}</div>
          <button type="button" onClick={onClose} aria-label="Close" className="cursor-pointer rounded-md p-1 text-ink-faint hover:bg-canvas"><X size="1.125rem" aria-hidden="true" /></button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="ui-modal-foot flex items-center justify-end gap-2 rounded-b-2xl px-5 py-3.5">{footer}</div>}
      </div>
    </div>
  );
}
export const Btn = ({ primary, children, ...rest }: { primary?: boolean; children: ReactNode } & React.ButtonHTMLAttributes<HTMLButtonElement>) => (
  <button type="button" {...rest} style={primary ? { background: "var(--primary)", color: "#FFFFFF" } : { border: "1px solid var(--border)", color: "var(--ink-soft)" }} className={cn("inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg px-4 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-50", primary ? "enabled:hover:bg-primary-hover" : "bg-white hover:bg-canvas")}>{children}</button>
);

/** The "Screening Settings" button in the page header (the prototype's SettingsButton: 36 px, soft text). */
export function ScreeningSettingsButton({ href, onClick, open }: { href?: string; onClick?: () => void; open?: boolean }) {
  if (onClick) {
    return (
      <button type="button" onClick={onClick} aria-expanded={open} style={{ border: "1px solid var(--border)", color: open ? "var(--primary)" : "var(--ink-soft)" }} className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-white px-3.5 text-sm font-semibold hover:text-primary">
        <Settings2 size="0.875rem" aria-hidden="true" /> Screening Settings
      </button>
    );
  }
  return (
    <Link href={href ?? "#"} style={{ border: "1px solid var(--border)", color: "var(--ink-soft)" }} className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-white px-3.5 text-sm font-semibold hover:text-primary">
      <Settings2 size="0.875rem" aria-hidden="true" /> Screening Settings
    </Link>
  );
}

/* ---------- reports: what was recorded for one version ---------- */
import type { ScreeningCriteria, ScreeningRecord } from "@/types/chair";
import { CHECK_DECISIONS, PLAG_DECISIONS, blankCheck, evaluateCheck, plagDecisionOf, reportFilesOf } from "../screening";
import { checkDecisionOf } from "../stage";

/** One step's recorded decision, as a badge (+ who/when and what that decision means). */
export function DecisionLine({ decision, by, at, sent }: { decision: DecisionMeta; by?: string; at?: string; sent: boolean }) {
  return (
    <div className="mb-2.5 flex flex-wrap items-center gap-2">
      <span style={{ color: decision.color, background: decision.bg }} className="rounded-full px-2.5 py-1 text-xs font-bold">{decision.label}</span>
      {at && <span className="text-xs text-ink-faint">{by || "Conference Chair"} · {at}</span>}
      {decision.key !== "pending" && !(sent && EMAILED.includes(decision.key)) && <span className="w-full text-xs text-ink-muted">{decision.hint}</span>}
    </div>
  );
}
export const ReportRow = ({ ok, icon, label, value }: { ok?: boolean; icon?: ReactNode; label: string; value: string }) => (
  <li className="flex items-center gap-3 px-3.5 py-2.5">
    <span style={{ background: icon ? "var(--muted)" : ok ? "var(--success-soft)" : "var(--danger-soft)", color: icon ? "var(--ink-soft)" : ok ? "var(--success-ink)" : "var(--danger-ink)" }} className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full">{icon || (ok ? <Check size="0.75rem" strokeWidth={3} aria-hidden="true" /> : <X size="0.75rem" strokeWidth={3} aria-hidden="true" />)}</span>
    <span className="flex-1 text-sm font-semibold text-ink">{label}</span>
    <span style={{ color: ok || icon ? "var(--ink-muted)" : "var(--danger-ink)" }} className="break-all text-right text-xs font-semibold">{value}</span>
  </li>
);
export const SentNote = ({ title, reasons, note }: { title: string; reasons?: string[]; note?: string }) => (
  <div style={{ background: "#FFF4E5", color: "#92400E" }} className="mt-3 rounded-lg px-3.5 py-2.5 text-xs">
    <div className="mb-1 font-bold">{title}</div>
    {(reasons ?? []).map((r) => <div key={r}>• {r}</div>)}
    {note && <div className="mt-1 italic">“{note}”</div>}
  </div>
);
const REPORT_LIST = "divide-y divide-line rounded-xl";

/** What was recorded at the initial check for a version: the decision, the checklist and any correction request. */
export function InitialCheckSection({ rec, criteria }: { rec: ScreeningRecord | undefined; criteria: ScreeningCriteria }) {
  const check = { ...blankCheck(criteria), ...(rec?.check ?? {}) };
  const decision = CHECK_DECISIONS.find((d) => d.key === checkDecisionOf(rec)) ?? CHECK_DECISIONS[0];
  const corr = rec?.correction;
  return (
    <>
      <DecisionLine decision={decision} by={rec?.check?.by} at={rec?.check?.at} sent={!!(rec?.check?.emailedAt || corr?.emailedAt)} />
      <ul style={{ border: "1px solid var(--border)" }} className={REPORT_LIST}>{evaluateCheck(check, criteria).map((it) => <ReportRow key={it.key} ok={it.ok} label={it.label} value={it.value} />)}</ul>
      {corr && <SentNote title={`Correction emailed ${corr.emailedAt || corr.at}${corr.deadline ? ` · due ${corr.deadline}` : ""}`} reasons={corr.reasons} note={corr.note} />}
    </>
  );
}
/** What was recorded at the plagiarism check: the decision, the iThenticate scores and report file, and any revision / reject email. */
export function PlagiarismSection({ rec, criteria }: { rec: ScreeningRecord | undefined; criteria: ScreeningCriteria }) {
  const decision = PLAG_DECISIONS.find((d) => d.key === plagDecisionOf(rec)) ?? PLAG_DECISIONS[0];
  const report = rec?.report;
  const files = reportFilesOf(rec);
  const score = (value: number | null | undefined, limit: number) => (typeof value === "number" ? { ok: value <= limit, value: `${value}% (limit ${limit}%)` } : { ok: true, value: "Not recorded" });
  const sim = score(report?.similarity, criteria.similarityLimit), ai = score(report?.ai, criteria.aiLimit);
  const o = rec?.outcome;
  return (
    <>
      <DecisionLine decision={decision} by={o?.by} at={o?.at} sent={!!o?.emailedAt} />
      {report ? (
        <ul style={{ border: "1px solid var(--border)" }} className={REPORT_LIST}>
          <ReportRow ok={sim.ok} label="Similarity" value={sim.value} />
          <ReportRow ok={ai.ok} label="AI-generated text" value={ai.value} />
          <ReportRow icon={<FileText size="0.75rem" aria-hidden="true" />} label="Report file" value={files.length ? files.join(", ") : "None attached"} />
        </ul>
      ) : <div style={{ background: "var(--canvas)", border: "1px solid var(--border)" }} className="rounded-xl px-3.5 py-2.5 text-sm text-ink-soft">No iThenticate report added yet.</div>}
      {o && ((o.reasons?.length ?? 0) > 0 || o.note || o.emailedAt) && <SentNote title={o.emailedAt ? `Emailed ${o.emailedAt}${o.deadline ? ` · due ${o.deadline}` : ""}` : "Not emailed yet"} reasons={o.reasons} note={o.note} />}
    </>
  );
}
/** Plagiarism check › "Initial Check" column: what was recorded for that version. */
export function InitialReportModal({ paper, n, rec, criteria, onClose }: { paper: ChairPaper; n: number; rec: ScreeningRecord | undefined; criteria: ScreeningCriteria; onClose: () => void }) {
  return (
    <ScreeningModal title={`Initial Check Report — V${n}`} subtitle={`${showPaperId(paper.id)} · ${paper.title}`} onClose={onClose} width={560} footer={<Btn onClick={onClose}>Close</Btn>}>
      <InitialCheckSection rec={rec} criteria={criteria} />
    </ScreeningModal>
  );
}

/** A decision for several papers is never applied straight away: the chair sees what will happen first. */
export function BulkConfirmModal({ decision, total, change, notes, onConfirm, onClose, emailable, defaultDue }: { decision: DecisionMeta; total: number; change: number; notes: string[]; onConfirm: (o: { sendEmails: boolean; dueIso: string }) => void; onClose: () => void; emailable: boolean; defaultDue: string }) {
  const [sendEmails, setSendEmails] = useState(true);
  const [dueIso, setDueIso] = useState(defaultDue);
  const willEmail = emailable && sendEmails && change > 0;
  return (
    <ScreeningModal title="Confirm decision change" subtitle={`${total} paper${total === 1 ? "" : "s"} selected`} onClose={onClose} width={560} footer={<><Btn onClick={onClose}>Cancel</Btn><Btn primary disabled={!change || (willEmail && decision.key === "revision" && !dueIso)} onClick={() => onConfirm({ sendEmails: willEmail, dueIso })}>{willEmail ? <Send size="0.875rem" aria-hidden="true" /> : <Check size="0.875rem" aria-hidden="true" />} Yes, change {change}{willEmail ? " & email authors" : ` to ${decision.label}`}</Btn></>}>
      <p className="mb-3 text-sm leading-relaxed text-ink">
        {change ? <>Do you really want to change the decision of <b>{change} paper{change === 1 ? "" : "s"}</b> to <span style={{ color: decision.color, background: decision.bg }} className="whitespace-nowrap rounded-full px-2 py-0.5 font-bold">{decision.label}</span>?</> : <>None of the selected papers can be changed to <b>{decision.label}</b>.</>}
      </p>
      <p className="mb-3 text-xs text-ink-muted">{decision.label}: {decision.hint}</p>
      {notes.length > 0 ? <ul className="list-disc space-y-1.5 pl-5 text-sm text-ink-soft">{notes.map((t) => <li key={t}>{t}</li>)}</ul> : <p className="text-sm text-ink-soft">All {change} will change to {decision.label}.</p>}
      {emailable && change > 0 && (
        <div style={{ border: "1px solid var(--primary-soft-border)" }} className="mt-4 rounded-xl bg-primary-soft px-4 py-3">
          <label className="flex cursor-pointer items-start gap-2.5">
            <input type="checkbox" checked={sendEmails} onChange={(e) => setSendEmails(e.target.checked)} className="mt-0.5 h-4 w-4 cursor-pointer accent-primary" />
            <span>
              <span className="block text-sm font-bold text-navy">Email the {change} author{change === 1 ? "" : "s"} now</span>
              <span className="mt-0.5 block text-xs text-ink-muted">Each gets the standard email for their paper — what to fix and the report. Untick to send them one by one from the Send Email column instead.</span>
            </span>
          </label>
          {sendEmails && decision.key === "revision" && (
            <label className="mt-3 flex items-center gap-2 pl-6"><span className="text-xs font-bold text-ink-soft">New version due by</span><input type="date" value={dueIso} onChange={(e) => setDueIso(e.target.value)} style={CELL_INPUT_ST} className={`${CELL_INPUT} h-8 text-xs`} /></label>
          )}
        </div>
      )}
    </ScreeningModal>
  );
}

