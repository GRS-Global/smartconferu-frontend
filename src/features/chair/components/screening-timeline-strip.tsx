"use client";

import { AlertTriangle, Bell, Clock, Mail } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Switch } from "@/components/ui/switch";
import { getChairService } from "@/services/chair";
import type { ScreeningCriteria, ScreeningReminder, ScreeningReminders } from "@/types/chair";

/* Initial Check / Plagiarism Check › the timeline strip (the same as Peer Review's "Review timeline"): how many days the authors get to send the corrected /
   revised version, and when they are reminded. Edit opens the editor in place; there is no Save button: a change is saved once every field is valid (after a
   short pause) and "Done" closes it. The days are the screening criteria's (correctionDays / revisionDays, also in Conference Settings › Submissions); the reminders
   go out from the daily job to the authors of papers that were sent back with a deadline and have not uploaded a new version since. */

const CARD = { border: "1px solid var(--border)", boxShadow: "var(--shadow-card)" } as const;
export type ScreeningStage = "initialCheck" | "plagiarism";
const COPY: Record<ScreeningStage, { title: string; verb: string; noun: string; reminder1: string; reminder2: string }> = {
  initialCheck: { title: "Correction timeline", verb: "correct", noun: "corrected version", reminder1: "“Reminder” email: the correction is still due, with the date.", reminder2: "“Last chance” email: today is the deadline and the corrected version is still missing." },
  plagiarism: { title: "Revision timeline", verb: "revise", noun: "revised version", reminder1: "“Reminder” email: the revision is still due, with the date.", reminder2: "“Last chance” email: today is the deadline and the revised version is still missing." },
};
type Draft = { days: string; reminder1Days: string; reminder2Days: string; reminder1Enabled: boolean; reminder2Enabled: boolean };
type Problems = Partial<Record<"days" | "reminder1Days" | "reminder2Days", string>>;

export function screeningTimelineProblems(d: Draft): Problems {
  const days = Number(d.days); const r1 = Number(d.reminder1Days); const r2 = Number(d.reminder2Days);
  const out: Problems = {};
  if (d.days.trim() === "" || !Number.isInteger(days) || days < 1 || days > 90) out.days = "Enter 1 to 90 days.";
  const okDays = !out.days;
  if (d.reminder1Enabled && (d.reminder1Days.trim() === "" || !Number.isInteger(r1) || r1 < 1 || (okDays && r1 >= days))) out.reminder1Days = okDays ? `Use 1 to ${days - 1} days before the deadline.` : "Enter the number of days.";
  if (d.reminder2Enabled && (d.reminder2Days.trim() === "" || !Number.isInteger(r2) || r2 < 0 || (okDays && r2 >= days))) out.reminder2Days = "Use 0 (the last day) or a few days before.";
  if (d.reminder1Enabled && d.reminder2Enabled && !out.reminder1Days && !out.reminder2Days && r1 <= r2) out.reminder1Days = "Reminder 1 has to come earlier than reminder 2.";
  return out;
}
const reminderWhen = (n: number) => (n === 0 ? "on the last day" : `${n} day${n === 1 ? "" : "s"} before`);

function Chip({ icon: Icon, text, off = false }: { icon: typeof Clock; text: string; off?: boolean }) {
  return <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[0.75rem] font-semibold ${off ? "bg-muted text-ink-muted" : "bg-primary-soft text-primary-hover"}`}><Icon size="0.8125rem" aria-hidden="true" /> {text}</span>;
}

interface Setup { initialCheck: boolean; plagiarism: boolean; scopeCheck?: boolean; criteria: ScreeningCriteria }
type Saved = { days: number; reminder: ScreeningReminder };

function Editor({ stage, saved, emailsHref, onSave }: { stage: ScreeningStage; saved: Saved; emailsHref: string; onSave: (next: Saved) => Promise<void> }) {
  const copy = COPY[stage];
  const [draft, setDraft] = useState<Draft>({ days: String(saved.days), reminder1Days: String(saved.reminder.reminder1Days), reminder2Days: String(saved.reminder.reminder2Days), reminder1Enabled: saved.reminder.reminder1Enabled, reminder2Enabled: saved.reminder.reminder2Enabled });
  const [saving, setSaving] = useState<"" | "saving" | "saved" | "failed">("");
  const wait = useRef<ReturnType<typeof setTimeout> | null>(null);
  const problems = screeningTimelineProblems(draft);
  useEffect(() => () => { if (wait.current) clearTimeout(wait.current); }, []);
  const set = (patch: Partial<Draft>) => {
    const next = { ...draft, ...patch };
    setDraft(next);
    if (wait.current) clearTimeout(wait.current);
    if (Object.keys(screeningTimelineProblems(next)).length) { setSaving(""); return; }
    setSaving("saving");
    wait.current = setTimeout(() => {
      onSave({
        days: Number(next.days),
        // A switched-off reminder keeps its days.
        reminder: { reminder1Enabled: next.reminder1Enabled, reminder1Days: next.reminder1Enabled ? Number(next.reminder1Days) : saved.reminder.reminder1Days, reminder2Enabled: next.reminder2Enabled, reminder2Days: next.reminder2Enabled ? Number(next.reminder2Days) : saved.reminder.reminder2Days },
      }).then(() => setSaving("saved"), () => setSaving("failed"));
    }, 600);
  };
  const box = (key: "days" | "reminder1Days" | "reminder2Days", label: string, min: number, max: number) => (
    <input type="number" min={min} max={max} value={draft[key]} onChange={(e) => set({ [key]: e.target.value } as Partial<Draft>)} aria-label={label} aria-invalid={Boolean(problems[key])} className={`h-10 w-20 rounded-lg border bg-white px-3 text-sm font-semibold tabular-nums outline-none focus:border-primary ${problems[key] ? "border-danger" : "border-line"}`} />
  );
  const err = (m?: string) => m && <p role="alert" className="flex items-center gap-1 text-xs font-medium text-danger-ink"><AlertTriangle size="0.75rem" aria-hidden="true" /> {m}</p>;
  const card = (children: React.ReactNode) => <div className="space-y-2.5 rounded-xl border border-line p-4">{children}</div>;
  // Straight to that reminder's template, with a way back to this page.
  const emailLinkTo = (suffix: "Reminder" | "LastChance") => <Link href={`${emailsHref}?template=${stage === "plagiarism" ? "screeningRevision" : "screeningCorrection"}${suffix}&back=${encodeURIComponent(typeof window === "undefined" ? "" : window.location.pathname)}&backLabel=${encodeURIComponent(stage === "plagiarism" ? "Plagiarism Check" : "Initial Check")}`} className="font-semibold text-primary hover:underline">Edit these emails</Link>;
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-4">
        {card(<>
          <div className="text-sm font-bold text-navy">Time to {copy.verb}</div>
          <div className="flex items-center gap-2">{box("days", `Days the author gets to send the ${copy.noun}`, 1, 90)}<span className="text-sm text-ink-soft">days</span></div>
          {err(problems.days)}
          <p className="text-xs leading-relaxed text-ink-faint">The deadline offered when you send the email to the author: today plus these days. It can still be changed for one paper.</p>
        </>)}
        {card(<>
          <div className="flex items-center justify-between gap-3"><div className="text-sm font-bold text-navy">Reminder 1</div><Switch label="Reminder 1" checked={draft.reminder1Enabled} onChange={(v) => set({ reminder1Enabled: v })} /></div>
          <div className={`flex items-center gap-2 ${draft.reminder1Enabled ? "" : "opacity-50"}`}>{box("reminder1Days", "Days before the deadline for reminder 1", 1, 89)}<span className="text-sm text-ink-soft">days before the deadline</span></div>
          {draft.reminder1Enabled && err(problems.reminder1Days)}
          <p className="text-xs leading-relaxed text-ink-faint">{copy.reminder1} {emailLinkTo("Reminder")}</p>
        </>)}
        {card(<>
          <div className="flex items-center justify-between gap-3"><div className="text-sm font-bold text-navy">Reminder 2</div><Switch label="Reminder 2" checked={draft.reminder2Enabled} onChange={(v) => set({ reminder2Enabled: v })} /></div>
          <div className={`flex items-center gap-2 ${draft.reminder2Enabled ? "" : "opacity-50"}`}>{box("reminder2Days", "Days before the deadline for reminder 2", 0, 89)}<span className="text-sm text-ink-soft">days before · 0 = last day</span></div>
          {draft.reminder2Enabled && err(problems.reminder2Days)}
          <p className="text-xs leading-relaxed text-ink-faint">{copy.reminder2} {emailLinkTo("LastChance")}</p>
        </>)}
        {card(<>
          <div className="text-sm font-bold text-navy">Last chance</div>
          <p className="text-sm leading-relaxed text-ink-soft">After the deadline the author can still be given one more go, and <b>you</b> decide when.</p>
          <p className="text-xs leading-relaxed text-ink-faint">Once the deadline has passed, the paper&apos;s Send Email button becomes <b>Send last chance</b>: it opens the last-chance email with a new date. You can send it as many times as you need; nothing is sent by itself.</p>
        </>)}
      </div>
      <p className="text-xs text-ink-faint">Reminders go to the authors by email and to their bell, only for papers sent back with a deadline that have no new version yet. Each author gets theirs once a day at 8:00 in their own time zone (their device, else their country or institution, else the conference&apos;s), and the days are counted on their own calendar.
        {saving === "saving" && <span className="ml-2 font-semibold text-ink-muted">Saving…</span>}
        {saving === "saved" && <span className="ml-2 font-semibold text-success-ink">Saved</span>}
        {saving === "failed" && <span role="alert" className="ml-2 font-semibold text-danger-ink">Couldn&apos;t save — try again.</span>}
      </p>
    </div>
  );
}

export function ScreeningTimelineStrip({ slug, stage, reminders, setup, onSaved, onTimelineSaved }: { slug: string; stage: ScreeningStage; reminders: ScreeningReminders; setup: Setup; onSaved: () => void; /** Called as soon as the days or reminders are saved, so the emails' due date and reminder dates follow without waiting for the page to reload. */ onTimelineSaved?: (timeline: { days: number; reminder: ScreeningReminder }) => void }) {
  const copy = COPY[stage];
  const daysKey = stage === "initialCheck" ? "correctionDays" : "revisionDays";
  const [open, setOpen] = useState(false);
  const base: Saved = { days: setup.criteria[daysKey], reminder: reminders[stage] };
  // What the chips show: the newest saved values, straight away (the page itself reloads when the editor is closed).
  const [fresh, setFresh] = useState<Saved | null>(null);
  const now = fresh ?? base;
  const save = async (next: Saved) => {
    const service = await getChairService();
    if (!service.saveScreeningReminders) throw new Error("Reminders aren't available here.");
    const was = fresh ?? base;
    if (next.days !== was.days) await service.saveScreeningSetup(slug, { initialCheck: setup.initialCheck, plagiarism: setup.plagiarism, ...(setup.scopeCheck === undefined ? {} : { scopeCheck: setup.scopeCheck }), criteria: { ...setup.criteria, [daysKey]: next.days } });
    if (JSON.stringify(next.reminder) !== JSON.stringify(was.reminder)) await service.saveScreeningReminders(slug, { ...reminders, [stage]: next.reminder });
    setFresh(next);
    onTimelineSaved?.(next);
  };
  const r = now.reminder;
  return (
    <section aria-label={copy.title} style={open ? CARD : undefined} className={open ? "mb-3 rounded-2xl bg-white px-5 py-3" : "mb-2"}>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="mr-1 text-[0.8125rem] font-bold text-navy">{copy.title}</h2>
        <Chip icon={Clock} text={`Authors get ${now.days} days to ${copy.verb}`} />
        <Chip icon={Bell} text={r.reminder1Enabled ? `Reminder 1: ${reminderWhen(r.reminder1Days)}` : "Reminder 1 off"} off={!r.reminder1Enabled} />
        <Chip icon={Bell} text={r.reminder2Enabled ? `Reminder 2: ${reminderWhen(r.reminder2Days)}` : "Reminder 2 off"} off={!r.reminder2Enabled} />
        <Chip icon={Mail} text="Last chance: you send it" />
        <span className="flex-1" />
        <button type="button" onClick={() => { if (open) onSaved(); setOpen((o) => !o); }} aria-expanded={open} className="h-7 cursor-pointer rounded-lg border border-line bg-white px-3 text-xs font-bold text-navy hover:border-primary hover:text-primary">{open ? "Done" : "Edit"}</button>
      </div>
      {open && <div className="mt-3.5"><Editor stage={stage} saved={base} emailsHref={`/chair/${encodeURIComponent(slug)}/settings/email-templates`} onSave={save} /></div>}
    </section>
  );
}
