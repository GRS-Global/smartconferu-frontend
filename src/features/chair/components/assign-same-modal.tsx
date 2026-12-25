"use client";

import { useState } from "react";
import { Modal } from "@/components/ui/modal";
import { tickIds, useRangeSelect } from "@/lib/use-range-select";
import type { PoolReviewer } from "@/types/chair";
import { plusDaysISO } from "../assign-rules";
import { ReviewerPickLabel, ReviewerSearchBox, filterReviewers, type PickLimit } from "./reviewer-pick-label";

/* Peer Review › "Assign same reviewers" (the prototype's AssignReviewersBulkModal): tick the committee members who should review every selected paper,
   set the review deadline, Assign. A reviewer who is in conflict with a paper, or already on it, is skipped for that paper. Not ported: the
   "Suggested · expertise matches submission keywords" group (no reviewer expertise in the database) and the sample-mode email note. */
export function AssignSameModal({ reviewers, submissionCount, limitFor, defaultDeadline, busy, error, onAssign, onClose }: { reviewers: PoolReviewer[]; submissionCount: number; /** The paper-limit check for a reviewer (see `limitOf`). */ limitFor?: (rev: PoolReviewer) => PickLimit; defaultDeadline: string; busy: boolean; error: string; onAssign: (ids: string[], deadline: string) => void; onClose: () => void }) {
  const [ids, setIds] = useState<string[]>([]);
  const [deadline, setDeadline] = useState(defaultDeadline || plusDaysISO(28));
  const [q, setQ] = useState("");
  const shown = filterReviewers(reviewers, q);
  const range = useRangeSelect();
  const pick = range({ ids: shown.map((r) => r.memberId), isSelected: (id) => ids.includes(id), setMany: (some, on) => setIds((l) => tickIds(l, some, on)) });
  const can = ids.length > 0 && !busy;
  const warned = reviewers.filter((r) => ids.includes(r.memberId) && limitFor?.(r)?.partial !== undefined);
  return (
    <Modal title="Assign Reviewers" onClose={onClose}>
      <p className="mb-4 text-sm text-ink-muted">Assign to {submissionCount} selected submission{submissionCount === 1 ? "" : "s"}.</p>
      <ReviewerSearchBox value={q} onChange={setQ} />
      <div style={{ border: "1px solid var(--border)" }} className="mb-5 max-h-64 space-y-1 overflow-y-auto rounded-xl px-3 py-1.5">
        {reviewers.length === 0 && <p className="text-xs text-ink-faint">No reviewers invited yet — add some from Reviewers &amp; PC first.</p>}
        {reviewers.length > 0 && shown.length === 0 && <p className="py-2 text-xs text-ink-faint">No reviewer matches “{q.trim()}”.</p>}
        {shown.map((r) => (
          <label key={r.memberId} {...pick.row(r.memberId)} style={{ opacity: limitFor?.(r)?.full ? 0.55 : 1 }} className={`flex items-start gap-2.5 py-2 text-sm text-ink ${limitFor?.(r)?.full ? "cursor-not-allowed" : "cursor-pointer"}`}>
            <input type="checkbox" disabled={Boolean(limitFor?.(r)?.full)} checked={ids.includes(r.memberId) && !limitFor?.(r)?.full} {...pick.box(r.memberId)} className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded accent-primary" />
            <ReviewerPickLabel rev={r} limit={limitFor?.(r) ?? null} />
          </label>
        ))}
      </div>
      <div style={{ background: "var(--canvas)", border: "1px solid var(--border)" }} className="mb-3 rounded-xl px-3.5 py-3">
        <label className="inline-flex items-center gap-2 text-[0.7813rem] font-semibold text-ink-soft">
          Review deadline
          <input type="date" value={deadline} min={plusDaysISO(1)} onChange={(e) => setDeadline(e.target.value || defaultDeadline)} aria-label="Review deadline" style={{ border: "1px solid var(--border)" }} className="h-8 rounded-lg bg-white px-2 text-[0.7813rem] font-semibold text-ink outline-none focus:border-primary" />
        </label>
      </div>
      {warned.length > 0 && (
        <p role="alert" style={{ background: "var(--warning-soft)", color: "#B45309" }} className="mb-3 rounded-lg px-3 py-2 text-[0.7813rem] font-semibold leading-snug">
          ⚠ {warned.map((r) => `${r.name} can take only ${limitFor?.(r)?.partial} of the ${submissionCount} papers`).join("; ")}. The rest will not be assigned (Maximum papers per reviewer, Review settings).
        </p>
      )}
      {error && <p role="alert" className="mb-3 text-sm font-semibold text-danger-ink">{error}</p>}
      <button type="button" onClick={() => onAssign(ids, deadline)} disabled={!can} style={{ background: can ? "var(--primary)" : "var(--muted)", color: can ? "#FFFFFF" : "var(--ink-faint)" }} className="w-full cursor-pointer rounded-lg py-2.5 text-sm font-bold transition-colors disabled:cursor-not-allowed">{busy ? "Assigning…" : "Assign"}</button>
    </Modal>
  );
}
