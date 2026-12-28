"use client";

import { Bell, Check } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { chairPaperHref } from "@/lib/routes";
import { showPaperId } from "@/lib/paper-id";
import type { ReviewerRow } from "@/types/chair";
import { daysUntil, REVIEWER_STATE } from "../peer-review";

/* The papers of one reviewer, opened under their row on the Reviewers page: a compact table, one line per paper, the ones that need the chair first. It
   keeps a fixed height and scrolls inside, and the status buttons above narrow it, so a reviewer with 50 or more papers stays easy to read. It opens and
   closes with a short animation (`.rp-*` in globals.css; none with "reduce motion"). */

export type ReviewerPaper = ReviewerRow["papers"][number];
type GroupKey = ReviewerPaper["state"] | "decided";

const GROUPS: Array<{ key: GroupKey; pill: string; short: string; color: string; bg: string }> = [
  { key: "overdue", pill: "Overdue", short: "overdue", color: "var(--danger-ink)", bg: "var(--danger-soft)" },
  { key: "invite", pill: "Invite pending", short: "invite pending", color: "var(--warning-ink)", bg: "var(--warning-soft)" },
  { key: "waiting", pill: "Not accepted yet", short: "not accepted yet", color: "var(--warning-ink)", bg: "var(--warning-soft)" },
  { key: "active", pill: "In review", short: "in review", color: "var(--primary)", bg: "var(--primary-soft)" },
  { key: "done", pill: "Submitted", short: "submitted", color: "var(--success-ink)", bg: "var(--success-soft)" },
  { key: "decided", pill: "Paper decided", short: "paper decided", color: "var(--ink-soft)", bg: "var(--muted)" },
];
const groupOf = (p: ReviewerPaper): GroupKey => (p.decided && p.state !== "done" ? "decided" : p.state);
const fmt = (d: Date) => (Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" }));
/** When a closed row is taken away: a little after its 240ms closing animation (`rp-close` in globals.css, which stays folded), so it never snaps shut. */
export const PAPERS_CLOSE_MS = 360;

/** When the review came in, or when it is due and how far off that is. */
function PaperDate({ paper }: { paper: ReviewerPaper }) {
  if (paper.state === "done") { const on = paper.submittedAt ? fmt(new Date(paper.submittedAt)) : ""; return <>{on ? `Submitted ${on}` : "Review submitted"}</>; }
  if (!paper.due) return <>No due date</>;
  const due = `Due ${fmt(new Date(`${paper.due}T00:00:00`))}`;
  if (paper.decided) return <>{due}{paper.state === "overdue" && " · was overdue"}</>;
  const n = daysUntil(paper.due); // 1 = due today, below 0 = late (see daysFrom)
  if (n < 0) return <>{due} · <span className="font-bold text-danger-ink">{-n} day{n === -1 ? "" : "s"} late</span></>;
  return <>{due}{n === 1 ? " · today" : n > 1 ? ` · ${n - 1} day${n === 2 ? "" : "s"} left` : ""}</>;
}

/** Paper | Title | Review status | Date | Remind; on a narrow screen the title takes its own line. */
const COLS = "grid grid-cols-[4.5rem_minmax(0,1fr)_9.5rem_14.5rem_6.5rem] items-center gap-x-4 px-4 max-lg:grid-cols-[auto_1fr_auto] max-lg:gap-x-3";

export function ReviewerPapersAccordion({ id, slug, row, closing, reminded, onRemind }: {
  id: string;
  slug: string;
  row: ReviewerRow;
  /** Being closed: the closing animation runs, then the page takes the row away. */
  closing: boolean;
  /** The assignments reminded from this page. */
  reminded: string[];
  onRemind: (papers: ReviewerPaper[]) => void;
}) {
  const ref = useRef<HTMLTableRowElement>(null);
  const [filter, setFilter] = useState<GroupKey | "all">("all");

  // Opened near the bottom of the table: bring the cards into view, but never push the reviewer's own row under the table's head.
  useEffect(() => {
    const t = setTimeout(() => {
      const tr = ref.current; const box = tr?.closest<HTMLElement>("[data-table-scroll]"); const own = tr?.previousElementSibling;
      if (!tr || !box || !own) return;
      const b = box.getBoundingClientRect(); const head = box.querySelector("thead")?.getBoundingClientRect().height ?? 0;
      const by = Math.min(tr.getBoundingClientRect().bottom - b.top - box.clientHeight, own.getBoundingClientRect().top - b.top - head);
      if (by > 1) box.scrollBy({ top: by, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    }, 340);
    return () => clearTimeout(t);
  }, []);

  const groups = GROUPS.map((g) => ({ ...g, papers: row.papers.filter((p) => groupOf(p) === g.key) })).filter((g) => g.papers.length > 0);
  // A status that has just emptied (a review came in) falls back to all.
  const active = groups.some((g) => g.key === filter) ? filter : "all";
  const shown = groups.filter((g) => active === "all" || g.key === active).flatMap((g) => g.papers.map((p) => ({ p, g })));
  const tabs = [{ key: "all" as const, short: "all papers", color: "", count: row.papers.length }, ...groups.map((g) => ({ key: g.key, short: g.short, color: g.color, count: g.papers.length }))];

  return (
    <tr ref={ref} style={{ background: "#FAF8FF" }}>
      <td colSpan={7} className="p-0">
        <div id={id} role="region" aria-label={`Papers of ${row.name}`} inert={closing} className={`rp-fold ${closing ? "rp-closing" : ""}`}>
          <div className="min-h-0 overflow-clip">
            {/* As wide as the visible part of the table, also when the table itself scrolls sideways (phones). */}
            <div className="sticky left-0 w-[100cqw] pb-4 pl-[4.25rem] pr-5 pt-1 max-lg:px-3">
              {groups.length > 1 && (
                <div role="group" aria-label="Show papers by review status" className="mb-2.5 flex flex-wrap gap-1.5">
                  {tabs.map((g) => (
                    <button key={g.key} type="button" aria-pressed={active === g.key} onClick={() => setFilter(g.key)} className={`inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-xs font-semibold transition-colors ${active === g.key ? "border-primary bg-primary text-white" : "border-line bg-white text-ink-soft hover:border-primary hover:text-primary"}`}>
                      {g.color && <span aria-hidden="true" style={{ background: active === g.key ? "#fff" : g.color }} className="h-1.5 w-1.5 rounded-full" />}<b className="tabular-nums">{g.count}</b> {g.short}
                    </button>
                  ))}
                </div>
              )}
              <div role="table" aria-label={`Papers of ${row.name}`} className="overflow-hidden rounded-xl border border-[#E2DBF5] bg-white">
                <div tabIndex={shown.length > 8 ? 0 : undefined} role="rowgroup" className="max-h-[22rem] overflow-y-auto">
                  <div role="row" className={`${COLS} sticky top-0 z-[2] h-8 border-b border-line bg-[#F8FAFC] text-[0.6563rem] font-bold uppercase tracking-wider text-ink-muted max-lg:hidden`}>
                    <span role="columnheader">Paper</span><span role="columnheader">Title</span><span role="columnheader">Review status</span><span role="columnheader">Date</span><span role="columnheader" className="sr-only">Reminder</span>
                  </div>
                  <div key={active} role="presentation" className="divide-y divide-muted">
                    {shown.map(({ p, g }, i) => (
                      <div role="row" key={p.paperDbId} style={{ "--i": Math.min(i, 10) } as CSSProperties} className={`rp-row group relative ${COLS} min-h-10 py-1.5 text-[0.8125rem] transition-colors hover:bg-primary-soft max-lg:gap-y-1 max-lg:py-2.5`}>
                        <span role="cell" className="text-xs font-bold tabular-nums text-ink-soft">{showPaperId(p.paperId)}</span>
                        <span role="cell" className="min-w-0 max-lg:order-last max-lg:col-span-3">
                          {/* The link covers the whole line; "Remind" sits above it. */}
                          <Link href={chairPaperHref(slug, p.paperId)} className="block truncate font-semibold text-navy after:absolute after:inset-0 group-hover:text-primary max-lg:whitespace-normal max-lg:leading-snug">{p.title}</Link>
                        </span>
                        <span role="cell" className="max-lg:justify-self-start"><span title={g.key === "decided" ? "A decision has been made on this paper, so its review is no longer needed and no reminder is sent." : REVIEWER_STATE[p.state].label} style={{ color: g.color, background: g.bg }} className="relative z-[1] inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-[0.6875rem] font-bold"><span aria-hidden="true" style={{ background: g.color }} className={`h-1.5 w-1.5 rounded-full ${g.key === "overdue" ? "rp-beat" : ""}`} />{g.pill}</span></span>
                        <span role="cell" className="whitespace-nowrap text-xs text-ink-muted max-lg:order-last max-lg:col-span-2"><PaperDate paper={p} /></span>
                        <span role="cell" className="flex justify-end max-lg:order-last">
                          {p.state === "overdue" && !p.decided && !p.assignmentId.startsWith("pending-") && (reminded.includes(p.assignmentId)
                            ? <span className="rp-pop inline-flex h-7 items-center gap-1 text-xs font-bold text-success-ink"><Check size="0.75rem" strokeWidth={3} aria-hidden="true" /> Reminded</span>
                            : <button type="button" onClick={() => onRemind([p])} aria-label={`Remind ${row.name} about ${showPaperId(p.paperId)}`} className="rp-bell relative z-[1] inline-flex h-7 items-center gap-1.5 rounded-full border border-line bg-white px-2.5 text-xs font-bold text-navy transition-colors hover:border-primary hover:text-primary"><Bell size="0.75rem" aria-hidden="true" /> Remind</button>)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </td>
    </tr>
  );
}
