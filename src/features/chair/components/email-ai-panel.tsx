"use client";

import { Loader2, Sparkles, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { INPUT_CLASS } from "@/components/ui/field";
import { DATA_SOURCE } from "@/lib/config";
import { writeEmailTemplate, type EmailDraft, type EmailTone } from "@/services/paper-ai";
import { emailPreviewDoc } from "../email-preview";

const WRITING_STEPS = ["Reading what you asked for…", "Choosing the right merge fields…", "Writing the subject and message…", "Polishing the wording…"];
const IMPROVING_STEPS = ["Reading your email…", "Keeping the merge fields that matter…", "Improving the wording…", "Polishing the result…"];
const LINES = ["w-2/5", "w-full", "w-11/12", "w-4/5", "w-full", "w-3/5"];

/** What the chair sees while Smart Assist works: a sparkle that breathes, a status line that moves on every few seconds and a faint email taking shape. */
function WritingLoader({ improving }: { improving: boolean }) {
  const steps = improving ? IMPROVING_STEPS : WRITING_STEPS;
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = window.setInterval(() => setI((n) => Math.min(n + 1, steps.length - 1)), 2600);
    return () => window.clearInterval(t);
  }, [steps.length]);
  return (
    <div role="status" aria-live="polite" className="mt-3 overflow-hidden rounded-xl border border-primary/20 bg-white">
      <div className="flex items-center gap-3 bg-gradient-to-r from-primary-soft to-white px-4 py-3">
        <span className="relative flex h-9 w-9 shrink-0 items-center justify-center">
          <span className="absolute inset-0 animate-ping rounded-full bg-primary/20" aria-hidden="true" />
          <span className="relative flex h-9 w-9 items-center justify-center rounded-full bg-white shadow-sm ring-1 ring-primary/25"><Sparkles size="1.0625rem" className="animate-pulse text-primary" aria-hidden="true" /></span>
        </span>
        <div className="min-w-0">
          <p className="text-[0.8125rem] font-bold text-navy">{improving ? "Smart Assist is improving your email" : "Smart Assist is writing your email"}</p>
          <p key={i} className="mt-0.5 truncate text-xs text-ink-muted">{steps[i]}</p>
        </div>
      </div>
      <div className="space-y-2.5 px-4 pb-4 pt-3" aria-hidden="true">
        <div className="h-3 w-3/5 animate-pulse rounded-full bg-primary/15" />
        {LINES.map((w, n) => <div key={n} style={{ animationDelay: `${n * 140}ms` }} className={`h-2.5 animate-pulse rounded-full bg-muted ${w}`} />)}
      </div>
    </div>
  );
}

const TONES: Array<[EmailTone, string]> = [["formal", "Formal"], ["friendly", "Friendly"], ["short", "Short"], ["polite", "Polite"], ["urgent", "Urgent"], ["encouraging", "Encouraging"], ["appreciative", "Appreciative"], ["apologetic", "Apologetic"]];

/** "Write with AI" for an email in Email Templates: the chair says what the email is for (and the tone), Smart Assist writes the subject and message with this email's merge fields, and it is only put into the editor when the chair clicks "Use this email" (nothing is saved until Save). */
/** The eye-catching button that opens the panel (top right of the message, level with Edit / Preview). */
export function EmailAiButton({ open, hasText, onClick }: { open: boolean; hasText: boolean; onClick: () => void }) {
  if (DATA_SOURCE !== "api") return null;
  return (
    <button type="button" onClick={onClick} aria-expanded={open} className="group inline-flex h-9 cursor-pointer items-center gap-2 rounded-xl bg-gradient-to-r from-primary to-[#9b5cf6] px-4 text-[0.8125rem] font-bold text-white shadow-md shadow-primary/30 transition-all hover:-translate-y-px hover:shadow-lg hover:shadow-primary/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
      <Sparkles size="0.9375rem" aria-hidden="true" className="transition-transform group-hover:rotate-12" /> {open ? "Hide AI writer" : hasText ? "Improve or write with AI" : "Write with AI"}
    </button>
  );
}

export function EmailAiPanel({ open, onOpenChange, conferenceId, emailKey, label, about, subject, body, conferenceName, acronym, onUse }: {
  open: boolean; onOpenChange: (open: boolean) => void; conferenceId: string; emailKey: string; label: string; about: string; subject: string; body: string; conferenceName: string; acronym: string;
  onUse: (draft: { subject: string; body: string }) => void;
}) {
  const [instruction, setInstruction] = useState("");
  const [tone, setTone] = useState<EmailTone>("formal");
  // With text already in the editor the chair can improve it or write a fresh email instead.
  const hasText = body.replace(/<[^>]*>/g, "").trim().length > 0;
  const [improve, setImprove] = useState(true);
  const [state, setState] = useState<{ status: "idle" | "loading" | "error"; message: string }>({ status: "idle", message: "" });
  const [draft, setDraft] = useState<EmailDraft | null>(null);
  const run = useRef(0);
  const improving = hasText && improve;
  const generate = async () => {
    const id = ++run.current;
    setState({ status: "loading", message: "" });
    try {
      const d = await writeEmailTemplate({ conferenceId, emailKey, label, about, instruction: instruction.trim(), tone, ...(improving ? { currentSubject: subject, currentBody: body } : {}) });
      if (id !== run.current) return;
      setDraft(d);
      setState({ status: "idle", message: "" });
    } catch (e) {
      if (id !== run.current) return;
      setState({ status: "error", message: e instanceof Error ? e.message : "Smart Assist couldn't write this email. Please try again." });
    }
  };
  const close = () => { run.current++; onOpenChange(false); setDraft(null); setState({ status: "idle", message: "" }); };

  if (!open) return null;
  const loading = state.status === "loading";
  const needsText = !improving && !instruction.trim();
  return (
    <div className="mb-4 rounded-xl border border-primary/25 bg-primary-soft/40 p-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-bold text-navy"><Sparkles size="0.8125rem" aria-hidden="true" className="text-primary" /> Write with AI</div>
        <button type="button" onClick={close} aria-label="Close Write with AI" className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-ink-faint hover:bg-white hover:text-navy"><X size="0.875rem" aria-hidden="true" /></button>
      </div>
      {hasText && (
        <div role="group" aria-label="What to do" className="mt-2.5 inline-flex gap-1 rounded-lg border border-line bg-white p-0.5">
          {([[true, "Improve what I have"], [false, "Write a new one"]] as const).map(([v, t]) => <button key={t} type="button" aria-pressed={improve === v} onClick={() => setImprove(v)} className={`h-6 cursor-pointer rounded-md px-3 text-[0.7188rem] font-bold ${improve === v ? "bg-navy text-white" : "text-ink-muted hover:text-navy"}`}>{t}</button>)}
        </div>
      )}
      <label htmlFor="et-ai-ask" className="mb-1.5 mt-2.5 block text-xs font-semibold text-ink-muted">{improving ? "What should be better?" : "What is this email for?"} <span className="font-normal text-ink-faint">{improving ? "(optional)" : "— who gets it, why, what they must do"}</span></label>
      <textarea id="et-ai-ask" value={instruction} maxLength={2000} rows={3} onChange={(e) => setInstruction(e.target.value)} placeholder={improving ? "Make it shorter and friendlier, and mention the deadline" : "Remind authors that camera-ready papers are due, and tell them where to upload"} className={`${INPUT_CLASS} resize-y`} />
      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-ink-muted">Tone</span>
        <div role="group" aria-label="Tone" className="inline-flex flex-wrap gap-1 rounded-lg border border-line bg-white p-0.5">
          {TONES.map(([v, t]) => <button key={v} type="button" aria-pressed={tone === v} onClick={() => setTone(v)} className={`h-6 cursor-pointer rounded-md px-3 text-[0.7188rem] font-bold ${tone === v ? "bg-navy text-white" : "text-ink-muted hover:text-navy"}`}>{t}</button>)}
        </div>
        <Button onClick={() => void generate()} disabled={loading || needsText} className="ml-auto">{loading ? <><Loader2 size="0.875rem" className="animate-spin" aria-hidden="true" /> {improving ? "Improving…" : "Writing…"}</> : draft ? "Write again" : improving ? "Improve" : "Write email"}</Button>
      </div>
      <p className="mt-2 text-[0.7188rem] text-ink-faint">Only this email&apos;s merge fields are used. Nothing changes until you click “Use this email”, and nothing is saved until you press Save.</p>
      {loading && <WritingLoader improving={improving} />}
      {state.status === "error" && <p role="alert" className="mt-2 text-xs font-semibold text-danger-ink">{state.message}</p>}
      {draft && !loading && (
        <div className="mt-3">
          <iframe title="Email written by AI" sandbox="" srcDoc={emailPreviewDoc(draft.subject, draft.body, conferenceName, acronym, {})} className="block h-[22.5rem] w-full rounded-xl border border-line bg-canvas" />
          {draft.removedFields.length > 0 && <p className="mt-2 text-[0.7188rem] text-ink-muted">Left out because this email has no value for {draft.removedFields.map((f) => `{{${f}}}`).join(", ")}.</p>}
          <div className="mt-2.5 flex flex-wrap justify-end gap-2">
            <Button variant="outline" onClick={() => setDraft(null)}>Discard</Button>
            <Button onClick={() => { onUse({ subject: draft.subject, body: draft.body }); close(); }}>Use this email</Button>
          </div>
        </div>
      )}
    </div>
  );
}
