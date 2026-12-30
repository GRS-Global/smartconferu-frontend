"use client";

import { ReviewText } from "./review-text-view";
import { ChevronDown, ChevronRight, Eye, History } from "lucide-react";
import { useState } from "react";
import { viewPdf } from "@/components/ui/pdf-popup";
import { getAuthorSubmissionService } from "@/services/author-submissions";
import type { PreviousRound, ReviewFile } from "@/types/reviewer";

/* The review form of a paper that came back after a Revision: a banner says this is round N on version V, and what the reviewer wrote about the earlier
   version(s) stays here to read (never to change). The form below it starts empty: it is a new review of the new version. */

const CARD = { border: "1px solid var(--border)", boxShadow: "var(--shadow-card)" } as const;
const RECOMMENDATION: Record<string, string> = { accept: "Accept", revise: "Revise", reject: "Reject" };

function Earlier({ round, file }: { round: PreviousRound; file: ReviewFile | undefined }) {
  const [open, setOpen] = useState(false);
  const r = round.review;
  return (
    <div className="rounded-xl border border-line bg-canvas">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 text-left">
        {open ? <ChevronDown size="0.9375rem" aria-hidden="true" className="text-ink-muted" /> : <ChevronRight size="0.9375rem" aria-hidden="true" className="text-ink-muted" />}
        <span className="text-sm font-bold text-navy">Your review in round {round.round}</span>
        {round.paperVersion != null && <span className="rounded bg-white px-1.5 py-0.5 text-[0.6875rem] font-extrabold text-ink-muted">Version {round.paperVersion}</span>}
        {r?.score != null && <span className="text-xs font-bold text-navy">{r.score}/5</span>}
        {round.decision && <span className="rounded-full bg-muted px-2.5 py-0.5 text-[0.6875rem] font-bold text-ink-soft">Chair: {round.decision}</span>}
        <span className="ml-auto text-[0.6875rem] text-ink-faint">read only</span>
      </button>
      {open && (
        <div className="space-y-2 border-t border-line px-4 py-3 text-xs text-ink-soft">
          {!r || r.status !== "submitted" ? <p className="text-ink-faint">You did not send a review in this round.</p> : (
            <>
              <div className="flex flex-wrap items-center gap-3">
                {r.score != null && <span className="text-[0.8125rem] font-extrabold text-navy">{r.score}<span className="text-[0.6563rem] font-semibold text-ink-faint">/5</span></span>}
                {r.recommendation && <span className="rounded-full bg-white px-2 py-0.5 text-[0.6875rem] font-bold">{RECOMMENDATION[r.recommendation] ?? r.recommendation}</span>}
                {r.confidence && <span className="text-[0.6875rem] text-ink-faint">confidence: {r.confidence}</span>}
                {r.submittedAt && <span className="ml-auto text-[0.6875rem] text-ink-faint">sent {r.submittedAt}</span>}
              </div>
              {r.commentsToAuthor && <div><b>To the author:</b> <ReviewText value={r.commentsToAuthor} /></div>}
              {r.commentsToChair && <div><b>To the chair:</b> <ReviewText value={r.commentsToChair} /></div>}
            </>
          )}
          {file?.storagePath && (
            <button type="button" onClick={() => viewPdf({ load: async () => (await getAuthorSubmissionService()).fileUrl(file.storagePath!), title: `Version ${round.paperVersion ?? ""} · ${file.name}`.replace("Version  ·", "Earlier version ·"), name: file.name })} className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold text-primary hover:underline"><Eye size="0.8125rem" aria-hidden="true" /> View version {round.paperVersion ?? ""} of the paper</button>
          )}
        </div>
      )}
    </div>
  );
}

/** Shown only when the paper is in round 2 or later. `files` are the paper's versions, oldest first: version N is the Nth. */
export function EarlierRoundPanel({ round, paperVersion, previous, files }: { round: number; paperVersion: number | null; previous: PreviousRound[]; files: ReviewFile[] }) {
  if (round <= 1 && previous.length === 0) return null;
  return (
    <section style={CARD} className="mb-4 rounded-2xl bg-white p-4" aria-label="Review round">
      <div className="mb-2.5 flex flex-wrap items-center gap-2">
        <History size="0.9375rem" aria-hidden="true" className="text-primary" />
        <span className="text-sm font-extrabold text-navy">Round {round}{paperVersion != null ? ` · Version ${paperVersion}` : ""}</span>
        <span className="text-xs text-ink-muted">The author revised the paper after the chair asked for a revision. Please review this version again.</span>
      </div>
      <div className="space-y-2">
        {[...previous].reverse().map((p) => <Earlier key={p.round} round={p} file={p.paperVersion != null ? files[p.paperVersion - 1] : undefined} />)}
      </div>
    </section>
  );
}
