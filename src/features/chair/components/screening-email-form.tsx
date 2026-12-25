"use client";

import { AlertTriangle, Check, ChevronDown, ExternalLink, Mail, Paperclip, Plus, RefreshCw, Send, X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { frameEmailHtml } from "@/lib/email-frame";
import { reportKindOfName } from "@/lib/paper-files";
import { getChairService, type PlagiarismEmailVersion, type ScreeningEmailPreview } from "@/services/chair";
import type { ChairAuthor, ChairEmailLog, ScreeningReminder } from "@/types/chair";
import { fromIsoDay, toIsoDay, type CheckItem } from "../screening";
import { composeScreeningDraft, EMAIL_KINDS, plagiarismStepOf, SCREENING_EMAIL_KEYS, serverKindOf, type EmailKind } from "../screening-email";
import { composePlagiarismDraft, type PlagiarismDraftContext } from "../plagiarism-notice";

/* The email the author gets for a screening decision (the prototype's EmailDraftModal): it opens as a ready draft with the paper's ID and title,
   what to fix, the due date and the report, and the chair can edit the subject and the message (or look at it as the author will). The email type
   (Main / Reminder / Last chance) unlocks its later two once the main email has gone; "Also email co-authors" sends each co-author their own copy.
   Above the draft: what the authors of this paper were already sent. The email server sends exactly this subject and message; the greeting's
   first name is filled in for each author. */

export interface ScreeningSendInput { note: string; deadline: string; share: boolean; co: boolean; kind: "main" | "reminder" | "last" | "final"; subject: string; body: string; /** Report files the chair took off this email (they stay on the paper). */ skipFiles: string[];
  /** Plagiarism revision emails: the version shown and sent (its reminders follow it). */ emailVersion?: PlagiarismEmailVersion; /** Plagiarism check passed email: the version's plagiarism report goes with it. */ attachReport?: boolean }

export interface ScreeningEmailFormProps {
  stage: "initial" | "plag";
  slug: string;
  paperDbId: string;
  paperId: string;
  n: number;
  title: string;
  acronym: string;
  /** The conference's name (the preview's header). */
  confName: string;
  authors: ChairAuthor[];
  reject: boolean;
  /** The optional "Plagiarism check passed" email (the decision was set to Clear). */
  clear?: boolean;
  problems: string[];
  /** The Initial Check's findings, shown as "Initial Check Report — included in the email" (Initial Check only). */
  items?: CheckItem[];
  /** A report can be shared with the email (Plagiarism Check, revision). */
  hasReport: boolean;
  reportFiles: string[];
  /** The due date as people read it ("Nov 20, 2026"). */
  defaultDue: string;
  /** Open on this email (the chair pressed "Send last chance"); the main email otherwise. */
  startKind?: EmailKind;
  /** The timeline's reminders (Revision / Correction timeline): shown with the dates they will go out on. */
  reminder?: ScreeningReminder;
  /** The deadline the author was already given (ISO day, "" when none yet): the automatic reminders count back from it. */
  savedDue?: string;
  /** Plagiarism Check: the report's figures, the conference's limits and details: the main email is then the standard similarity / AI email. */
  plag?: PlagiarismDraftContext;
  /** The main email of this request has already gone out (so a reminder or a last chance can follow). */
  sent: boolean;
  /** The chair's note saved with the decision, kept as it is. */
  note: string;
  onClose: () => void;
  onSend: (input: ScreeningSendInput) => void;
  busy: boolean;
  error: string;
}

const FIELD = "w-full rounded-lg border-[1.5px] border-line bg-white px-3 text-[0.8125rem] outline-none focus:border-primary";
const stamp = (iso: string) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? "—" : d.toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }); };
const firstOf = (name: string) => name.replace(/^(Dr\.?|Prof\.?|Mr\.?|Ms\.?|Mrs\.?)\s+/i, "").trim().split(/\s+/)[0] || "Author";
const esc = (v: string) => v.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" } as Record<string, string>)[c] ?? c);
/** Plain text as the email's HTML: a blank line starts a paragraph, a single line break stays one. */
const paragraphs = (text: string) => text.split(/\r?\n\s*\r?\n/).map((p) => p.trim()).filter(Boolean).map((p) => `<p>${esc(p).replace(/\r?\n/g, "<br>")}</p>`).join("");

function Pills<T extends string>({ label, value, options, onPick }: { label: string; value: T; options: Array<{ key: T; text: ReactLabel }>; onPick: (k: T) => void }) {
  return (
    <div role="tablist" aria-label={label} className="mb-2 flex gap-1.5">
      {options.map((o) => <button key={o.key} type="button" role="tab" aria-selected={value === o.key} onClick={() => onPick(o.key)} className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-bold ${value === o.key ? "border-navy bg-navy text-white" : "border-line bg-white text-ink-soft"}`}>{o.text}</button>)}
    </div>
  );
}
type ReactLabel = ReactNode;

/** A label of the settings panel. */
const SideTitle = ({ children }: { children: ReactNode }) => <h3 className="mb-2 text-[0.7813rem] font-bold text-ink-soft">{children}</h3>;

/** What was already sent to this paper's authors, folded: a count and the last one; opened, this step's emails or all of them. */
function SentBefore({ logs, label, keys }: { logs: ChairEmailLog[]; label: string; keys: string[] }) {
  const focused = logs.filter((l) => l.templateKey && keys.includes(l.templateKey));
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"focus" | "all">("focus");
  const last = logs[0];
  const shown = tab === "focus" ? focused : logs;
  return (
    <div className="border-t border-line pt-4">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full cursor-pointer items-center gap-2 text-left">
        <Mail size="0.875rem" aria-hidden="true" className="shrink-0 text-primary" />
        <span className="text-[0.7813rem] font-bold text-ink">Sent before</span>
        <span className="truncate text-xs text-ink-muted">{focused.length ? `${focused.length} ${label.toLowerCase()} email${focused.length === 1 ? "" : "s"}` : `none for this step`}{logs.length > focused.length ? ` · ${logs.length} in all` : ""}</span>
        <ChevronDown size="0.9375rem" aria-hidden="true" style={{ transform: open ? "rotate(180deg)" : "none" }} className="ml-auto shrink-0 text-ink-faint transition-transform" />
      </button>
      {!open && last && <p className="mt-1 pl-[1.375rem] text-[0.7188rem] text-ink-faint">Last on {stamp(last.createdAt)}</p>}
      {open && (
        <div className="mt-2.5">
          <Pills label="Which emails" value={tab} onPick={setTab} options={[{ key: "focus", text: <>{label} <span className="opacity-70">{focused.length}</span></> }, { key: "all", text: <>All <span className="opacity-70">{logs.length}</span></> }]} />
          {shown.length === 0 ? <p className="py-1 text-xs text-ink-faint">{tab === "focus" ? `No ${label.toLowerCase()} email sent for this paper yet.` : "No email sent yet."}</p> : (
            <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-white">
              {shown.map((l) => {
                const ok = l.status !== "failed";
                return (
                  <li key={l.id} className="px-3 py-2">
                    <div className="flex items-start gap-2">
                      <span className={`mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full ${ok ? "bg-success-soft text-success-ink" : "bg-danger-soft text-danger-ink"}`}>{ok ? <Check size="0.625rem" strokeWidth={3} aria-hidden="true" /> : <X size="0.625rem" strokeWidth={3} aria-hidden="true" />}</span>
                      <div className="min-w-0 flex-1"><div className="break-words text-xs font-semibold leading-snug text-ink">{l.subject}</div><div className="mt-0.5 text-[0.6875rem] text-ink-muted">To {l.toName || l.toEmail || "—"} · {stamp(l.createdAt)} · <span className={ok ? "text-success-ink" : "font-semibold text-danger-ink"}>{ok ? "Sent" : "Not sent"}</span></div></div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

/** The date `n` days before an ISO day, as an ISO day ("" when there is no due date). */
const daysBefore = (iso: string, n: number) => {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y) return "";
  const t = new Date(y, m - 1, d); t.setDate(t.getDate() - n);
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
};
const shortDay = (iso: string) => { const [y, m, d] = iso.split("-").map(Number); return y ? new Date(y, m - 1, d).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : ""; };

/**
 * What happens after this email, as a timeline: this email, the reminders that are ON in the timeline with their dates (the due date
 * minus their days, so they move with it), and the Last chance, which is always the chair's to send.
 */
function NextSteps({ reminder, due, current }: { reminder: ScreeningReminder; due: string; current: EmailKind }) {
  const today = new Date(); const todayIso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const steps: Array<{ key: EmailKind; title: string; detail: string; when: string; state: "now" | "on" | "off" | "manual" }> = [
    { key: "main", title: "First email", detail: "", when: current === "main" ? "Today" : "", state: current === "main" ? "now" : "on" },
    ...([[1, reminder.reminder1Enabled, reminder.reminder1Days], [2, reminder.reminder2Enabled, reminder.reminder2Days]] as const).map(([n, on, days]) => {
      const iso = due && on ? daysBefore(due, days) : "";
      const passed = Boolean(iso) && iso < todayIso;
      return { key: (n === 1 ? "reminder" : "reminder2") as EmailKind, title: `Reminder ${n}`, detail: !on ? "off" : passed ? "date passed, not sent" : days === 0 ? "last day" : `${days} day${days === 1 ? "" : "s"} before`, when: iso && !passed ? shortDay(iso) : "", state: (!on || passed ? "off" : "on") as "on" | "off" };
    }),
    { key: "last", title: "Last chance", detail: "you send it", when: due ? `after ${shortDay(due)}` : "", state: current === "last" ? "now" : "manual" },
  ];
  return (
    <div>
      <SideTitle>What happens next</SideTitle>
      <ol className="space-y-0.5">
        {steps.map((s) => (
          <li key={s.key} className={`grid grid-cols-[14px_minmax(0,1fr)_auto] items-baseline gap-2.5 rounded-md px-1 py-1 text-[0.7813rem] ${s.key === current ? "bg-white" : ""}`}>
            <span aria-hidden="true" className={`block h-2.5 w-2.5 translate-y-px rounded-full ${s.state === "now" ? "bg-navy" : s.state === "on" ? "bg-primary" : s.state === "manual" ? "border-2 border-primary bg-white" : "bg-line"}`} />
            <span className={s.state === "off" ? "text-ink-faint" : "text-ink"}><b className="font-semibold">{s.key === current ? "This email" : s.title}</b>{s.key === current && s.title !== "First email" ? <span className="text-ink-faint"> · {s.title}</span> : null}{s.detail ? <span className="text-ink-faint"> · {s.detail}</span> : null}</span>
            <span className="whitespace-nowrap text-[0.7188rem] text-ink-faint">{s.when}</span>
          </li>
        ))}
      </ol>
      <p className="mt-1.5 text-[0.7188rem] leading-relaxed text-ink-faint">Reminders go by themselves at 8:00 in each author&apos;s time zone, only if no new version has arrived.</p>
    </div>
  );
}

/** Why a version is suggested: the server's line (Initial Check), else the report's figures against the conference's limits. */
function suggestionReason(f: ScreeningEmailPreview["figures"], note?: string): string {
  if (note) return note;
  if (!f || (f.similarity == null && f.ai == null)) return "No figures could be read from the attached report.";
  const part = (name: string, v: number | null, limit: number) => (v == null ? `${name} not read` : `${name} ${v}% (limit ${limit}%)`);
  return `Report: ${part("similarity", f.similarity, f.similarityLimit)}, ${part("AI content", f.ai, f.aiLimit)}.`;
}
const noFigures = (f: ScreeningEmailPreview["figures"]) => Boolean(f) && f!.similarity == null && f!.ai == null;

/** Emails with versions (Plagiarism Check revision, Initial Check correction): the reason, i.e. which version goes to the author. The one
 *  that fits the check is picked first; the chair can choose another. */
function ReasonPicker({ addHref, versions, shown, suggested, figures, note, fromLabel, busy, onPick, simple = false }: { simple?: boolean; addHref: string; versions: NonNullable<ScreeningEmailPreview["versions"]>; shown: PlagiarismEmailVersion; suggested?: PlagiarismEmailVersion; figures: ScreeningEmailPreview["figures"]; note?: string; fromLabel: string; busy: boolean; onPick: (v: PlagiarismEmailVersion) => void }) {
  return (
    <div>
      <SideTitle>{simple ? "Wording" : "Reason"}</SideTitle>
      <div role="radiogroup" aria-label={simple ? "Wording" : "Reason"} className="space-y-1.5">
        {versions.map((v) => {
          const on = v.id === shown;
          return (
            <button key={v.id} type="button" role="radio" aria-checked={on} disabled={busy} title={v.hint} onClick={() => onPick(v.id)} className={`grid w-full cursor-pointer grid-cols-[16px_minmax(0,1fr)_auto] items-center gap-2.5 rounded-lg border bg-white px-3 py-2 text-left text-[0.8125rem] font-semibold transition-colors disabled:cursor-wait ${on ? "border-primary text-navy shadow-[inset_0_0_0_1px_var(--primary)]" : "border-line text-ink-soft hover:border-primary"}`}>
              <span aria-hidden="true" className={`block h-4 w-4 rounded-full border-2 ${on ? "border-[5px] border-primary" : "border-line"}`} />
              <span className="truncate">{v.label}</span>
              {!simple && v.id === suggested ? <span className="whitespace-nowrap rounded-full bg-success-soft px-2 py-0.5 text-[0.6563rem] font-bold text-success-ink">{fromLabel}</span> : <span />}
            </button>
          );
        })}
        <a href={addHref} target="_blank" rel="noopener" title={simple ? "Opens Email Templates with the new wording form open (a new tab); come back here and the list updates" : "Opens Email Templates with the new reason form open (a new tab); come back here and the list updates"} className="flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-primary text-[0.7813rem] font-semibold text-primary hover:bg-primary-soft"><Plus size="0.875rem" aria-hidden="true" /> {simple ? "Add your own wording" : "Add a reason"}</a>
      </div>
      {!simple && <p className={`mt-2 rounded-lg px-2.5 py-2 text-[0.7188rem] leading-relaxed ${!note && noFigures(figures) ? "bg-warning-soft font-semibold text-warning-ink" : "text-ink-muted"}`}>
        {suggestionReason(figures, note)}
        {suggested && shown !== suggested ? " You picked another reason; its reminders will use it too." : ""}
      </p>}
    </div>
  );
}

/** An email's framed HTML as a sandboxed preview document (no scripts, no outside requests). */
const emailDoc = (framed: string) => `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self' https: data:; style-src 'unsafe-inline'"><base target="_blank"><style>body{margin:0;background:#F8FAFC;font-family:Arial,Helvetica,sans-serif}</style></head><body>${framed}</body></html>`;

/** One line of the email's header: a fixed label column, then its value. */
const HeadRow = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="grid grid-cols-1 gap-1 border-b border-line py-2.5 sm:grid-cols-[84px_minmax(0,1fr)] sm:gap-3">
    <span className="pt-0.5 text-[0.7813rem] font-semibold text-ink-faint">{label}</span>
    <div className="min-w-0">{children}</div>
  </div>
);
const initials = (name: string) => name.replace(/^(Dr\.?|Prof\.?|Mr\.?|Ms\.?|Mrs\.?)\s+/i, "").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "?";
const Person = ({ a }: { a: ChairAuthor }) => (
  <span className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-line bg-white py-0.5 pl-0.5 pr-2.5 text-[0.7813rem]">
    <span aria-hidden="true" className="flex h-[1.375rem] w-[1.375rem] shrink-0 items-center justify-center rounded-full bg-primary-soft text-[0.625rem] font-bold text-primary">{initials(a.name)}</span>
    <span className="truncate font-semibold text-ink">{a.name}</span>
    <span className="hidden truncate text-ink-faint md:inline">{a.email}</span>
  </span>
);

export function ScreeningEmailForm(p: ScreeningEmailFormProps) {
  // A rejection and a "plagiarism check passed" email are single emails: no reminders, no due date, no co-authors.
  const plain = p.reject || Boolean(p.clear);
  const primaries = p.authors.filter((a) => a.corresponding && a.email);
  const to = primaries.length ? primaries : p.authors.filter((a) => a.email).slice(0, 1);
  const coAuthors = p.authors.filter((a) => a.email && !to.includes(a));
  const greet = firstOf(to[0]?.name ?? "");
  // Once the first email has gone, the window opens on the step that follows (Reminder 1; the History below then moves it on to the step after the last one sent).
  // (The pages always pass "main" unless the chair pressed "Send last chance": only an explicit other step is a choice.)
  const askedKind = p.startKind && p.startKind !== "main" ? p.startKind : undefined;
  // A reminder switched off in the timeline is skipped: the window goes to the next step that is on.
  const stepOn = (k: EmailKind) => !((k === "reminder" && p.reminder?.reminder1Enabled === false) || (k === "reminder2" && p.reminder?.reminder2Enabled === false));
  const stepOrder: EmailKind[] = ["main", "reminder", "reminder2", "last"];
  const firstOnFrom = (from: number): EmailKind => stepOrder.slice(from).find(stepOn) ?? "last";
  const [kind, setKind] = useState<EmailKind>(askedKind ? (stepOn(askedKind) ? askedKind : "main") : p.sent && !plain ? firstOnFrom(1) : "main");
  const touchedKind = useRef(false);
  const [due, setDue] = useState(toIsoDay(p.defaultDue));
  // The report always goes with a Plagiarism Check email when one was added (attached, and shown on the author's page).
  const share = p.hasReport;
  const [co, setCo] = useState(false);
  // Report files the chair took off this email with the cross (they stay on the paper and on the author's page).
  const [dropped, setDropped] = useState<string[]>([]);
  // "Plagiarism check passed" email: the version's plagiarism report goes with it unless the chair switches this off (on by default).
  const [attachReport, setAttachReport] = useState(true);
  // The Similarity report first, the AI report second (anything else after them).
  const reportRank = { similarity: 0, ai: 1, other: 2 } as const;
  const orderedFiles = [...p.reportFiles].sort((a, b) => reportRank[reportKindOfName(a)] - reportRank[reportKindOfName(b)]);
  const [edited, setEdited] = useState(false);
  const [preview, setPreview] = useState(false);
  const [history, setHistory] = useState<ChairEmailLog[] | null>(null);
  const compose = (k: EmailKind, dueIso: string, shareReport: boolean) => (p.clear ? { subject: `Plagiarism check passed – ${p.paperId}`, body: `Dear ${greet},\n\nGood news: your paper has passed the plagiarism check and now moves on to peer review.\n\nPaper ID: ${p.paperId}\nTitle: ${p.title}\n\nWe'll be in touch once there's a decision.\n\nBest regards,\nThe ${p.confName} Team` } : p.plag && p.stage === "plag" && !plain ? composePlagiarismDraft({ acronym: p.acronym, paperId: p.paperId, dueIso, confName: p.confName, ctx: p.plag, step: plagiarismStepOf(k) }) : composeScreeningDraft({
    reject: p.reject, kind: k, greet, paperId: p.paperId, n: p.n, title: p.title, acronym: p.acronym, problems: p.problems,
    due: plain || !dueIso ? "" : fromIsoDay(dueIso), reportFiles: shareReport ? p.reportFiles : [],
  }));
  const first = compose(kind, due, p.hasReport);
  const [subject, setSubject] = useState(first.subject);
  const [body, setBody] = useState(first.body);

  // The draft follows the due date and the report until the chair edits the words; after that their words stay.
  const redo = (k: EmailKind, dueIso: string, shareReport: boolean) => { const c = compose(k, dueIso, shareReport); setSubject(c.subject); setBody(c.body); };
  const changeDue = (iso: string) => { setDue(iso); if (!edited) redo(kind, iso, share); };
  const changeKind = (k: EmailKind) => {
    if (k === kind) return;
    touchedKind.current = true;
    if (edited && !window.confirm("Switching the email type rewrites the message and drops your edits. Continue?")) return;
    setKind(k); setEdited(false); redo(k, due, share);
  };

  // The steps already sent (from the paper's email history): the window opens on the next one.
  const stepKeys = SCREENING_EMAIL_KEYS[p.stage].slice(0, 4);
  const sentLogs = (history ?? []).filter((l) => l.status !== "failed" && stepKeys.includes(l.templateKey ?? ""));
  const mainSentAt = sentLogs.filter((l) => l.templateKey === stepKeys[0]).map((l) => l.createdAt).sort().at(-1);
  const stepSentAt = (k: EmailKind) => sentLogs.filter((l) => l.templateKey === stepKeys[stepOrder.indexOf(k)]).map((l) => l.createdAt).sort().at(-1);
  const lastStep = sentLogs.reduce((n, l) => Math.max(n, stepKeys.indexOf(l.templateKey ?? "")), -1);
  useEffect(() => {
    if (!history || !p.sent || plain || askedKind || touchedKind.current || lastStep < 0) return;
    const next = firstOnFrom(Math.min(lastStep + 1, 3));
    if (next === kind) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setKind(next); redo(next, due, share);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [history]);

  useEffect(() => {
    let cancelled = false;
    getChairService().then(async (s) => (s.loadPaperEmails ? s.loadPaperEmails(p.slug, p.paperDbId) : (await s.loadEmailLogs(p.slug)).filter((x) => x.submissionId === p.paperDbId))).then((l) => { if (!cancelled) setHistory(l.sort((a, b) => b.createdAt.localeCompare(a.createdAt))); }).catch(() => { if (!cancelled) setHistory([]); });
    return () => { cancelled = true; };
  }, [p.slug, p.paperDbId]);

  // Own backend: the email shown is the one the server renders from the conference's template, for this email type and due date. A change made in
  // Email Templates therefore shows here at once, and what is shown is what is sent (the server writes the email; the words here are not sent).
  const [server, setServer] = useState<ScreeningEmailPreview | null>(null);
  // The version the chair picked (null: the one the server suggests / the paper was sent before).
  const [pick, setPick] = useState<PlagiarismEmailVersion | null>(null);
  const [serverState, setServerState] = useState<"idle" | "loading">("idle");
  const [reload, setReload] = useState(0);
  const serverStage = p.reject ? "reject" : p.clear ? "clear" : p.stage === "plag" ? "revision" : "correction";
  const serverKind = plain ? "main" : serverKindOf(kind);
  // A reminder goes by the deadline the author was already given; the other emails by the date being chosen here.
  const previewDue = plain || ((kind === "reminder" || kind === "reminder2") && p.sent) ? "" : due;
  useEffect(() => {
    let cancelled = false;
    getChairService().then(async (s) => {
      if (!s.previewScreeningEmail) return;
      setServerState("loading");
      try {
        const m = await s.previewScreeningEmail(p.paperDbId, p.n, { stage: serverStage, kind: serverKind, deadline: previewDue || undefined, ...(pick ? { emailVersion: pick } : {}), ...(p.clear && attachReport ? { attachReport: true } : {}) });
        if (!cancelled) { setServer(m); setServerState("idle"); }
      } catch { if (!cancelled) { setServer(null); setServerState("idle"); } }
    }).catch(() => undefined);
    return () => { cancelled = true; };
  }, [p.paperDbId, p.n, serverStage, serverKind, previewDue, reload, pick, attachReport, p.clear]);
  // "Edit wording" opens the email's template in another tab (a new wording, or a new reason of your own): coming back to this one reads the email and its reasons again.
  useEffect(() => {
    let last = Date.now();
    const again = () => { if (document.visibilityState !== "visible" || Date.now() - last < 1500) return; last = Date.now(); setReload((r) => r + 1); };
    window.addEventListener("focus", again);
    document.addEventListener("visibilitychange", again);
    return () => { window.removeEventListener("focus", again); document.removeEventListener("visibilitychange", again); };
  }, []);
  const live = server !== null && !server.off; // the server's email is shown (read-only)
  const shownSubject = live ? server.subject : subject;
  const templateKey = p.reject ? "deskRejection" : p.clear ? "screeningPassed" : `${p.stage === "plag" ? "screeningRevision" : "screeningCorrection"}${{ main: "", reminder: "Reminder", reminder2: "LastChance", last: p.stage === "plag" ? "Final" : "LastChance" }[kind]}`;
  const templateHref = `/chair/${encodeURIComponent(p.slug)}/settings/email-templates?template=${encodeURIComponent(server?.templateKey || templateKey)}&back=${encodeURIComponent(typeof window === "undefined" ? "" : window.location.pathname)}&backLabel=${encodeURIComponent(p.stage === "plag" ? "Plagiarism Check" : "Initial Check")}`;

  const count = to.length + (co && !plain ? coAuthors.length : 0);
  const k = plain ? "main" : kind;
  // Once the main email has gone, the reminders follow the deadline it gave; before that, the date being chosen now.
  const remindDue = p.sent && p.savedDue ? p.savedDue : due;
  const auto = !plain && (kind === "reminder" || kind === "reminder2"); // Reminder 1 / 2 go out by themselves (the timeline), nothing to write or send here
  const autoOn = kind === "reminder" ? p.reminder?.reminder1Enabled !== false : p.reminder?.reminder2Enabled !== false;
  const autoDays = kind === "reminder" ? p.reminder?.reminder1Days ?? 0 : p.reminder?.reminder2Days ?? 0;
  const label = p.stage === "initial" ? "Initial check" : "Plagiarism check";
  const attached = p.stage === "plag" ? orderedFiles.filter((name) => !dropped.includes(name)) : [];
  // The paper itself goes with the email when the template's "Attach the paper (PDF)" is on: shown in the Attached row like the reports.
  const paperFiles = live ? (server?.attachments ?? []).filter((n) => !orderedFiles.includes(n)) : [];
  const paperChips = paperFiles.length > 0 && (
    <div className="mt-2 flex flex-wrap gap-2">
      {paperFiles.map((name) => (
        <span key={name} className="inline-flex max-w-full items-center gap-2 rounded-lg border border-line bg-white py-1.5 pl-2 pr-3 text-[0.7813rem]">
          <span aria-hidden="true" className="flex h-7 w-6 shrink-0 items-center justify-center rounded bg-danger-ink text-[0.5313rem] font-bold text-white">PDF</span>
          <span className="min-w-0"><span className="block truncate font-semibold text-ink">{name}</span><span className="block text-[0.6875rem] text-ink-muted">The paper</span></span>
        </span>
      ))}
    </div>
  );
  const previewDoc = () => emailDoc(live ? server.html : frameEmailHtml(paragraphs(body), { title: subject.replace(/^\[[^\]]*\]\s*/, "") }));
  // The greeting names the first author; every author is greeted by their own name.
  const send = () => {
    const mine = `Dear ${greet},`;
    const text = body.startsWith(mine) ? `Dear {{first_name}},${body.slice(mine.length)}` : body;
    p.onSend({ note: p.note, deadline: plain ? "" : fromIsoDay(due), share: p.stage === "plag" && !p.clear && p.hasReport, co: co && !plain, kind: serverKindOf(k), subject: subject.trim(), body: text, skipFiles: dropped, ...(p.clear && attachReport ? { attachReport: true } : {}), ...(server?.version ? { emailVersion: server.version } : {}) });
  };
  const kinds = EMAIL_KINDS.filter((o) => !((o.key === "reminder" && p.reminder?.reminder1Enabled === false) || (o.key === "reminder2" && p.reminder?.reminder2Enabled === false)));
  const sendLabel = p.busy ? "Sending…" : k === "main" ? `Send to ${count} ${count === 1 ? "author" : "authors"}` : k === "last" ? `Send last chance${count > 1 ? ` (${count})` : ""}` : `Send reminder${count > 1 ? ` (${count})` : ""}`;

  return (
    <div className="flex h-full flex-col">
      {/* The window's body: on a laptop the email and the settings scroll side by side; on a narrow screen it is one column, settings last. */}
      <div className="min-h-0 flex-1 overflow-y-auto lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:overflow-hidden">
        {/* ---- The email, as the author gets it ---- */}
        <section aria-label="The email" className="flex min-w-0 flex-col px-5 pb-4 pt-1 sm:px-6 lg:overflow-y-auto">
          <HeadRow label="To">
            {to.length === 0 ? <span className="text-[0.8125rem] font-semibold text-danger-ink">No author of this paper has an email address on file.</span> : <div className="flex flex-wrap gap-1.5">{to.map((a) => <Person key={a.email} a={a} />)}</div>}
            {!plain && coAuthors.length > 0 && (
              <label className="mt-2 flex cursor-pointer items-start gap-2 text-[0.7813rem] text-ink-muted">
                <input type="checkbox" checked={co} onChange={(e) => setCo(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[var(--primary)]" />
                <span>Also send this same email to the {coAuthors.length} co-author{coAuthors.length === 1 ? "" : "s"} <span className="text-ink-faint">(each greeted by name)</span></span>
              </label>
            )}
            {co && !plain && <div className="mt-2 flex flex-wrap gap-1.5">{coAuthors.map((a) => <Person key={a.email} a={a} />)}</div>}
          </HeadRow>
          <HeadRow label="Subject">
            {server !== null
              ? <p className="break-words text-[0.9063rem] font-semibold leading-snug text-navy">{serverState === "loading" && !server.subject ? "Loading…" : shownSubject}</p>
              : <input value={subject} onChange={(e) => { setSubject(e.target.value); setEdited(true); }} maxLength={300} aria-label="Subject" className={`${FIELD} h-9`} />}
          </HeadRow>
          {p.stage === "plag" && !p.clear && (
            <HeadRow label="Attached">
              {p.reportFiles.length === 0 ? (
                <p className="inline-flex items-center gap-1.5 rounded-lg bg-danger-soft px-3 py-2 text-xs font-semibold text-danger-ink"><AlertTriangle size="0.8125rem" aria-hidden="true" /> No plagiarism report is uploaded for V{p.n}. Upload it in the table first.</p>
              ) : (
                <>
                  <div className="flex flex-wrap gap-2">
                    {attached.map((name) => {
                      const warn = noFigures(server?.figures);
                      return (
                        <span key={name} className={`inline-flex max-w-full items-center gap-2 rounded-lg border py-1.5 pl-2 pr-1 text-[0.7813rem] ${warn ? "border-warning-ink/40 bg-warning-soft" : "border-line bg-white"}`}>
                          <span aria-hidden="true" className="flex h-7 w-6 shrink-0 items-center justify-center rounded bg-danger-ink text-[0.5313rem] font-bold text-white">PDF</span>
                          <span className="min-w-0"><span className="block truncate font-semibold text-ink">{name}</span>{warn && <span className="block text-[0.6875rem] font-semibold text-warning-ink">No similarity or AI figures found in this file</span>}</span>
                          <button type="button" onClick={() => setDropped((d) => [...d, name])} aria-label={`Leave ${name} out of this email`} title="Leave out of this email (it stays on the paper)" className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-ink-faint hover:bg-canvas hover:text-danger-ink"><X size="0.875rem" aria-hidden="true" /></button>
                        </span>
                      );
                    })}
                  </div>
                  {dropped.length > 0 && <p className="mt-1.5 text-xs text-ink-muted">{attached.length === 0 ? "No report goes with this email; it stays on the author’s paper page. " : ""}<button type="button" onClick={() => setDropped([])} className="cursor-pointer font-semibold text-primary hover:underline">Attach the removed {dropped.length === 1 ? "file" : "files"} again</button></p>}
                </>
              )}
              {paperChips}
            </HeadRow>
          )}
          {p.stage === "initial" && paperFiles.length > 0 && <HeadRow label="Attached">{paperChips}</HeadRow>}
          {p.clear && (
            <HeadRow label="Attached">
              {p.reportFiles.length === 0 ? (
                <p className="text-xs text-ink-muted">No plagiarism report is uploaded for V{p.n}, so there is no report to send.</p>
              ) : (
                <label className="flex flex-wrap items-center gap-2 text-[0.7813rem] font-semibold text-ink-muted">
                  <Switch label="Send the plagiarism report with this email" checked={attachReport} onChange={setAttachReport} />
                  Send the plagiarism report{p.reportFiles.length > 1 ? "s" : ""} with this email
                  <span className="font-normal text-ink-faint">(off: only the email goes)</span>
                </label>
              )}
              {attachReport && p.reportFiles.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {p.reportFiles.map((name) => (
                    <span key={name} className="inline-flex max-w-full items-center gap-2 rounded-lg border border-line bg-white py-1.5 pl-2 pr-3 text-[0.7813rem]">
                      <span aria-hidden="true" className="flex h-7 w-6 shrink-0 items-center justify-center rounded bg-danger-ink text-[0.5313rem] font-bold text-white">PDF</span>
                      <span className="min-w-0"><span className="block truncate font-semibold text-ink">{name}</span><span className="block text-[0.6875rem] text-ink-muted">Plagiarism report</span></span>
                    </span>
                  ))}
                </div>
              )}
              {paperChips}
            </HeadRow>
          )}
          {p.stage === "initial" && (p.items?.length ?? 0) > 0 && (
            <HeadRow label="Report">
              <ul className="grid gap-x-4 sm:grid-cols-2">
                {p.items!.map((it) => (
                  <li key={it.key} className="flex items-center gap-2 py-1 text-xs">
                    <span className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full ${it.ok ? "bg-success-soft text-success-ink" : "bg-danger-soft text-danger-ink"}`}>{it.ok ? <Check size="0.625rem" strokeWidth={3} aria-hidden="true" /> : <X size="0.625rem" strokeWidth={3} aria-hidden="true" />}</span>
                    <span className="font-semibold text-ink">{it.label}</span>
                    <span className={`ml-auto text-right ${it.ok ? "text-ink-muted" : "text-danger-ink"}`}>{it.value}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-1 text-[0.6875rem] text-ink-faint">Included in the email.</p>
            </HeadRow>
          )}

          {/* The message fills the rest of the column (at least 340px tall). */}
          <div className="flex min-h-[26.25rem] flex-1 flex-col pt-3 lg:min-h-[21.25rem]">
            <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <span className="text-[0.7813rem] font-semibold text-ink-faint">Message</span>
              <span className="text-[0.7188rem] text-ink-faint">{auto ? (autoOn ? "Goes out by itself — nothing to send now" : "Switched off in the timeline") : server !== null ? (serverState === "loading" ? "Loading the email…" : "Exactly as the author receives it") : preview ? "As the author will see it" : edited ? "Edited by you" : "A ready draft — change any part"}</span>
              <span className="flex-1" />
              {server !== null && (
                <>
                  <a href={templateHref} target="_blank" rel="noopener" title="The words come from this email's template; change them there (opens in a new tab)" className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs font-bold text-primary hover:bg-primary-soft">Edit wording <ExternalLink size="0.75rem" aria-hidden="true" /></a>
                  <button type="button" onClick={() => setReload((n) => n + 1)} disabled={serverState === "loading"} aria-label="Show the email again" title="Show the email again after changing its wording" className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-ink-muted hover:bg-canvas hover:text-primary disabled:cursor-wait"><RefreshCw size="0.875rem" aria-hidden="true" className={serverState === "loading" ? "animate-spin" : ""} /></button>
                </>
              )}
              {server === null && !auto && <Pills label="Message view" value={preview ? "preview" : "edit"} onPick={(v) => setPreview(v === "preview")} options={[{ key: "edit", text: "Edit" }, { key: "preview", text: "Preview" }]} />}
            </div>
            {server?.off && <p className="mb-2 rounded-lg bg-danger-soft px-3 py-2 text-xs font-semibold text-danger-ink">This email is turned off in Email Templates, so nothing is sent. Turn it on there first.</p>}
            {auto && !autoOn ? (
              <p className="rounded-lg border border-line bg-canvas px-4 py-6 text-center text-[0.8125rem] text-ink-muted">Reminder {kind === "reminder" ? 1 : 2} is switched off in the {p.stage === "plag" ? "Revision" : "Correction"} timeline, so it is not sent.</p>
            ) : server !== null || preview || auto ? (
              <iframe title="Email preview" sandbox="" srcDoc={auto && !live && p.plag && p.stage === "plag" ? emailDoc(frameEmailHtml(paragraphs(composePlagiarismDraft({ acronym: p.acronym, paperId: p.paperId, dueIso: remindDue, confName: p.confName, ctx: p.plag, step: plagiarismStepOf(kind) }).body), { title: "" })) : previewDoc()} className="block min-h-0 w-full flex-1 rounded-xl border border-line bg-canvas" />
            ) : (
              <textarea value={body} onChange={(e) => { setBody(e.target.value); setEdited(true); }} maxLength={20000} aria-label="Message" className={`${FIELD} min-h-0 flex-1 resize-none px-4 py-3 leading-relaxed`} />
            )}
            {!auto && <p className="mt-1.5 text-[0.6875rem] text-ink-faint">Each author gets their own copy, greeted by name.</p>}
            {live && server && server.attachPaper === false && <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[0.7188rem] text-ink-faint"><Paperclip size="0.75rem" aria-hidden="true" /> The paper is not sent with this email. Switch on “Attach the paper (PDF)” in <a href={templateHref} target="_blank" rel="noopener" className="font-semibold text-primary hover:underline">Edit wording</a>.</p>}
          </div>
        </section>

        {/* ---- The settings that decide the email ---- */}
        <aside aria-label="Email settings" className="space-y-5 border-t border-line bg-canvas px-5 py-4 lg:overflow-y-auto lg:border-l lg:border-t-0">
          {!plain && (
            <div>
              <SideTitle>Email</SideTitle>
              <div role="radiogroup" aria-label="Email" className="grid grid-cols-2 gap-1.5">
                {kinds.map((o) => {
                  const on = kind === o.key;
                  return <button key={o.key} type="button" role="radio" aria-checked={on} onClick={() => changeKind(o.key)} title={o.hint} className={`h-9 cursor-pointer truncate rounded-lg border px-2.5 text-[0.7813rem] font-semibold transition-colors ${on ? "border-primary bg-white text-navy shadow-[inset_0_0_0_1px_var(--primary)]" : "border-line bg-white text-ink-soft hover:border-primary"}`}>{o.key === "main" ? "First email" : o.label}</button>;
                })}
              </div>
              {p.sent && <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-success-soft px-2.5 py-1.5 text-[0.7188rem] font-semibold text-success-ink"><Check size="0.8125rem" aria-hidden="true" /> First email sent{mainSentAt ? ` on ${stamp(mainSentAt)}` : ""}</p>}
              {kind !== "main" && stepSentAt(kind) && <p className="mt-1.5 inline-flex items-center gap-1.5 rounded-lg bg-success-soft px-2.5 py-1.5 text-[0.7188rem] font-semibold text-success-ink"><Check size="0.8125rem" aria-hidden="true" /> {EMAIL_KINDS.find((o) => o.key === kind)?.label} already sent on {stamp(stepSentAt(kind)!)}</p>}
              {p.sent && kind === "main" && <p className="mt-1.5 text-[0.7188rem] font-semibold text-warning-ink">The author already has this email. Sending it again emails them a second time.</p>}
              <p className="mt-1.5 text-[0.7188rem] text-ink-faint">{EMAIL_KINDS.find((o) => o.key === kind)?.hint}{!p.sent && kind !== "main" ? <span className="font-semibold text-warning-ink"> · The first email hasn&apos;t been sent yet.</span> : null}</p>
            </div>
          )}

          {p.clear && (
            <div>
              <SideTitle>Plagiarism check passed</SideTitle>
              <p className="text-[0.7813rem] leading-relaxed text-ink-muted">A short good-news email: the paper moves on to peer review. Authors are not told this unless you send it. Keep the standard wording, or add your own below. To send the paper (PDF) with it, switch on “Attach the paper (PDF)” in Edit wording. The plagiarism report can be sent too: use the switch under Attached.</p>
              {p.sent && <p className="mt-2 text-[0.7188rem] font-semibold text-warning-ink">The author already has this email. Sending it again emails them a second time.</p>}
            </div>
          )}

          {!auto && server?.versions && server.version && <ReasonPicker simple={Boolean(p.clear)} addHref={`${templateHref}&add=1`} versions={server.versions} shown={server.version} suggested={server.suggestedVersion} figures={server.figures} note={server.suggestionNote} fromLabel={p.stage === "plag" ? "From report" : "From check"} busy={serverState === "loading"} onPick={setPick} />}

          {!plain && !auto && (
            <div>
              <SideTitle>New version due by</SideTitle>
              <input type="date" value={due} onChange={(e) => changeDue(e.target.value)} aria-label="New version due by" className={`${FIELD} h-10 bg-white text-[0.8438rem] font-semibold`} />
            </div>
          )}
          {auto && autoOn && (
            <div>
              <SideTitle>Goes out on</SideTitle>
              <p className="text-[0.8125rem] text-ink"><b>{remindDue ? fromIsoDay(daysBefore(remindDue, autoDays)) : "once a due date is set"}</b> <span className="text-ink-faint">· {autoDays === 0 ? "the last day" : `${autoDays} day${autoDays === 1 ? "" : "s"} before the deadline`}</span></p>
              <p className="mt-1 text-[0.7188rem] leading-relaxed text-ink-faint">Only if the author hasn&apos;t sent the {p.stage === "plag" ? "revised" : "corrected"} version by then.</p>
            </div>
          )}

          {!plain && p.reminder && <NextSteps reminder={p.reminder} due={remindDue} current={kind} />}

          {history && <SentBefore logs={history} label={label} keys={SCREENING_EMAIL_KEYS[p.stage]} />}
        </aside>
      </div>

      {/* ---- Always in view ---- */}
      <div className="shrink-0 border-t border-line bg-white px-5 py-3 sm:px-6">
        {p.error && <p role="alert" className="mb-2 text-sm font-semibold text-danger-ink">{p.error}</p>}
        <div className="flex flex-wrap items-center gap-2">
          <span className="hidden text-xs text-ink-muted sm:inline">{auto ? "Sent automatically — nothing to do here." : `${count} email${count === 1 ? "" : "s"}${p.stage === "plag" && !p.clear ? ` · ${attached.length} attachment${attached.length === 1 ? "" : "s"}` : ""}${!plain && p.reminder && (p.reminder.reminder1Enabled || p.reminder.reminder2Enabled) ? " · reminders on" : ""}`}</span>
          <span className="flex-1" />
          <Button variant="outline" onClick={p.onClose} disabled={p.busy}>{auto ? "Close" : "Cancel"}</Button>
          {!auto && <Button disabled={p.busy || to.length === 0 || !subject.trim() || !body.trim() || (!plain && !due)} onClick={send}><Send size="0.875rem" aria-hidden="true" /> {sendLabel}</Button>}
        </div>
      </div>
    </div>
  );
}
