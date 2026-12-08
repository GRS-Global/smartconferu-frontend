import { GitCompareArrows } from "lucide-react";
import type { AnalyticsData, ReviewAnalytics } from "../data";
import { AnalyticsCard, AnalyticsEmptyState, AnalyticsTable, SectionLabel, type Column } from "../components";
import { Delta, HeadlineCard, MetricTable, PairBars, PairLine, Note, SIDE, type Metric } from "./compare-ui";

/* One section per Analytics module. Each takes the figures of this conference (A) and of the one compared with (B), in the shapes the backend
   already returns for the single-conference tabs: the Compare tab needs no endpoint of its own. A module whose data one side does not hold
   (no author countries, no reviews yet) says so instead of showing zeros. */

export interface Pack { name: string; data: AnalyticsData; reviews: ReviewAnalytics }
interface Props { a: Pack; b: Pack }

const m = (label: string, a: Metric["a"], b: Metric["b"], unit?: Metric["unit"], better?: Metric["better"], hint?: string): Metric => ({ label, a, b, unit, better, hint });
const round1 = (n: number) => Math.round(n * 10) / 10;
const share = (n: number, total: number) => (total ? round1((n / total) * 100) : 0);

function Missing({ what, a, b }: { what: string; a: boolean; b: boolean }) {
  const who = [!a && "this conference", !b && "the other conference"].filter(Boolean).join(" and ");
  return (
    <AnalyticsCard>
      <AnalyticsEmptyState icon={GitCompareArrows} title={`No ${what} to compare`} message={`There is no ${what} data for ${who} yet.`} />
    </AnalyticsCard>
  );
}

/** Rows of two lists joined on a name; a name only one side has counts as 0 on the other. */
function join<T>(aRows: T[], bRows: T[], keyOf: (r: T) => string): Array<{ key: string; a?: T; b?: T }> {
  const map = new Map<string, { key: string; a?: T; b?: T }>();
  for (const r of aRows) map.set(keyOf(r), { key: keyOf(r), a: r });
  for (const r of bRows) map.set(keyOf(r), { ...(map.get(keyOf(r)) ?? { key: keyOf(r) }), b: r });
  return [...map.values()];
}

/** Cumulative submissions by day since the first paper, so two conferences of different years line up. */
function timeline(a: AnalyticsData["submissionsOverTime"], b: AnalyticsData["submissionsOverTime"]) {
  if (!a || !b) return null;
  const offsets = (s: NonNullable<typeof a>) => {
    const first = Date.parse(s[0].date);
    return s.map((p) => ({ day: Math.round((Date.parse(p.date) - first) / 86_400_000), v: p.cumulative }));
  };
  const [pa, pb] = [offsets(a), offsets(b)];
  const last = Math.max(pa[pa.length - 1].day, pb[pb.length - 1].day);
  const at = (pts: typeof pa, day: number) => pts.filter((p) => p.day <= day).at(-1)?.v ?? 0;
  return Array.from({ length: last + 1 }, (_, day) => ({ day, a: at(pa, day), b: at(pb, day) }));
}

/* ---------- Overview ---------- */
export function OverviewCompare({ a, b }: Props) {
  const x = a.data.summary;
  const y = b.data.summary;
  const headline: Metric[] = [
    m("Total papers", x.totalPapers, y.totalPapers),
    m("Accepted", x.accepted, y.accepted, "", "up"),
    m("Acceptance rate", x.acceptanceRate, y.acceptanceRate, "%"),
    m("Unique authors", x.uniqueAuthors, y.uniqueAuthors),
  ];
  const all: Metric[] = [
    ...headline,
    m("Rejected", x.rejected, y.rejected),
    m("Conditionally accepted", x.conditionallyAccepted, y.conditionallyAccepted),
    m("Under review / no decision", x.underReview, y.underReview),
    m("Countries", x.countries, y.countries),
    m("Organizations", x.organizations, y.organizations),
    m("Domestic papers", x.domesticPapers, y.domesticPapers, "", undefined, "Lead author from the conference's own country"),
    m("International papers", x.internationalPapers, y.internationalPapers),
    m("Domestic share", x.domesticPct, y.domesticPct, "%"),
    m("International share", x.internationalPct, y.internationalPct, "%"),
    m("Domestic acceptance rate", x.domesticAcceptRate, y.domesticAcceptRate, "%"),
    m("International acceptance rate", x.internationalAcceptRate, y.internationalAcceptRate, "%"),
  ];
  const line = timeline(a.data.submissionsOverTime, b.data.submissionsOverTime);
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">{headline.map((h) => <HeadlineCard key={h.label} metric={h} aName={a.name} bName={b.name} />)}</div>
      <AnalyticsCard title="Submissions Over Time" subtitle="Running total of papers by day since each conference's first submission, so different years line up">
        {line ? <PairLine data={line} aName={a.name} bName={b.name} xLabel="Days since the first submission" /> : <Note>One of the conferences has submissions on fewer than two days, so there is no curve to compare yet.</Note>}
      </AnalyticsCard>
      <AnalyticsCard title="All Headline Figures"><MetricTable rows={all} aName={a.name} bName={b.name} /></AnalyticsCard>
    </div>
  );
}

/* ---------- Submissions ---------- */
export function SubmissionsCompare({ a, b }: Props) {
  const decisions = join(a.data.decisionBreakdown, b.data.decisionBreakdown, (r) => r.label).map((r) => ({ name: r.key, a: r.a?.count ?? 0, b: r.b?.count ?? 0 }));
  const kwStats = [
    m("Submission window (days)", a.data.submissionWindowDays, b.data.submissionWindowDays, "d"),
    m("Peak day (papers)", a.data.peakDay?.count, b.data.peakDay?.count),
    m("Papers per day (average)", a.data.submissionWindowDays ? round1(a.data.summary.totalPapers / a.data.submissionWindowDays) : null, b.data.submissionWindowDays ? round1(b.data.summary.totalPapers / b.data.submissionWindowDays) : null),
    m("Distinct keywords", a.data.keywordStats?.unique, b.data.keywordStats?.unique),
    m("Keyword mentions", a.data.keywordStats?.mentions, b.data.keywordStats?.mentions),
  ];
  const keywords = join(a.data.topKeywords, b.data.topKeywords, (r) => r.keyword.toLowerCase())
    .map((r) => ({ keyword: r.a?.keyword ?? r.b?.keyword ?? r.key, a: r.a?.count ?? 0, b: r.b?.count ?? 0 }))
    .sort((p, q) => q.a + q.b - (p.a + p.b));
  const kwCols: Column<(typeof keywords)[number]>[] = [
    { key: "keyword", label: "Keyword" },
    { key: "a", label: a.name, align: "right", render: (r) => <span style={{ color: SIDE.a }} className="font-bold">{r.a}</span> },
    { key: "b", label: b.name, align: "right", render: (r) => <span className="font-bold">{r.b}</span> },
    { key: "change", label: "Change", align: "right", sortValue: (r) => r.a - r.b, render: (r) => <Delta a={r.a} b={r.b} /> },
  ];
  return (
    <div className="space-y-5">
      <div className="grid lg:grid-cols-2 gap-5">
        <AnalyticsCard title="Decisions" subtitle="Papers by decision"><PairBars data={decisions} aName={a.name} bName={b.name} /></AnalyticsCard>
        <AnalyticsCard title="Submission Pace"><MetricTable rows={kwStats} aName={a.name} bName={b.name} /></AnalyticsCard>
      </div>
      <AnalyticsCard title="Keywords" subtitle="The most used keywords of both conferences, side by side">
        {keywords.length ? <AnalyticsTable columns={kwCols} rows={keywords} rowKey={(r) => r.keyword} /> : <Note>Neither conference has keywords yet.</Note>}
      </AnalyticsCard>
    </div>
  );
}

/* ---------- Authors ---------- */
export function AuthorsCompare({ a, b }: Props) {
  const x = a.data.authors;
  const y = b.data.authors;
  if (!x || !y) return <Missing what="author" a={!!x} b={!!y} />;
  const rows: Metric[] = [
    m("Unique authors", x.unique, y.unique),
    m("Repeat authors (2+ papers)", x.repeatAuthors, y.repeatAuthors),
    m("Repeat authors share", x.repeatAuthorsPct, y.repeatAuthorsPct, "%"),
    m("Average authors per paper", x.avgAuthorsPerPaper, y.avgAuthorsPerPaper),
    m("Most authors on one paper", x.maxAuthorsOnPaper, y.maxAuthorsOnPaper),
    m("Single-author papers", x.singleAuthorPapers, y.singleAuthorPapers),
    m("Single-author share", x.singleAuthorPapersPct, y.singleAuthorPapersPct, "%"),
    m("Average papers per author", x.avgSubmissionsPerAuthor, y.avgSubmissionsPerAuthor),
    m("Most papers by one author", x.maxSubmissionsByAuthor, y.maxSubmissionsByAuthor),
  ];
  // Shares, not counts: the two conferences can be very different in size.
  const perAuthor = join(x.submissionsPerAuthorHistogram, y.submissionsPerAuthorHistogram, (r) => r.bucket).map((r) => ({ name: r.key, a: share(r.a?.authors ?? 0, x.unique), b: share(r.b?.authors ?? 0, y.unique) }));
  const perPaper = join(x.authorsPerSubmissionHistogram, y.authorsPerSubmissionHistogram, (r) => r.bucket).map((r) => ({ name: r.key, a: share(r.a?.papers ?? 0, a.data.summary.totalPapers), b: share(r.b?.papers ?? 0, b.data.summary.totalPapers) }));
  return (
    <div className="space-y-5">
      <AnalyticsCard title="Authors"><MetricTable rows={rows} aName={a.name} bName={b.name} /></AnalyticsCard>
      <div className="grid lg:grid-cols-2 gap-5">
        <AnalyticsCard title="Papers per Author" subtitle="Share of authors by number of papers"><PairBars data={perAuthor} aName={a.name} bName={b.name} unit="%" xLabel="Papers" /></AnalyticsCard>
        <AnalyticsCard title="Authors per Paper" subtitle="Share of papers by number of authors"><PairBars data={perPaper} aName={a.name} bName={b.name} unit="%" xLabel="Authors" /></AnalyticsCard>
      </div>
    </div>
  );
}

/* ---------- Institutions ---------- */
export function InstitutionsCompare({ a, b }: Props) {
  const x = a.data.institutions;
  const y = b.data.institutions;
  if (!x || !y) return <Missing what="institution" a={!!x} b={!!y} />;
  const rows: Metric[] = [m("Institutions", x.unique, y.unique), m("Domestic institutions", x.domestic, y.domestic), m("International institutions", x.international, y.international)];
  const table = join(x.table, y.table, (r) => r.name.toLowerCase())
    .map((r) => ({ name: r.a?.name ?? r.b?.name ?? r.key, country: r.a?.country ?? r.b?.country ?? "", a: r.a?.submitted ?? 0, aAcc: r.a?.accepted ?? 0, b: r.b?.submitted ?? 0, bAcc: r.b?.accepted ?? 0 }))
    .sort((p, q) => q.a + q.b - (p.a + p.b));
  const cols: Column<(typeof table)[number]>[] = [
    { key: "name", label: "Institution" },
    { key: "country", label: "Country" },
    { key: "a", label: `${a.name} submitted`, align: "right", render: (r) => <span style={{ color: SIDE.a }} className="font-bold">{r.a}</span> },
    { key: "aAcc", label: `${a.name} accepted`, align: "right" },
    { key: "b", label: `${b.name} submitted`, align: "right", render: (r) => <span className="font-bold">{r.b}</span> },
    { key: "bAcc", label: `${b.name} accepted`, align: "right" },
    { key: "change", label: "Change", align: "right", sortValue: (r) => r.a - r.b, render: (r) => <Delta a={r.a} b={r.b} /> },
  ];
  return (
    <div className="space-y-5">
      <AnalyticsCard title="Institutions"><MetricTable rows={rows} aName={a.name} bName={b.name} /></AnalyticsCard>
      <AnalyticsCard title="Institutions Side by Side" subtitle="Every institution that appears in either conference"><AnalyticsTable columns={cols} rows={table} rowKey={(r) => r.name} /></AnalyticsCard>
    </div>
  );
}

/* ---------- Countries ---------- */
export function CountriesCompare({ a, b }: Props) {
  const x = a.data.countries;
  const y = b.data.countries;
  if (!x || !y) return <Missing what="country" a={!!x} b={!!y} />;
  const rows: Metric[] = [m("Countries", x.unique, y.unique), m("Top country share", x.leadingCountry.sharePct, y.leadingCountry.sharePct, "%", undefined, `${x.leadingCountry.country} vs ${y.leadingCountry.country}`)];
  const table = join(x.table, y.table, (r) => r.country.toLowerCase())
    .map((r) => ({ country: r.a?.country ?? r.b?.country ?? r.key, a: r.a?.papersSubmitted ?? 0, aRate: r.a?.acceptanceRate ?? null, b: r.b?.papersSubmitted ?? 0, bRate: r.b?.acceptanceRate ?? null }))
    .sort((p, q) => q.a + q.b - (p.a + p.b));
  const top = table.slice(0, 8).map((r) => ({ name: r.country, a: r.a, b: r.b }));
  const cols: Column<(typeof table)[number]>[] = [
    { key: "country", label: "Country" },
    { key: "a", label: `${a.name} papers`, align: "right", render: (r) => <span style={{ color: SIDE.a }} className="font-bold">{r.a}</span> },
    { key: "b", label: `${b.name} papers`, align: "right", render: (r) => <span className="font-bold">{r.b}</span> },
    { key: "change", label: "Change", align: "right", sortValue: (r) => r.a - r.b, render: (r) => <Delta a={r.a} b={r.b} /> },
    { key: "aRate", label: `${a.name} accept %`, align: "right", render: (r) => (r.aRate == null ? "–" : `${r.aRate}%`) },
    { key: "bRate", label: `${b.name} accept %`, align: "right", render: (r) => (r.bRate == null ? "–" : `${r.bRate}%`) },
  ];
  return (
    <div className="space-y-5">
      <div className="grid lg:grid-cols-3 gap-5">
        <AnalyticsCard title="Countries" className="lg:col-span-1"><MetricTable rows={rows} aName={a.name} bName={b.name} /></AnalyticsCard>
        <AnalyticsCard title="Top Countries" subtitle="Papers from the 8 countries with the most papers in both" className="lg:col-span-2"><PairBars data={top} aName={a.name} bName={b.name} /></AnalyticsCard>
      </div>
      <AnalyticsCard title="Countries Side by Side"><AnalyticsTable columns={cols} rows={table} rowKey={(r) => r.country} /></AnalyticsCard>
    </div>
  );
}

/* ---------- Region ---------- */
export function RegionCompare({ a, b }: Props) {
  const x = a.data.region;
  const y = b.data.region;
  if (!x || !y) return <Missing what="region" a={!!x} b={!!y} />;
  const rows: Metric[] = [m("Regions with papers", x.regionsWithPapers, y.regionsWithPapers), m("Top region share", x.leadingRegion.sharePct, y.leadingRegion.sharePct, "%", undefined, `${x.leadingRegion.region} vs ${y.leadingRegion.region}`)];
  const table = join(x.table, y.table, (r) => r.region.toLowerCase())
    .map((r) => ({ region: r.a?.region ?? r.b?.region ?? r.key, a: r.a?.papersSubmitted ?? 0, aShare: r.a?.sharePct ?? 0, b: r.b?.papersSubmitted ?? 0, bShare: r.b?.sharePct ?? 0, aRate: r.a?.acceptanceRate ?? null, bRate: r.b?.acceptanceRate ?? null }))
    .sort((p, q) => q.aShare + q.bShare - (p.aShare + p.bShare));
  const bars = table.map((r) => ({ name: r.region, a: r.aShare, b: r.bShare }));
  const cols: Column<(typeof table)[number]>[] = [
    { key: "region", label: "Region" },
    { key: "a", label: `${a.name} papers`, align: "right", render: (r) => <span style={{ color: SIDE.a }} className="font-bold">{r.a}</span> },
    { key: "aShare", label: `${a.name} share`, align: "right", render: (r) => `${r.aShare}%` },
    { key: "b", label: `${b.name} papers`, align: "right", render: (r) => <span className="font-bold">{r.b}</span> },
    { key: "bShare", label: `${b.name} share`, align: "right", render: (r) => `${r.bShare}%` },
    { key: "change", label: "Share change", align: "right", sortValue: (r) => r.aShare - r.bShare, render: (r) => <Delta a={r.aShare} b={r.bShare} unit="%" /> },
    { key: "aRate", label: `${a.name} accept %`, align: "right", render: (r) => (r.aRate == null ? "–" : `${r.aRate}%`) },
    { key: "bRate", label: `${b.name} accept %`, align: "right", render: (r) => (r.bRate == null ? "–" : `${r.bRate}%`) },
  ];
  return (
    <div className="space-y-5">
      <div className="grid lg:grid-cols-3 gap-5">
        <AnalyticsCard title="Regions" className="lg:col-span-1"><MetricTable rows={rows} aName={a.name} bName={b.name} /></AnalyticsCard>
        <AnalyticsCard title="Share of Papers by Region" subtitle="Percent of each conference's papers" className="lg:col-span-2"><PairBars data={bars} aName={a.name} bName={b.name} unit="%" /></AnalyticsCard>
      </div>
      <AnalyticsCard title="Regions Side by Side"><AnalyticsTable columns={cols} rows={table} rowKey={(r) => r.region} /></AnalyticsCard>
    </div>
  );
}

/* ---------- Review ---------- */
export function ReviewCompare({ a, b }: Props) {
  const x = a.reviews;
  const y = b.reviews;
  if (!x.summary.assignments || !y.summary.assignments) return <Missing what="review" a={x.summary.assignments > 0} b={y.summary.assignments > 0} />;
  const rows: Metric[] = [
    m("Review assignments", x.summary.assignments, y.summary.assignments),
    m("Reviews complete", x.summary.completionRate, y.summary.completionRate, "%", "up"),
    m("Pending reviews", x.summary.pending, y.summary.pending),
    m("Overdue reviews", x.summary.overdue, y.summary.overdue, "", "down"),
    m("Average turnaround", x.summary.avgTurnaroundDays, y.summary.avgTurnaroundDays, "d", "down", "Days from assignment to a submitted review"),
    m("Reviewer acceptance", x.summary.acceptanceRate, y.summary.acceptanceRate, "%", "up"),
    m("Papers fully reviewed", share(x.summary.fullyReviewedPapers, x.summary.papers), share(y.summary.fullyReviewedPapers, y.summary.papers), "%", "up", "Share of papers whose every active assignment has a review"),
    m("Papers without a reviewer", x.summary.papersWithoutReviewer, y.summary.papersWithoutReviewer, "", "down"),
    m("Average score (out of 5)", x.avgScore, y.avgScore),
    m("Reviewers agree on a paper", x.agreement.unanimousPct, y.agreement.unanimousPct, "%", "up", "Papers with 2+ reviews that share one recommendation"),
    m("Average words per review", x.comments.avgWords, y.comments.avgWords),
    m("Extension requests", x.extensions.total, y.extensions.total),
    m("Decision follows reviewers", x.decisionMatch.matchedPct, y.decisionMatch.matchedPct, "%"),
  ];
  const total = (list: Array<{ count: number }>) => list.reduce((n, r) => n + r.count, 0);
  const dist = (la: Array<{ count: number; label: string }>, lb: Array<{ count: number; label: string }>) =>
    la.map((r, i) => ({ name: r.label, a: share(r.count, total(la)), b: share(lb[i]?.count ?? 0, total(lb)) }));
  return (
    <div className="space-y-5">
      <AnalyticsCard title="Review Process"><MetricTable rows={rows} aName={a.name} bName={b.name} /></AnalyticsCard>
      <SectionLabel>Share of reviews</SectionLabel>
      <div className="grid lg:grid-cols-3 gap-5">
        <AnalyticsCard title="Recommendations"><PairBars data={dist(x.recommendations, y.recommendations)} aName={a.name} bName={b.name} unit="%" height={220} /></AnalyticsCard>
        <AnalyticsCard title="Reviewer Confidence"><PairBars data={dist(x.confidence, y.confidence)} aName={a.name} bName={b.name} unit="%" height={220} /></AnalyticsCard>
        <AnalyticsCard title="Scores"><PairBars data={dist(x.scores.map((s) => ({ count: s.count, label: String(s.score) })), y.scores.map((s) => ({ count: s.count, label: String(s.score) })))} aName={a.name} bName={b.name} unit="%" height={220} xLabel="Score" /></AnalyticsCard>
      </div>
    </div>
  );
}
