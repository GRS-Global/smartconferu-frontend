"use client";

import { useMemo, useState } from "react";
import { Modal } from "@/components/ui/modal";
import type { PoolReviewer } from "@/types/chair";
import { isOnPaper, plusDaysISO } from "../assign-rules";
import type { PrRow } from "../peer-review";
import { ReviewerPickLabel, ReviewerSearchBox, filterReviewers, type PickLimit } from "./reviewer-pick-label";

/* Peer Review › bulk "Replace reviewer" / "Remove reviewer": pick the reviewer to take off the selected papers (only the papers where that reviewer has not sent
   a review yet are changed), and for Replace the committee member who takes over, the new deadline, and whether the reviewers are emailed. */
export interface ChangeReviewerPick { fromId: string; fromName: string; to: PoolReviewer | null; due: string; notify: boolean }
interface Group { id: string; name: string; email: string; open: number; sent: number; alone: number }

export function ChangeReviewerModal({ mode, rows, reviewers, limitFor, defaultDeadline, busy, error, onApply, onClose }: {
  mode: "replace" | "remove"; rows: PrRow[]; reviewers: PoolReviewer[]; limitFor?: (rev: PoolReviewer, papers: number) => PickLimit; defaultDeadline: string; busy: boolean; error: string;
  onApply: (pick: ChangeReviewerPick) => void; onClose: () => void;
}) {
  const groups = useMemo(() => {
    const m = new Map<string, Group>();
    rows.forEach((r) => r.reviewers.forEach((x) => {
      const g = m.get(x.r.reviewerId) ?? { id: x.r.reviewerId, name: x.r.name, email: x.r.email, open: 0, sent: 0, alone: 0 };
      if (x.state === "done") g.sent += 1; else { g.open += 1; if (r.reviewers.length === 1) g.alone += 1; }
      m.set(x.r.reviewerId, g);
    }));
    return [...m.values()].filter((g) => g.open > 0).sort((a, b) => b.open - a.open || a.name.localeCompare(b.name));
  }, [rows]);
  const [fromId, setFromId] = useState("");
  const [toId, setToId] = useState("");
  const [q, setQ] = useState("");
  const [deadline, setDeadline] = useState(defaultDeadline || plusDaysISO(28));
  const [notify, setNotify] = useState(true);
  const from = groups.find((g) => g.id === fromId) ?? null;
  /* Not offered as the new reviewer: the one being replaced (also under a second committee entry with the same email) and anyone who is already a reviewer of one of the papers that change. */
  const changing = from ? rows.filter((r) => r.reviewers.some((x) => x.r.reviewerId === from.id && x.state !== "done")) : [];
  const candidates = reviewers.filter((r) => r.userId !== fromId && r.memberId !== fromId && !(from?.email && r.email.toLowerCase() === from.email.toLowerCase()) && !changing.some((p) => isOnPaper(r, p)));
  const shown = filterReviewers(candidates, q);
  const to = candidates.find((r) => r.memberId === toId) ?? null;
  const replace = mode === "replace";
  const lim = to && from ? limitFor?.(to, from.open) : undefined;
  const can = Boolean(from) && (!replace || (Boolean(to) && !lim?.full)) && !busy;
  const word = replace ? "Replace" : "Remove";
  return (
    <Modal title={`${word} reviewer`} onClose={onClose}>
      <p className="mb-3 text-sm text-ink-muted">{replace ? "Take one reviewer off the selected papers and give them to another reviewer." : "Take one reviewer off the selected papers."} Reviews that were already sent stay as they are.</p>
      <div className="mb-1 text-[0.7813rem] font-bold text-ink-soft">{replace ? "Reviewer to replace" : "Reviewer to remove"}</div>
      <div style={{ border: "1px solid var(--border)" }} className="mb-4 max-h-44 space-y-1 overflow-y-auto rounded-xl px-3 py-1.5">
        {groups.length === 0 && <p className="py-2 text-xs text-ink-faint">None of the selected papers has a reviewer who can be changed.</p>}
        {groups.map((g) => (
          <label key={g.id} className="flex cursor-pointer items-center gap-2.5 py-1.5 text-sm text-ink">
            <input type="radio" name="from-reviewer" checked={fromId === g.id} onChange={() => { setFromId(g.id); setToId(""); }} className="h-4 w-4 shrink-0 cursor-pointer accent-primary" />
            <span className="min-w-0 flex-1 truncate font-semibold">{g.name}</span>
            <span className="shrink-0 text-xs text-ink-faint">{g.open} paper{g.open === 1 ? "" : "s"}{g.sent ? ` · ${g.sent} already reviewed` : ""}</span>
          </label>
        ))}
      </div>
      {replace && from && (
        <>
          <div className="mb-1 text-[0.7813rem] font-bold text-ink-soft">New reviewer</div>
          <ReviewerSearchBox value={q} onChange={setQ} />
          <div style={{ border: "1px solid var(--border)" }} className="mb-4 max-h-52 space-y-1 overflow-y-auto rounded-xl px-3 py-1.5">
            {candidates.length === 0 && <p className="py-2 text-xs text-ink-faint">No other reviewer can take these papers: everyone else is already on them.</p>}
            {candidates.length > 0 && shown.length === 0 && <p className="py-2 text-xs text-ink-faint">No reviewer matches “{q.trim()}”.</p>}
            {shown.map((r) => {
              const l = limitFor?.(r, from.open) ?? null;
              return (
                <label key={r.memberId} style={{ opacity: l?.full ? 0.55 : 1 }} className={`flex items-start gap-2.5 py-2 text-sm text-ink ${l?.full ? "cursor-not-allowed" : "cursor-pointer"}`}>
                  <input type="radio" name="to-reviewer" disabled={Boolean(l?.full)} checked={toId === r.memberId} onChange={() => setToId(r.memberId)} className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-primary" />
                  <ReviewerPickLabel rev={r} limit={l} />
                </label>
              );
            })}
          </div>
          <div style={{ background: "var(--canvas)", border: "1px solid var(--border)" }} className="mb-3 rounded-xl px-3.5 py-3">
            <label className="inline-flex items-center gap-2 text-[0.7813rem] font-semibold text-ink-soft">
              Review deadline
              <input type="date" value={deadline} min={plusDaysISO(1)} onChange={(e) => setDeadline(e.target.value || defaultDeadline)} aria-label="Review deadline" style={{ border: "1px solid var(--border)" }} className="h-8 rounded-lg bg-white px-2 text-[0.7813rem] font-semibold text-ink outline-none focus:border-primary" />
            </label>
          </div>
        </>
      )}
      {from && replace && lim?.partial !== undefined && <p role="alert" style={{ background: "var(--warning-soft)", color: "#B45309" }} className="mb-3 rounded-lg px-3 py-2 text-[0.7813rem] font-semibold leading-snug">⚠ {to?.name} can take only {lim.partial} of the {from.open} papers. The others keep {from.name}.</p>}
      {from && !replace && from.alone > 0 && <p role="alert" style={{ background: "var(--warning-soft)", color: "#B45309" }} className="mb-3 rounded-lg px-3 py-2 text-[0.7813rem] font-semibold leading-snug">⚠ {from.alone} paper{from.alone === 1 ? " has" : "s have"} no other reviewer: {from.alone === 1 ? "it goes" : "they go"} back to “Needs reviewers”.</p>}
      <label className="mb-4 flex cursor-pointer items-center gap-2 text-[0.8125rem] text-ink-soft">
        <input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} className="h-4 w-4 cursor-pointer accent-primary" />
        {replace ? "Email the old and the new reviewer" : "Email the reviewer that they were removed"}
      </label>
      {error && <p role="alert" className="mb-3 text-sm font-semibold text-danger-ink">{error}</p>}
      <button type="button" disabled={!can} onClick={() => from && onApply({ fromId: from.id, fromName: from.name, to: replace ? to : null, due: deadline, notify })} style={{ background: can ? "var(--primary)" : "var(--muted)", color: can ? "#FFFFFF" : "var(--ink-faint)" }} className="w-full cursor-pointer rounded-lg py-2.5 text-sm font-bold transition-colors disabled:cursor-not-allowed">{busy ? "Working…" : from ? `${word} on ${from.open} paper${from.open === 1 ? "" : "s"}` : word}</button>
    </Modal>
  );
}
