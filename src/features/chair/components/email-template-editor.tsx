"use client";

import { EMAIL_SUMMARIES } from "../email-summaries";
import { Bold, ChevronLeft, Italic, Link2, List, ListOrdered, Mail, Plus, Tag, Trash2, Underline, Undo2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { INPUT_CLASS } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import type { PlatformTemplate } from "@/types/chair";
import { emailPreviewDoc } from "../email-preview";
import { EmailAiButton, EmailAiPanel } from "./email-ai-panel";
import { STICKY_SIDE_XL } from "@/components/layout/sticky-side";

/* Email Templates › editing one email, as a page of its own (the prototype's template editor): "Back to <where you came from>" and "All email templates",
   the email's name and category with its on / off switch, Edit / Preview of the subject and message (a small rich-text editor: bold, italic, underline,
   lists, link), and on the right "Email information", "Header & footer" and the merge fields to click into the message. Saved with Save. */

const CARD = { border: "1px solid var(--border)", boxShadow: "var(--shadow-card)" } as const;
const ROLE_TONE: Record<string, { color: string; bg: string; label: string }> = {
  author: { color: "var(--primary)", bg: "var(--primary-soft)", label: "Author" },
  reviewer: { color: "var(--success-ink)", bg: "var(--success-soft)", label: "Reviewer" },
  chair: { color: "var(--secondary)", bg: "var(--secondary-soft)", label: "Program Chair" },
  roles: { color: "var(--cat-virtual)", bg: "var(--cat-virtual-soft)", label: "Team & Roles" },
  registration: { color: "var(--warning-ink)", bg: "var(--warning-soft)", label: "Registration" },
  account: { color: "var(--navy)", bg: "var(--muted)", label: "Any user" },
  custom: { color: "var(--ink-muted)", bg: "var(--muted)", label: "Custom" },
};
// The merge fields a chair can put in any email, by what they are about. The fields this email already uses come first, under "This email".
const GROUPS: Array<[string, string[]]> = [
  ["Recipient", ["first_name", "last_name"]],
  ["Paper", ["paper_title", "submission_id", "paper_number", "track", "presentation_type", "submission_link"]],
  ["Conference & dates", ["conference_name", "conference_acronym", "deadline", "registration_deadline", "camera_ready_deadline"]],
  ["Decision & registration", ["decision", "chair_note", "reviews_for_author", "registration_type"]],
];
/** What the chair's own emails (Email Communication › Send Email, and the custom emails kept here) fill for each person. */
const CUSTOM_FIELDS = ["first_name", "last_name", "paper_title", "submission_id", "track", "presentation_type", "submission_link", "conference_name", "conference_acronym", "deadline"];
const TOKEN = /{{\s*(\w+)\s*}}/g;

/** The message is edited as HTML (the chair's own, but never trusted): scripts, frames, event handlers and javascript: links are removed. */
function clean(html: string): string {
  if (typeof DOMParser === "undefined") return html;
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, "text/html");
  doc.querySelectorAll("script,style,iframe,object,embed,link,meta,form,base").forEach((el) => el.remove());
  doc.body.querySelectorAll("*").forEach((el) => {
    for (const a of [...el.attributes]) {
      const v = a.value.trim().toLowerCase();
      if (a.name.startsWith("on") || ((a.name === "href" || a.name === "src" || a.name === "xlink:href") && /^(javascript|data|vbscript):/.test(v))) el.removeAttribute(a.name);
    }
  });
  return doc.body.innerHTML;
}

export interface EditingEmail { /** Bumped by "Reset to default" so the (uncontrolled) editor reopens with the default text. */ rev?: number; key: string; label: string; custom: boolean; isNew: boolean; subject: string; body: string; enabled: boolean; hasCopy: boolean; fields: string[]; def: PlatformTemplate | null;
  /** An email whose wording depends on the case: its versions, which one is shown (`key`, `subject`, `body`, `def` are that one's), and the On/Off it opened with. */
  versions?: EmailVersionDraft[]; active?: number; startEnabled?: boolean; startLabel?: string; /** The chair can add reasons (versions) of their own to this email. */ canAddVersions?: boolean;
  /** Initial Check / Plagiarism Check emails: the author's latest paper (PDF) goes with it (saved at once by `onAttachPaper`); undefined = this email cannot. */ attachPaper?: boolean }
/** One version of an email being edited: its words now and when it opened, its default, and whether the conference has its own copy. */
export interface EmailVersionDraft { key: string; label: string; hint: string; subject: string; body: string; start: { subject: string; body: string; label?: string }; def: PlatformTemplate; hasCopy: boolean;
  /** A reason the chair added (its name can be edited, it can be deleted); `isNew`: not saved yet. */
  custom?: boolean; isNew?: boolean }

function Tool({ label, onRun, children }: { label: string; onRun: () => void; children: React.ReactNode }) {
  return <button type="button" aria-label={label} title={label} onMouseDown={(e) => e.preventDefault()} onClick={onRun} className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-md text-ink hover:bg-white hover:text-primary">{children}</button>;
}

export function EmailTemplateEditor({ edit, setEdit, moduleLabel, sendLabel, conferenceName, acronym, conferenceId, back, busy, error, onSave, onReset, onDelete, onDeleteVersion, onAttachPaper, onClose, startAdding = false }: {
  /** The conference (for "Write with AI"; absent = no AI button). */ conferenceId?: string;
  edit: EditingEmail; setEdit: (e: EditingEmail) => void; moduleLabel: string; sendLabel: string; conferenceName: string; acronym: string;
  back: { href: string; label: string } | null; busy: boolean; error: string; onSave: () => void; onReset: () => void; onDelete: () => void; /** Deletes the reason (version) being shown. */ onDeleteVersion: () => void; /** Switches "send the author's latest paper with this email" (saved at once). */ onAttachPaper: (on: boolean) => void; /** Open with the "new reason" form already open (the "+ Add a reason" link of the Email the Author window). */ startAdding?: boolean; onClose: () => void;
}) {
  const [mode, setMode] = useState<"edit" | "preview">("edit");
  const [aiOpen, setAiOpen] = useState(false);
  // "+" next to the versions: the name of a new reason is asked first.
  const [adding, setAdding] = useState(startAdding && Boolean(edit.canAddVersions));
  const [newName, setNewName] = useState("");
  const [addError, setAddError] = useState("");
  const snap = (e: EditingEmail) => JSON.stringify([e.label, e.subject, e.body.trim(), e.enabled]);
  const openedAs = `${edit.key}#${edit.rev ?? 0}`;
  const [start, setStart] = useState({ at: openedAs, value: snap(edit) });
  // Another email opened, or "Reset to default" put the default text back: that is the new starting point.
  if (start.at !== openedAs) setStart({ at: openedAs, value: snap(edit) });
  // With versions, "changed" is any version's words (or the On/Off) differing from when the email opened.
  const versionChanged = (v: EmailVersionDraft, i: number) => Boolean(v.isNew) || (v.custom && v.label !== (v.start.label ?? v.label)) || (i === edit.active ? edit.subject !== v.start.subject || edit.body.trim() !== v.start.body.trim() : v.subject !== v.start.subject || v.body.trim() !== v.start.body.trim());
  const changed = edit.versions ? edit.enabled !== edit.startEnabled || edit.label !== edit.startLabel || edit.versions.some(versionChanged) : edit.isNew || snap(edit) !== start.value;
  /** Shows another version: the one being left keeps its edits. */
  const showVersion = (i: number) => {
    if (!edit.versions || i === edit.active) return;
    const versions = edit.versions.map((v, j) => (j === edit.active ? { ...v, subject: edit.subject, body: edit.body } : v));
    const v = versions[i];
    setEdit({ ...edit, versions, active: i, key: v.key, subject: v.subject, body: v.body, def: v.def, hasCopy: v.hasCopy });
  };
  const shownVersion = edit.versions?.[edit.active ?? 0];
  const reasonShown = Boolean(shownVersion?.custom);
  /** Adds a reason: a new tab worded like "Other reason" to start from (saved with the rest). */
  const addReason = () => {
    const name = newName.trim();
    if (!edit.versions) return;
    if (name.length < 2) { setAddError("Give the reason a name."); return; }
    if (edit.versions.some((v) => v.label.trim().toLowerCase() === name.toLowerCase())) { setAddError("There is already a reason with this name."); return; }
    const email = edit.key.split("__")[0];
    const other = edit.versions.find((v) => v.key === `${email}__other`) ?? edit.versions[edit.versions.length - 1];
    const keep = edit.versions.map((v, j) => (j === edit.active ? { ...v, subject: edit.subject, body: edit.body } : v));
    const made: EmailVersionDraft = { key: `${email}__x_${Date.now().toString(36)}`, label: name, hint: "A reason you added: sent when you pick it.", subject: other.subject, body: other.body, start: { subject: "", body: "", label: name }, def: other.def, hasCopy: false, custom: true, isNew: true };
    setEdit({ ...edit, versions: [...keep, made], active: keep.length, key: made.key, subject: made.subject, body: made.body, def: made.def, hasCopy: false });
    setAdding(false); setNewName(""); setAddError("");
  };
  const renameReason = (label: string) => { if (edit.versions) setEdit({ ...edit, versions: edit.versions.map((v, j) => (j === edit.active ? { ...v, label } : v)) }); };
  const box = useRef<HTMLDivElement>(null);
  // The editor is not a controlled input: its content is set once when this email opens and read back on every change.
  const editing = mode === "edit";
  useEffect(() => {
    if (box.current) box.current.innerHTML = clean(edit.body);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [edit.key, edit.rev, editing]);
  const run = (cmd: string, value?: string) => { box.current?.focus(); document.execCommand(cmd, false, value); setEdit({ ...edit, body: clean(box.current?.innerHTML ?? edit.body) }); };
  const link = () => { const url = window.prompt("Link address (https://…)"); if (url && /^(https?:\/\/|mailto:)/i.test(url.trim())) run("createLink", url.trim()); };
  const insert = (f: string) => {
    const el = box.current; if (!el) return;
    el.focus();
    const token = `{{${f}}}`;
    // At the caret when it is inside the message, else at the end.
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || !el.contains(sel.anchorNode)) { const r = document.createRange(); r.selectNodeContents(el); r.collapse(false); sel?.removeAllRanges(); sel?.addRange(r); }
    document.execCommand("insertText", false, token);
    setEdit({ ...edit, body: clean(el.innerHTML) });
  };
  const used = useMemo(() => [...new Set([...edit.subject.matchAll(TOKEN), ...edit.body.matchAll(TOKEN)].map((m) => m[1]))], [edit.subject, edit.body]);
  // An email that declares what it fills (own backend) offers exactly those fields; any other field typed in its text goes out empty.
  // The chair's own emails (Send Email) fill a fixed set; an email the system does not send yet declares none ([]).
  const declared = edit.custom ? CUSTOM_FIELDS : edit.def?.fields ?? null;
  const notSent = Boolean(declared && declared.length === 0);
  const inEmail = useMemo(() => declared ? declared : [...new Set([...edit.fields, ...used])], [declared, edit.fields, used]);
  const emptyFields = useMemo(() => declared && !notSent ? used.filter((f) => !declared.includes(f) && !(edit.def?.alsoFilled ?? []).includes(f)) : [], [declared, notSent, used, edit.def]);
  const preview = useMemo(() => (mode === "preview" ? emailPreviewDoc(edit.subject, edit.body, conferenceName, acronym, edit.custom ? {} : { title: edit.label.trim() || edit.def?.label }) : ""), [mode, edit.subject, edit.body, edit.custom, edit.label, edit.def?.label, conferenceName, acronym]);
  // "Reset to default" is only for an email whose text differs from the platform's (the prototype's isEdited).
  const edited = Boolean(edit.def && (edit.subject !== edit.def.subject || edit.body.trim() !== edit.def.body.trim()));
  const tone = ROLE_TONE[edit.custom ? "custom" : edit.def?.role ?? "chair"] ?? ROLE_TONE.chair;
  const field = (f: string) => <button key={f} type="button" onClick={() => insert(f)} disabled={mode !== "edit"} className="cursor-pointer rounded-full border border-[var(--primary-soft-border)] bg-primary-soft px-2.5 py-1 text-[11px] font-semibold text-primary hover:bg-white disabled:cursor-not-allowed disabled:opacity-50">{`{{${f}}}`}</button>;
  const info = (label: string, value: string) => value ? <div className="border-t border-muted pt-3"><div className="text-[10.5px] font-bold uppercase tracking-wider text-ink-faint">{label}</div><div className="mt-1 text-xs leading-relaxed text-ink-muted">{value}</div></div> : null;
  return (
    <div>
      <div className="mb-3.5 flex flex-wrap items-center gap-4 text-xs font-bold">
        {back && <Link href={back.href} className="inline-flex items-center gap-1 text-primary hover:underline"><ChevronLeft size={14} aria-hidden="true" /> Back to {back.label}</Link>}
        <button type="button" onClick={onClose} disabled={busy} className="flex cursor-pointer items-center gap-1.5 text-ink-muted transition-colors hover:text-primary">{back ? "All email templates" : <><ChevronLeft size={14} aria-hidden="true" /> Email Templates</>}</button>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-5">
        <div className="flex min-w-0 items-center gap-3.5">
          <span style={{ background: tone.bg, color: tone.color }} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"><Mail size={18} aria-hidden="true" /></span>
          <div className="min-w-0">
            {edit.custom
              ? <input aria-label="Name" value={edit.label} maxLength={120} placeholder="Name this email" onChange={(e) => setEdit({ ...edit, label: e.target.value })} className={`${INPUT_CLASS} h-9 min-w-[260px] text-base font-bold`} />
              : <h2 className="truncate text-base font-bold text-navy">{edit.label}</h2>}
            <span style={{ background: tone.bg, color: tone.color }} className="mt-1 inline-block rounded-full px-2 py-0.5 text-[10.5px] font-bold">{tone.label}</span>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-4">
          <label className="flex items-center gap-2 text-xs font-semibold text-ink-muted">{edit.enabled ? "Enabled" : "Disabled"}<Switch label="This email is sent" checked={edit.enabled} onChange={(v) => setEdit({ ...edit, enabled: v })} /></label>
          {edit.attachPaper !== undefined && <label className="flex items-center gap-2 text-xs font-semibold text-ink-muted" title="The author's latest paper (PDF) goes with this email, for every reason of it. Saved as soon as you switch it.">Attach the paper (PDF)<Switch label="Send the author's latest paper with this email" checked={edit.attachPaper} disabled={busy} onChange={onAttachPaper} /></label>}
          {/* Only an email that was changed has something to go back to (the prototype's isEdited). */}
          {!edit.custom && !reasonShown && edited && <button type="button" disabled={busy} onClick={onReset} title={edit.versions ? "Put back the platform's subject and message for this version" : "Put back the platform's subject and message for this email"} className="flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-ink-muted hover:text-primary hover:underline disabled:opacity-50"><Undo2 size={13} aria-hidden="true" /> {edit.versions ? "Reset this version" : "Reset to default"}</button>}
          {reasonShown && <button type="button" disabled={busy} onClick={onDeleteVersion} className="flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-danger-ink hover:underline disabled:opacity-50"><Trash2 size={13} aria-hidden="true" /> Delete this reason</button>}
          {edit.custom && !edit.isNew && <button type="button" disabled={busy} onClick={onDelete} className="flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-danger-ink hover:underline disabled:opacity-50"><Trash2 size={13} aria-hidden="true" /> Delete</button>}
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,7fr)_minmax(280px,3fr)]">
        <section style={CARD} className="min-w-0 rounded-2xl bg-white p-5">
          {edit.versions && (
            <div className="mb-4 rounded-xl border border-[var(--primary-soft-border)] bg-primary-soft px-4 py-3">
              <p className="text-xs font-semibold text-navy">This email has {edit.versions.length} versions. The system sends the one that fits the paper’s {edit.key.startsWith("screeningCorrection") ? "initial check" : "plagiarism report"}; the chair can pick another when sending.</p>
              <div role="tablist" aria-label="Version" className="mt-2.5 flex flex-wrap gap-1.5">
                {edit.versions.map((v, i) => {
                  const on = i === edit.active;
                  return (
                    <button key={v.key} type="button" role="tab" aria-selected={on} onClick={() => showVersion(i)} className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-xs font-bold transition-colors ${on ? "bg-primary text-white" : "border border-line bg-white text-ink-soft hover:border-primary hover:text-primary"}`}>
                      {v.label}
                      {versionChanged(v, i) && <span aria-label="edited, not saved" title="Edited, not saved yet" className={`h-1.5 w-1.5 rounded-full ${on ? "bg-white" : "bg-primary"}`} />}
                    </button>
                  );
                })}
                {edit.canAddVersions && (
                  <button type="button" onClick={() => { setAdding((a) => !a); setAddError(""); }} aria-label="Add a reason" aria-expanded={adding} title="Add a reason of your own, with its own email" className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-dashed transition-colors ${adding ? "border-primary bg-white text-primary" : "border-primary text-primary hover:bg-white"}`}><Plus size={15} aria-hidden="true" /></button>
                )}
              </div>
              {adding && (
                <div className="mt-3 rounded-lg border border-line bg-white p-3">
                  <label htmlFor="et-new-reason" className="mb-1.5 block text-xs font-semibold text-ink-muted">Name of the new reason <span className="font-normal text-ink-faint">— what you pick when you email an author, e.g. Missing references</span></label>
                  <div className="flex flex-wrap items-center gap-2">
                    <input id="et-new-reason" autoFocus value={newName} maxLength={60} placeholder="Missing references" onChange={(e) => { setNewName(e.target.value); setAddError(""); }} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addReason(); } if (e.key === "Escape") { setAdding(false); setNewName(""); setAddError(""); } }} className={`${INPUT_CLASS} h-9 min-w-[240px] flex-1`} />
                    <Button size="sm" onClick={addReason}>Add reason</Button>
                    <Button size="sm" variant="outline" onClick={() => { setAdding(false); setNewName(""); setAddError(""); }}>Cancel</Button>
                  </div>
                  {addError && <p role="alert" className="mt-1.5 text-[11.5px] font-semibold text-danger-ink">{addError}</p>}
                  <p className="mt-1.5 text-[11.5px] text-ink-faint">It starts with the words of “Other reason” and the same merge fields. Edit them, then Save.</p>
                </div>
              )}
              <p className="mt-2 text-[11.5px] text-ink-muted">{edit.versions[edit.active ?? 0]?.hint}</p>
            </div>
          )}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div role="tablist" aria-label="Message" className="inline-flex gap-1 rounded-xl border border-line p-1">
              {(["edit", "preview"] as const).map((k) => <button key={k} type="button" role="tab" aria-selected={mode === k} onClick={() => setMode(k)} className={`h-7 cursor-pointer rounded-lg px-4 text-xs font-bold ${mode === k ? "bg-muted text-navy" : "text-ink-muted hover:text-navy"}`}>{k === "edit" ? "Edit" : "Preview"}</button>)}
            </div>
            {mode === "edit" && conferenceId && !notSent && <EmailAiButton open={aiOpen} hasText={edit.body.replace(/<[^>]*>/g, "").trim().length > 0} onClick={() => setAiOpen((o) => !o)} />}
          </div>
          {mode === "edit" ? (
            <>
              {!edit.custom && (
                <>
                  <label htmlFor="et-heading" className="mb-1.5 block text-xs font-semibold text-ink-muted">Heading in the email <span className="font-normal text-ink-faint">— the large title the author sees at the top{edit.versions ? " (all versions)" : ""}</span></label>
                  <input id="et-heading" value={edit.label} maxLength={200} placeholder={edit.def?.label ?? ""} onChange={(e) => setEdit({ ...edit, label: e.target.value })} className={`${INPUT_CLASS} mb-4`} />
                </>
              )}
              {reasonShown && (
                <>
                  <label htmlFor="et-reason-name" className="mb-1.5 block text-xs font-semibold text-ink-muted">Reason name <span className="font-normal text-ink-faint">— as you see it when you email an author</span></label>
                  <input id="et-reason-name" value={shownVersion?.label ?? ""} maxLength={60} onChange={(e) => renameReason(e.target.value)} className={`${INPUT_CLASS} mb-4`} />
                </>
              )}
              {conferenceId && !notSent && <EmailAiPanel open={aiOpen} onOpenChange={setAiOpen} conferenceId={conferenceId} emailKey={edit.custom ? "custom" : edit.key} label={edit.label || edit.def?.label || ""} about={[edit.def?.trigger, edit.def?.recipients && `Sent to: ${edit.def.recipients}`].filter(Boolean).join(". ")} subject={edit.subject} body={edit.body} conferenceName={conferenceName} acronym={acronym} onUse={(d) => setEdit({ ...edit, subject: d.subject, body: d.body, rev: (edit.rev ?? 0) + 1 })} />}
              <label htmlFor="et-subject" className="mb-1.5 block text-xs font-semibold text-ink-muted">Subject</label>
              <input id="et-subject" value={edit.subject} maxLength={300} onChange={(e) => setEdit({ ...edit, subject: e.target.value })} className={INPUT_CLASS} />
              <div className="mb-1.5 mt-4 text-xs font-semibold text-ink-muted">Body</div>
              <div className="overflow-hidden rounded-xl border border-line bg-white">
                <div className="flex flex-wrap items-center gap-1 border-b border-line bg-canvas px-2 py-1.5">
                  <Tool label="Bold" onRun={() => run("bold")}><Bold size={17} aria-hidden="true" /></Tool>
                  <Tool label="Italic" onRun={() => run("italic")}><Italic size={17} aria-hidden="true" /></Tool>
                  <Tool label="Underline" onRun={() => run("underline")}><Underline size={17} aria-hidden="true" /></Tool>
                  <span className="mx-1 h-5 w-px bg-line" aria-hidden="true" />
                  <Tool label="Bulleted List" onRun={() => run("insertUnorderedList")}><List size={17} aria-hidden="true" /></Tool>
                  <Tool label="Numbered List" onRun={() => run("insertOrderedList")}><ListOrdered size={17} aria-hidden="true" /></Tool>
                  <span className="mx-1 h-5 w-px bg-line" aria-hidden="true" />
                  <Tool label="Link" onRun={link}><Link2 size={17} aria-hidden="true" /></Tool>
                </div>
                <div ref={box} role="textbox" aria-multiline="true" aria-label="Body" contentEditable suppressContentEditableWarning onInput={() => setEdit({ ...edit, body: clean(box.current?.innerHTML ?? "") })} className="min-h-[168px] space-y-3 px-4 py-3.5 text-sm leading-[1.5] text-ink outline-none [&_a]:text-primary [&_a]:underline [&_ol]:list-decimal [&_ol]:pl-6 [&_ul]:list-disc [&_ul]:pl-6" />
              </div>
            </>
          ) : <iframe title="Email preview" sandbox="" srcDoc={preview} className="block h-[460px] w-full rounded-xl border border-line bg-canvas" />}
          {error && <p role="alert" className="mt-3 text-sm font-semibold text-danger-ink">{error}</p>}
          <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
            <Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button>
            <Button onClick={onSave} disabled={busy || !changed} title={changed ? undefined : "No changes to save"}>{busy ? "Saving…" : "Save"}</Button>
          </div>
        </section>

        <aside className={`space-y-4 ${STICKY_SIDE_XL}`} aria-label="About this email">
          <div style={CARD} className="rounded-2xl bg-white p-4">
            <div className="text-xs font-bold text-navy">Email information</div>
            <div className="mt-3 flex items-center justify-between text-[11.5px]"><span className="text-ink-faint">Category</span><span style={{ background: tone.bg, color: tone.color }} className="rounded-full px-2 py-0.5 text-[10.5px] font-bold">{tone.label}</span></div>
            <div className="mt-2.5 flex items-center justify-between border-t border-muted pt-2.5 text-[11.5px]"><span className="text-ink-faint">Status</span><b className="text-xs" style={{ color: edit.enabled ? "var(--success-ink)" : "var(--ink-muted)" }}>{edit.enabled ? "Enabled" : "Turned off"}</b></div>
            <div className="mt-3 space-y-3">
              {!edit.custom && info("Module", moduleLabel)}
              {!edit.custom && info("Send type", sendLabel)}
              {!edit.custom && info("Sent when", edit.def?.trigger ?? "")}
              {!edit.custom && info("Main recipient", (edit.def?.recipients ?? "").split(" · ")[0])}
              {!edit.custom && info("Also sent to", (edit.def?.recipients ?? "").split(" · ").slice(1).join(" · "))}
              {!edit.custom && info("Contains", EMAIL_SUMMARIES[edit.key.split("__")[0]] ?? "")}
              {edit.custom && info("Sent when", "The chair sends it from Send Email")}
            </div>
          </div>
          <div style={CARD} className="rounded-2xl bg-white p-4">
            <div className="text-xs font-bold text-navy">Header</div>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">Every email is sent in a plain frame (the conference name, the title and your message), shown in the Preview tab.</p>
          </div>
          <div style={CARD} className="rounded-2xl bg-white p-4">
            <div className="flex items-center gap-1.5 text-xs font-bold text-navy"><Tag size={13} aria-hidden="true" className="text-primary" /> Merge fields</div>
            <p className="mt-1 text-xs leading-relaxed text-ink-faint">Click one to insert it — each gets swapped for the real value when the email actually goes out.{declared && !notSent ? " These are all the fields this email has a value for." : ""}</p>
            {notSent && <p className="mt-3 rounded-lg bg-muted px-3 py-2 text-xs font-semibold text-ink-soft">The system does not send this email yet, so it has no merge fields to fill. Fields you type in it will not be replaced.</p>}
            {inEmail.length > 0 &&<div className="mt-3"><div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-ink-faint">This email</div><div className="flex flex-wrap gap-1.5">{inEmail.map(field)}</div></div>}
            {emptyFields.length > 0 && <p role="alert" className="mt-3 rounded-lg bg-danger-soft px-3 py-2 text-xs font-semibold text-danger-ink">This email has no value for {emptyFields.map((f) => `{{${f}}}`).join(", ")}: {emptyFields.length === 1 ? "it goes" : "they go"} out empty. Take {emptyFields.length === 1 ? "it" : "them"} out of the text.</p>}
            {!declared && GROUPS.map(([name, list]) => { const rest = list.filter((f) => !inEmail.includes(f)); return rest.length ? <div key={name} className="mt-3"><div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-ink-faint">{name}</div><div className="flex flex-wrap gap-1.5">{rest.map(field)}</div></div> : null; })}
          </div>
        </aside>
      </div>
    </div>
  );
}
