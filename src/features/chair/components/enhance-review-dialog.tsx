"use client";

import { AlertTriangle, Check, Pencil, Sparkles } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Dialog } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/load-more";
import { Equation } from "@/features/reviewer/components/equation";
import { runsOf } from "@/features/reviewer/review-text";
import { type Piece, wordDiff } from "@/features/reviewer/word-diff";
import { enhanceReview, type ReviewEnhancement } from "@/services/paper-ai";

/* "Polish with Smart Assist" on the review text (the prototype's EnhanceReviewDialog): asks the AI (the `enhance-review` endpoint, through this app's /api/ai
   proxy) to correct the language of the reviewer's own draft and shows the versions beside the original, with every changed word marked. Nothing changes until one is picked and "Use this version"
   is pressed — it can be edited first, or the original kept. The AI never changes the judgment and never writes the review. */

type State = { status: "loading" } | { status: "error"; message: string } | ({ status: "done" } & ReviewEnhancement);
export interface EnhanceInput { review: string; title: string; abstract: string; ratings: Array<{ label: string; value: number }>; submissionId?: string }

/** A piece of a review with its equations drawn; its other marks are shown as they are. */
function Words({ children }: { children: string }) {
  return <>{children.split(/(\n)/).map((line, i) => { const runs = runsOf(line); return runs.some((r) => r.tex) ? runs.map((r, k) => (r.tex ? <Equation key={`${i}-${k}`} tex={r.tex} /> : r.bold ? `**${r.text}**` : r.text)) : line; })}</>;
}

/** Text with the changed words marked: struck out where they are gone, underlined where they are new (so not by colour alone). */
function Marked({ pieces, gone = false }: { pieces: Piece[]; gone?: boolean }) {
  return <>{pieces.map((p, i) => (!p.changed ? <span key={i}><Words>{p.text}</Words></span> : gone ? <del key={i} className="rounded-sm bg-danger-soft text-danger-ink"><Words>{p.text}</Words></del> : <ins key={i} className="rounded-sm bg-success-soft text-success-ink underline"><Words>{p.text}</Words></ins>))}</>;
}

/** Mounted only while open, so every opening starts clean: what an earlier review got is never shown for this one (not even while the new answer is on its way). */
export function EnhanceReviewDialog(props: { open: boolean; input: EnhanceInput; onApply: (text: string) => void; onClose: () => void }) {
  return props.open ? <EnhanceReviewDialogBody {...props} /> : null;
}

function EnhanceReviewDialogBody({ open, input, onApply, onClose }: { open: boolean; input: EnhanceInput; onApply: (text: string) => void; onClose: () => void }) {
  const [run, setRun] = useState(0); // bumped by "Try again"
  const [state, setState] = useState<State>({ status: "loading" });
  const [texts, setTexts] = useState<string[]>([]);
  const [pick, setPick] = useState(0);
  const [editing, setEditing] = useState(false);
  useEffect(() => {
    if (!open) return undefined;
    const ctrl = new AbortController();
    enhanceReview(input, ctrl.signal)
      .then((r) => { setTexts(r.versions.map((v) => v.text)); setPick(0); setState({ status: "done", ...r }); })
      .catch((e: unknown) => { if (!ctrl.signal.aborted) setState({ status: "error", message: e instanceof Error && e.message ? e.message : "Couldn't reach Smart Assist." }); });
    return () => ctrl.abort();
    // The draft and ratings are fixed while the dialog is open; only "Try again" re-runs it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, run]);
  const done = state.status === "done";
  const text = texts[pick] ?? "";
  // Not worked out while the text is typed in: the marks are shown again when the reviewer is done.
  const diff = useMemo(() => (done && !editing ? wordDiff(input.review, text) : null), [done, editing, input.review, text]);
  const unchanged = done && text.trim() === input.review.trim();
  // Same words, only bullets / punctuation / line breaks differ: say so, so it does not look as if Smart Assist did nothing.
  const words = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  const onlyFormat = done && !unchanged && words(text) === words(input.review);
  return (
    <Dialog open={open} onClose={onClose} title="Polish with Smart Assist" description="Language only: your meaning and technical content stay yours" icon={Sparkles} size="xl">
      {state.status === "loading" && (
        <div role="status" aria-live="polite" className="flex flex-col items-center gap-3 py-10 text-center">
          <Spinner size={40} label="Enhancing your review" />
          <p className="text-sm font-bold text-navy">Improving your review…</p>
          <p className="max-w-sm text-xs text-ink-muted">Correcting grammar, sentences and clarity. Your meaning and technical terms stay as you wrote them. This takes a few seconds.</p>
        </div>
      )}
      {state.status === "error" && <div role="alert" className="flex items-start gap-2 rounded-xl bg-danger-soft px-4 py-3 text-sm font-medium text-danger-ink"><AlertTriangle size="1rem" aria-hidden="true" className="mt-0.5 shrink-0" /><span>{state.message} Your review is untouched.</span></div>}
      {state.status === "done" && (
        <div className="space-y-5">
          {/* Four cells (label, label + tabs, box, box): the boxes start on one line and are equally tall, whatever the heading above one of them wraps to. */}
          <div className="grid gap-x-4 gap-y-1.5 md:grid-cols-2">
            <div className="order-1 text-[0.6875rem] font-bold uppercase tracking-wide text-ink-muted md:order-none md:self-end">Your review</div>
            <div className="order-3 md:order-none">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[0.6875rem] font-bold uppercase tracking-wide text-primary"><Sparkles size="0.6875rem" aria-hidden="true" /> Polished</div>
                {state.versions.length > 1 && (
                  <div role="tablist" aria-label="Versions" className="inline-flex rounded-lg border border-line bg-canvas p-0.5">
                    {state.versions.map((v, i) => <button key={v.style + i} type="button" role="tab" aria-selected={pick === i} onClick={() => setPick(i)} style={pick === i ? { boxShadow: "0 1px 2px rgba(15,23,42,0.08)" } : undefined} className={`cursor-pointer rounded-md px-2.5 py-1 text-[0.6875rem] font-bold ${pick === i ? "bg-white text-primary" : "text-ink-muted"}`}>{v.style}</button>)}
                  </div>
                )}
              </div>
            </div>
            <div className="order-2 h-[23.75rem] overflow-y-auto whitespace-pre-wrap rounded-xl border border-line bg-canvas px-3.5 py-3 text-sm leading-relaxed text-ink-soft md:order-none">{diff ? <Marked pieces={diff.before} gone /> : input.review}</div>
            {editing || !diff
              ? <textarea value={text} onChange={(e) => setTexts((all) => all.map((t, i) => (i === pick ? e.target.value : t)))} aria-label="Enhanced review" className="order-4 h-[23.75rem] w-full resize-none md:order-none rounded-xl border-[1.5px] border-[var(--primary-soft-border)] px-3.5 py-3 text-sm leading-relaxed text-ink outline-none focus:border-primary" />
              : <div role="region" aria-label="Polished review, changes marked" tabIndex={0} className="order-4 h-[23.75rem] overflow-y-auto whitespace-pre-wrap rounded-xl border-[1.5px] border-[var(--primary-soft-border)] px-3.5 py-3 text-sm leading-relaxed text-ink outline-none focus:border-primary md:order-none"><Marked pieces={diff.after} /></div>}
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-ink-muted">
            {diff && !unchanged && <><del className="rounded-sm bg-danger-soft px-1 text-danger-ink">removed</del><ins className="rounded-sm bg-success-soft px-1 text-success-ink underline">new</ins><span>Check each change before you use this version.</span></>}
            {(editing || diff) && <button type="button" onClick={() => setEditing((v) => !v)} className="tap ml-auto inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold text-primary hover:underline">{editing ? <><Check size="0.75rem" aria-hidden="true" /> Show the changes</> : <><Pencil size="0.75rem" aria-hidden="true" /> Edit this version</>}</button>}
          </div>
          {(onlyFormat || unchanged) && <p role="status" className="rounded-xl border border-[var(--primary-soft-border)] bg-primary-soft px-4 py-2.5 text-[0.8125rem] font-medium text-navy">{unchanged ? "Nothing needed correcting: this version is the same as your review." : "Only punctuation or formatting changed — your wording was already clear."}</p>}
          {state.improvements.length > 0 && (
            <div><div className="mb-1.5 text-xs font-bold text-navy">What was improved</div><ul className="space-y-1">{state.improvements.map((t, i) => <li key={i} className="flex items-start gap-2 text-[0.8125rem] text-ink-soft"><Check size="0.8125rem" aria-hidden="true" className="mt-1 shrink-0 text-success-ink" /> {t}</li>)}</ul></div>
          )}
          {state.suggestions.length > 0 && (
            <div className="rounded-xl border border-[var(--primary-soft-border)] bg-primary-soft px-4 py-3"><div className="mb-1 text-xs font-bold text-navy">You may want to say more about <span className="font-medium text-ink-muted">(not added to your review)</span></div><ul className="space-y-1">{state.suggestions.map((t, i) => <li key={i} className="flex items-start gap-2 text-[0.8125rem] text-ink-soft"><span aria-hidden="true">•</span> {t}</li>)}</ul></div>
          )}
        </div>
      )}
      <div className="mt-5 flex flex-wrap items-center justify-end gap-2 border-t border-line pt-4">
        <span className="mr-auto hidden text-xs text-ink-faint sm:block">Nothing changes until you press “Use this version”.</span>
        <button type="button" onClick={onClose} className="h-10 cursor-pointer rounded-xl px-3 text-sm font-semibold text-ink-muted hover:bg-canvas">Keep my original</button>
        {state.status === "error" && <button type="button" onClick={() => { setState({ status: "loading" }); setRun((n) => n + 1); }} className="h-10 cursor-pointer rounded-xl bg-primary px-5 text-sm font-semibold text-white">Try again</button>}
        {done && <button type="button" onClick={() => onApply(text.trim())} disabled={!text.trim() || unchanged} className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-45"><Check size="0.9375rem" aria-hidden="true" /> Use this version</button>}
      </div>
    </Dialog>
  );
}
