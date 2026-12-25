"use client";

import type { CSSProperties } from "react";
import type { PastRound } from "@/types/chair";

/* The Peer Review list's version history, as the Initial Check list has it: under a paper that went through a Revision, each earlier review round
   (the version that was reviewed, who reviewed it, their scores and the decision that closed it) is a grey row the chair can open and read. These rows
   are read only: nothing in them can be changed. Each round's reviews and average stay apart from the current round's. */

const LINE = "flex h-[1.875rem] items-center gap-2 whitespace-nowrap";
const STATE: Record<string, string> = { submitted: "Submitted", accepted: "Not sent", assigned: "Not sent", declined: "Declined", removed: "Removed" };

const sentCount = (r: PastRound) => r.reviewers.filter((x) => x.sent).length;
const counted = (r: PastRound) => r.reviewers.filter((x) => x.status !== "declined" && x.status !== "removed").length;

/** The rows of the earlier rounds of one paper, newest first. The columns follow the list's own (`icOn` / `plOn` for the two screening columns, the optional ones). */
export function PastRoundRows({ rounds, paperId, icOn, plOn, extraCols, sticky }: { rounds: PastRound[]; paperId: string; icOn: boolean; plOn: boolean; extraCols: number; sticky: CSSProperties }) {
  const screening = (icOn ? 1 : 0) + (plOn ? 1 : 0);
  return (
    <>
      {[...rounds].reverse().map((r) => (
        <tr key={`${paperId}-round-${r.round}`} data-nav-stop aria-label={`${paperId}, review round ${r.round}, read only`} className="align-top bg-canvas text-ink-muted">
          <td />
          <td className="whitespace-nowrap px-3 py-3 text-xs font-semibold">
            <span aria-hidden="true" className="mr-1 text-ink-faint">└</span>{paperId}
            <div className="mt-1 flex items-center gap-1.5 pl-4">
              <span className="rounded bg-muted px-1.5 py-0.5 text-[0.6563rem] font-extrabold text-ink-muted">Round {r.round}</span>
              {r.paperVersion != null && <span className="rounded bg-white px-1.5 py-0.5 text-[0.6563rem] font-extrabold text-ink-muted">V{r.paperVersion}</span>}
            </div>
          </td>
          <td className="px-3 py-3 text-xs">
            {r.paperVersion != null ? `Version ${r.paperVersion}` : "Earlier version"} was reviewed
            <div className="mt-0.5 text-[0.6875rem] text-ink-faint">Round closed {r.endedAt || "—"} · read only</div>
          </td>
          <td className="px-3 py-3">
            <span className="whitespace-nowrap rounded-full bg-muted px-2 py-1 text-[0.6875rem] font-bold text-ink-soft">Round {r.round} closed</span>
            <div className="mt-1 whitespace-nowrap text-[0.6875rem] tabular-nums">{sentCount(r)} of {counted(r)} review{counted(r) === 1 ? "" : "s"} in</div>
          </td>
          {screening > 0 && <td colSpan={screening} />}
          <td className="min-w-[10.625rem] px-3 py-2.5">
            {r.reviewers.length === 0 ? <span className="text-xs text-ink-faint">None assigned</span> : r.reviewers.map((x, i) => (
              <div key={`${x.email}-${i}`} className={`${LINE} ${i ? "border-t border-dashed border-line" : ""}`}>
                <span className={`text-[0.7813rem] font-semibold ${x.status === "declined" || x.status === "removed" ? "line-through" : ""}`} title={x.email || undefined}>{x.name}</span>
              </div>
            ))}
          </td>
          <td className="px-3 py-2.5">
            {r.reviewers.map((x, i) => <div key={`${x.email}-${i}`} className={`${LINE} ${i ? "border-t border-dashed border-line" : ""}`}><span className="text-[0.6875rem] font-bold">{x.sent ? "Submitted" : STATE[x.status] ?? x.status}</span></div>)}
          </td>
          <td className="px-3 py-2.5">
            {r.reviewers.map((x, i) => <div key={`${x.email}-${i}`} className={`${LINE} ${i ? "border-t border-dashed border-line" : ""}`}><span className="text-xs">{x.due || "—"}</span></div>)}
          </td>
          <td className="whitespace-nowrap px-3 py-2.5">
            {r.reviewers.map((x, i) => (
              <div key={`${x.email}-${i}`} className={`${LINE} ${i ? "border-t border-dashed border-line" : ""}`}>
                {x.sent && x.score != null ? <span className="text-[0.8125rem] font-extrabold text-navy">{x.score}<span className="text-[0.6563rem] font-semibold text-ink-faint">/5</span></span> : <span className="text-ink-faint">—</span>}
              </div>
            ))}
            {r.averageScore != null && <div className={`${LINE} mt-0.5 border-t border-line`}><span className="text-[0.8125rem] font-extrabold text-navy">Avg {r.averageScore}<span className="text-[0.6563rem] font-semibold text-ink-faint">/5</span></span></div>}
          </td>
          <td style={{ ...sticky, background: "var(--canvas)" }} className="px-3 py-3">
            <div className="min-w-[8.25rem]">
              <span className="inline-flex h-8 w-full items-center rounded-md bg-muted px-2 text-xs font-bold text-ink-soft">{r.decision || "No decision"}</span>
              <div className="mt-1 text-[0.6875rem] text-ink-faint">Decision of round {r.round} · read only</div>
            </div>
          </td>
          {Array.from({ length: extraCols }, (_, i) => <td key={i} />)}
        </tr>
      ))}
    </>
  );
}
