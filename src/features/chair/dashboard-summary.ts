import { paperRegistered, type ChairConference, type ChairDashboard, type ReviewBoard } from "@/types/chair";
import { CHAIR_STAGES, chairStageOf } from "./stage";
import { isShort, PR_FILTERS, prRowOf } from "./peer-review";

/** The Dashboard figures worked out in the browser from every paper: only for a data source that has no `loadDashboard` (mock, Supabase).
 *  The own backend answers the same figures from `GET chair-papers/dashboard` and the browser reads no paper. */
export function summaryFromPapers(data: ChairConference, board: ReviewBoard): ChairDashboard {
  // The buckets of the Peer Review page: a Dashboard number is the number on the page its link opens.
  const bucket = (key: string) => PR_FILTERS.find((x) => x.key === key)!.match;
  const subs = data.papers;
  const active = subs.filter((p) => !p.withdrawn);
  const rows = active.map((p) => prRowOf(p, board, data.screening));
  const stageCounts = Object.fromEntries(CHAIR_STAGES.map((st) => [st.key, subs.filter((p) => chairStageOf(p, data.screening).key === st.key).length]));
  const accepted = active.filter((p) => p.outcome === "accept" || p.outcome === "registered").length;
  const rejected = active.filter((p) => p.outcome === "reject").length;
  const queue = rows.filter((r) => bucket("needs")(r) || bucket("ready")(r)).map((r) => ({ id: r.paper.dbId, paperId: r.paper.id, title: r.paper.title, decide: bucket("ready")(r), reviewers: r.reviewers.length }));
  const scored = rows.filter((r) => r.avg != null);
  const tally = { Accept: 0, "Re-review": 0, Reject: 0 };
  let reviewsIn = 0;
  const workload: ChairDashboard["workload"] = {};
  for (const r of rows) for (const x of r.reviewers) {
    const key = x.r.awaitingInvite ? `m:${x.r.reviewerId}` : `u:${x.r.reviewerId}`;
    const w = (workload[key] ??= { assigned: 0, done: 0 });
    w.assigned += 1;
    if (x.state === "done") w.done += 1;
    if (x.r.review) {
      reviewsIn += 1;
      // The form has no Accept / Re-review / Reject question: the verdict is read from the overall score (4 and up, 3 and up, below 3).
      const sc = x.r.review.score;
      if (sc != null && sc > 0) tally[sc >= 4 ? "Accept" : sc >= 3 ? "Re-review" : "Reject"] += 1;
    }
  }
  const borderline = rows.filter((r) => !r.decided && (r.split || (r.avg != null && r.avg >= 2.5 && r.avg <= 3.5)));
  const perDay = new Map<string, number>();
  for (const p of subs) { const t = Date.parse(p.submittedAt ?? ""); if (!Number.isNaN(t)) { const day = new Date(t).toISOString().slice(0, 10); perDay.set(day, (perDay.get(day) ?? 0) + 1); } }
  const topicTally = new Map<string, number>();
  for (const p of subs) for (const k of p.keywords) topicTally.set(k, (topicTally.get(k) ?? 0) + 1);
  const statusKeyOf = (p: (typeof subs)[number]) => (p.withdrawn ? "withdrawn" : p.outcome === "accept" || p.outcome === "registered" ? "accepted" : p.outcome === "reject" ? "rejected" : p.outcome === "plagiarism_clear" || (p.outcome !== "upload_pending" && p.outcome !== "no_decision") ? "under_review" : "submitted");
  const expected = rows.reduce((a, r) => a + r.reviewers.length, 0);
  return {
    decisions: rows.filter((r) => r.decided).length,
    submitted: subs.length, stageCounts, accepted, registered: subs.filter((p) => !p.withdrawn && (p.outcome === "registered" || ((p.outcome === "accept") && paperRegistered(p.registration)))).length, rejected, active: rows.length,
    expected, received: rows.reduce((a, r) => a + r.reviewsIn, 0),
    needs: rows.filter(bucket("needs")).length,
    inProgress: rows.filter(bucket("waiting")).length,
    waitingReviews: rows.filter(bucket("waiting")).reduce((a, r) => a + Math.max(0, r.reviewers.length - r.reviewsIn), 0),
    covered: rows.filter((r) => r.decided || !isShort(r)).length,
    target: rows[0]?.target ?? 0,
    ready: rows.filter(bucket("ready")).length,
    queue: { total: queue.length, items: queue.slice(0, 6) },
    scoreBuckets: [1, 2, 3, 4, 5].map((n) => scored.filter((r) => Math.round(r.avg as number) === n).length),
    scored: scored.length,
    overall: scored.length ? Math.round((scored.reduce((a, r) => a + (r.avg as number), 0) / scored.length) * 10) / 10 : null,
    tally, reviewsIn,
    borderline: { total: borderline.length, items: borderline.slice(0, 5).map((r) => ({ id: r.paper.dbId, paperId: r.paper.id, title: r.paper.title, avg: r.avg, split: r.split })) },
    submittedDays: [...perDay].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([day, count]) => ({ day, count })),
    recent: [...subs].sort((a, b) => (Date.parse(b.lastUpdate) || 0) - (Date.parse(a.lastUpdate) || 0)).slice(0, 5).map((p) => {
      const r = rows.find((x) => x.paper.dbId === p.dbId);
      return { id: p.dbId, paperId: p.id, title: p.title, authors: p.authors.map((a) => a.name), statusKey: statusKeyOf(p), reviewers: r?.reviewers.length ?? 0, reviewsIn: r?.reviewsIn ?? 0 };
    }),
    topics: [...topicTally].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([topic, count]) => ({ topic, count })),
    workload,
    everyPaperHasReviewers: rows.length > 0 && rows.every((r) => r.decided || !isShort(r)),
    everyPaperDecided: rows.length > 0 && rows.every((r) => r.decided),
    everyDecisionSent: rows.length > 0 && rows.every((r) => !r.decided || !r.unsent),
  };
}
