import type { ReviewerAssignments, ReviewerPage, ReviewerPageQuery, ReviewStatusName } from "@/types/reviewer";
import { REVIEW_STATUS_ORDER, reviewRows, type ReviewRow } from "./status";

/* The reviewer's list filtered, counted and sorted in the browser. Only the data sources that have no `listAssignmentPage` (mock, Supabase) use it;
   the own backend does the same work on the server (Backend/src/modules/reviews/my-review-rows.ts). Keep the three in step. */

const TAB: Record<NonNullable<ReviewerPageQuery["tab"]>, ReviewStatusName[] | null> = { all: null, respond: ["respond"], todo: ["todo", "draft", "overdue"], sent: ["sent"] };

export function localPage(assignments: ReviewerAssignments, q: ReviewerPageQuery, finished: boolean, page: { offset?: number; limit?: number } = {}): ReviewerPage {
  const all = reviewRows(assignments.papers, finished);
  const now = Date.now();
  const keys = TAB[q.tab ?? "all"];
  const search = (q.search ?? "").toLowerCase();
  const passes = (r: ReviewRow) => {
    const p = r.paper;
    if (q.paperNo !== undefined && !p.id.endsWith(`-${q.paperNo}`)) return false;
    if (q.accepted && p.response === "pending") return false;
    if (keys && !keys.includes(r.status.key)) return false;
    if (search && ![p.id, p.title, p.track, p.presentationType, ...p.keywords].some((v) => (v || "").toLowerCase().includes(search))) return false;
    if (q.id && !p.id.toLowerCase().includes(q.id.toLowerCase())) return false;
    if (q.title && !`${p.title} ${p.track}`.toLowerCase().includes(q.title.toLowerCase())) return false;
    if (q.status && r.status.key !== q.status) return false;
    const open = !!p.due && p.response !== "pending" && !p.review;
    if (q.due === "overdue" && !r.late) return false;
    if (q.due === "week") { const d = open ? (new Date(`${p.due}T23:59:59`).getTime() - now) / 86400000 : null; if (d === null || d < 0 || d > 7) return false; }
    if (q.due === "none" && open) return false;
    if (q.score && (typeof p.review?.score === "number") !== (q.score === "scored")) return false;
    return true;
  };
  const byNo = (a: ReviewRow, b: ReviewRow) => a.paper.id.localeCompare(b.paper.id, undefined, { numeric: true });
  const statusIdx = (r: ReviewRow) => REVIEW_STATUS_ORDER.indexOf(r.status.key);
  const sort = q.sort ?? "status";
  const matching = all.filter(passes).sort((a, b) => {
    if (sort === "status" || sort === "statusdue") return statusIdx(a) - statusIdx(b) || (sort === "statusdue" ? a.paper.due.localeCompare(b.paper.due) : 0) || Number(a.paper.withdrawn) - Number(b.paper.withdrawn) || byNo(a, b);
    const get = (r: ReviewRow): string | number | null => (sort === "id" ? r.paper.id : sort === "due" ? (r.paper.due && r.paper.response !== "pending" ? r.paper.due : null) : typeof r.paper.review?.score === "number" ? r.paper.review.score : null);
    const dir = q.dir ?? (sort === "score" ? "desc" : "asc");
    const va = get(a); const vb = get(b);
    if (va == null || vb == null) return va == null ? (vb == null ? 0 : 1) : -1;
    return (dir === "desc" ? -1 : 1) * (typeof va === "string" && typeof vb === "string" ? va.localeCompare(vb, undefined, { numeric: true }) : Number(va) - Number(vb)) || byNo(a, b);
  });
  const counts = { respond: 0, overdue: 0, draft: 0, todo: 0, sent: 0, closed: 0 } as Record<ReviewStatusName, number>;
  for (const r of all) counts[r.status.key] += 1;
  const scores = all.map((r) => r.paper.review?.score).filter((n): n is number => typeof n === "number");
  const accepted = all.filter((r) => r.paper.response === "accepted");
  const byDue = [...accepted].sort((a, b) => statusIdx(a) - statusIdx(b) || a.paper.due.localeCompare(b.paper.due));
  const offset = page.offset ?? 0;
  return {
    papers: matching.slice(offset, offset + (page.limit ?? 50)).map((r) => r.paper),
    total: matching.length,
    next: byDue.find((r) => ["overdue", "draft", "todo"].includes(r.status.key))?.paper ?? null,
    facets: {
      total: all.length, declined: assignments.declined, counts, accepted: accepted.length, sent: counts.sent, finished,
      averageScore: scores.length ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10 : null,
      calendar: byDue.filter((r) => !r.paper.review && r.paper.due).map((r) => ({ paperId: r.paper.id, title: r.paper.title, due: r.paper.due })),
    },
  };
}
