"use client";

import { ReviewText } from "@/features/reviewer/components/review-text-view";
import { ChevronDown, ChevronRight, FileUp, History, Info, Send } from "lucide-react";
import { useState } from "react";
import type { ChairPaperDetail, PastRound } from "@/types/chair";
import { screeningStageOf } from "../stage";

/* Peer Review › one paper: the review rounds. A paper that went through a Revision is reviewed again on its new version: the round it is in now
   is the review below; each earlier round (the version that was reviewed, every reviewer's review and the decision that closed it) is kept here
   to read, never to change. While a revised version is still being checked the chair sees why the paper has no reviewers' work yet. */

const CARD = { border: "1px solid var(--border)", boxShadow: "var(--shadow-card)" } as const;
const RECOMMENDATION: Record<string, string> = { accept: "Accept", revise: "Revise", reject: "Reject" };

function RoundCard({ round }: { round: PastRound }) {
  const [open, setOpen] = useState(false);
  const counted = round.reviewers.filter((x) => x.status !== "declined" && x.status !== "removed").length;
  return (
    <div className="rounded-xl border border-line bg-canvas">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 text-left">
        {open ? <ChevronDown size="0.9375rem" aria-hidden="true" className="text-ink-muted" /> : <ChevronRight size="0.9375rem" aria-hidden="true" className="text-ink-muted" />}
        <span className="text-sm font-bold text-navy">Round {round.round}</span>
        {round.paperVersion != null && <span className="rounded bg-white px-1.5 py-0.5 text-[0.6875rem] font-extrabold text-ink-muted">Version {round.paperVersion}</span>}
        <span className="text-xs text-ink-muted">{round.submitted} of {counted} review{counted === 1 ? "" : "s"}</span>
        {round.averageScore != null && <span className="text-xs font-bold text-navy">Average {round.averageScore}/5</span>}
        <span className="ml-auto flex items-center gap-2">
          {round.decision && <span className="rounded-full bg-muted px-2.5 py-1 text-[0.6875rem] font-bold text-ink-soft">{round.decision}</span>}
          <span className="text-[0.6875rem] text-ink-faint">closed {round.endedAt || "—"} · read only</span>
        </span>
      </button>
      {open && (
        <div className="space-y-3 border-t border-line px-4 py-3">
          {round.decisionNote && <p className="rounded-lg bg-white px-3 py-2 text-xs text-ink-soft"><b>Decision note:</b> {round.decisionNote}</p>}
          {round.reviewers.length === 0 && <p className="text-xs text-ink-faint">No reviewers in this round.</p>}
          {round.reviewers.map((x, i) => (
            <div key={`${x.email}-${i}`} className="rounded-lg bg-white p-3">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="text-[0.8125rem] font-bold text-navy">{x.name}</span>
                {x.sent
                  ? <>
                    {x.score != null && <span className="text-[0.8125rem] font-extrabold text-navy">{x.score}<span className="text-[0.6563rem] font-semibold text-ink-faint">/5</span></span>}
                    {x.recommendation && <span className="rounded-full bg-muted px-2 py-0.5 text-[0.6875rem] font-bold text-ink-soft">{RECOMMENDATION[x.recommendation] ?? x.recommendation}</span>}
                    {x.confidence && <span className="text-[0.6875rem] text-ink-faint">confidence: {x.confidence}</span>}
                    <span className="ml-auto text-[0.6875rem] text-ink-faint">sent {x.submittedAt || "—"}</span>
                  </>
                  : <span className="text-[0.6875rem] font-semibold text-ink-faint">{x.status === "declined" ? "Declined the paper" : x.status === "removed" ? "Taken off the paper" : "No review was sent"}</span>}
              </div>
              {x.sent && x.commentsToAuthor && <div className="mt-2 text-xs text-ink-soft"><b>To the author:</b> <ReviewText value={x.commentsToAuthor} /></div>}
              {x.sent && x.commentsToChair && <div className="mt-1.5 text-xs text-ink-soft"><b>To the chair:</b> <ReviewText value={x.commentsToChair} /></div>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function ReviewRoundsPanel({ detail, busy, error, onStart, onAddRevised }: { detail: ChairPaperDetail; busy: boolean; error: string; onStart: () => void; onAddRevised?: (() => void) | null }) {
  const { paper, data } = detail;
  const past = detail.pastRounds ?? [];
  const round = paper.reviewRound ?? 1;
  const pending = Boolean(paper.roundPending);
  // A Revision was asked and the revised paper has not come yet: the chair can add it for the authors.
  const asked = paper.outcome === "revise" && !paper.withdrawn && !pending;
  if (!past.length && !pending && round <= 1 && !asked) return null;
  // A revised version that cleared its checks while the conference sends papers back by hand (its setting is off): the chair does it here.
  const ready = pending && screeningStageOf(paper, data.screening) === "clear";
  return (
    <section style={CARD} className="rounded-2xl bg-white p-5" aria-label="Review rounds">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <History size="1rem" aria-hidden="true" className="text-primary" />
        <h2 className="text-[0.9375rem] font-extrabold text-navy">Review rounds</h2>
        {!pending && <span className="rounded bg-primary-soft px-2 py-0.5 text-[0.6875rem] font-extrabold text-primary">Now: round {round}{paper.reviewRoundVersion ? ` · version ${paper.reviewRoundVersion}` : ""}</span>}
      </div>
      {pending && (
        <div style={{ background: "var(--warning-soft)", color: "#92400E" }} className="mb-3 flex flex-wrap items-center gap-3 rounded-xl px-4 py-3 text-sm">
          <Info size="0.9375rem" aria-hidden="true" className="shrink-0" />
          <span className="min-w-0 flex-1">
            {ready
              ? <>Version {paper.versions} cleared the initial check and plagiarism check. Send it to the reviewers of the earlier version to start round {round + 1}.</>
              : <>Version {paper.versions} came in after the Revision and is being checked. Round {round + 1} starts when it clears: the reviewers of the earlier version get it again.</>}
          </span>
          {ready && (
            <button type="button" onClick={onStart} disabled={busy} className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg bg-primary px-4 text-xs font-bold text-white hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"><Send size="0.8125rem" aria-hidden="true" /> Send to the earlier reviewers</button>
          )}
        </div>
      )}
      {asked && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-canvas px-4 py-3">
          <p className="text-xs font-semibold text-[#B45309]">You asked the authors for changes — waiting for their revised paper. You can also add it for them.</p>
          {onAddRevised && <button type="button" onClick={onAddRevised} className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-primary-hover"><FileUp size="0.8125rem" aria-hidden="true" /> Add revised paper</button>}
        </div>
      )}
      {error && <p role="alert" className="mb-3 text-sm font-semibold text-danger-ink">{error}</p>}
      {past.length > 0
        ? <div className="space-y-2.5">{[...past].reverse().map((r) => <RoundCard key={r.round} round={r} />)}</div>
        : !pending && <p className="text-xs text-ink-faint">No earlier rounds.</p>}
    </section>
  );
}
