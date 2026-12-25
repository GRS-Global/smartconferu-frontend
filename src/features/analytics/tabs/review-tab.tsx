import { useEffect, useState } from "react";
import { ClipboardList, CheckCircle2, Clock, AlertTriangle, Timer, UserCheck, FileCheck2, Activity, Users, Scale, CalendarClock, GitCompareArrows } from "lucide-react";
import { PieChart, Pie, Cell, AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";
import type { Conference } from "@/types/conference";
import { getAnalyticsService } from "@/services/analytics";
import { paperPrefix, showPaperId } from "@/lib/paper-id";
import type { ReviewAnalytics, ReviewerRow, DisagreementRow } from "../data";
import { AnalyticsCard, AnalyticsStatCard, AnalyticsEmptyState, AnalyticsTable, MiniTile, SectionLabel, type Column } from "../components";
import { ZoomChart } from "../zoom-chart";
import { CHART_COLORS, CHART_CATEGORICAL, TOOLTIP_STYLE, AXIS_STYLE, GRID, legendText } from "../chart-theme";

/* The Review tab (owner's choice 2026-12-08: progress, reviewer workload, recommendations + quality, time extensions + declines, reviews against the final decision). The figures come from
   GET conferences/:id/analytics/reviews when the tab opens and count the CURRENT review round only (live assignments and reviews). */

type State = { status: "loading" } | { status: "error" } | { status: "ready"; data: ReviewAnalytics };

const days = (n: number | null) => (n == null ? "–" : `${n} d`);
const STATUS_COLORS: Record<string, string> = { assigned: CHART_COLORS.axisText, accepted: CHART_COLORS.accent, declined: CHART_COLORS.danger, submitted: CHART_COLORS.success };
const REC_COLORS: Record<string, string> = { accept: CHART_COLORS.success, revise: CHART_COLORS.warning, reject: CHART_COLORS.danger };

function Bars<T extends object>({ rows, x, y, name, color, xLabel, yLabel }: { rows: T[]; x: string; y: string; name: string; color: string; xLabel?: string; yLabel?: string }) {
  return (
    <div style={{ height: 200 }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 8, right: 8, left: -20, bottom: xLabel ? 16 : 0 }}>
          <CartesianGrid {...GRID} />
          <XAxis dataKey={x} {...AXIS_STYLE} label={xLabel ? { value: xLabel, position: "insideBottom", offset: -4, fontSize: 11, fill: CHART_COLORS.axisText } : undefined} />
          <YAxis {...AXIS_STYLE} width={44} allowDecimals={false} label={yLabel ? { value: yLabel, angle: -90, position: "insideLeft", fontSize: 11, fill: CHART_COLORS.axisText } : undefined} />
          <Tooltip {...TOOLTIP_STYLE} />
          <Bar dataKey={y} name={name} fill={color} radius={[6, 6, 0, 0]} maxBarSize={56} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function Donut({ rows }: { rows: Array<{ name: string; value: number; color: string }> }) {
  const shown = rows.filter((r) => r.value > 0);
  if (!shown.length) return <AnalyticsEmptyState icon={Activity} title="Nothing to show yet" message="No data in this chart yet." />;
  return (
    <div style={{ height: 220 }}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie data={shown} dataKey="value" nameKey="name" innerRadius={50} outerRadius={82} paddingAngle={1.5} cornerRadius={4}>
            {shown.map((r) => <Cell key={r.name} fill={r.color} />)}
          </Pie>
          <Tooltip {...TOOLTIP_STYLE} />
          <Legend formatter={legendText} wrapperStyle={{ fontSize: 11 }} layout="vertical" verticalAlign="middle" align="right" />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

export default function ReviewTab({ conference }: { conference: Conference }) {
  const slug = conference.id;
  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    getAnalyticsService().loadReviews(slug).then(
      (data) => { if (live) setState({ status: "ready", data }); },
      () => { if (live) setState({ status: "error" }); },
    );
    return () => { live = false; };
  }, [slug, attempt]);

  if (state.status === "loading") {
    return <AnalyticsCard><AnalyticsEmptyState icon={ClipboardList} title="Loading the review figures…" message="One moment." /></AnalyticsCard>;
  }
  if (state.status === "error") {
    return (
      <AnalyticsCard>
        <AnalyticsEmptyState icon={AlertTriangle} title="Couldn't load the review figures." message="Check your connection and try again." />
        <div className="text-center -mt-2 pb-3">
          <button onClick={() => { setState({ status: "loading" }); setAttempt((n) => n + 1); }} style={{ color: "var(--primary)" }} className="text-xs font-semibold hover:underline cursor-pointer">Try again</button>
        </div>
      </AnalyticsCard>
    );
  }

  const d = state.data;
  const s = d.summary;
  if (!s.assignments) {
    return (
      <AnalyticsCard>
        <AnalyticsEmptyState icon={ClipboardList} title="No reviews yet" message="Review figures appear here once reviewers are assigned to papers." />
      </AnalyticsCard>
    );
  }

  const idOf = (no: number) => showPaperId(`${paperPrefix(conference.acronym)}-${no}`);
  const reviewerCols: Column<ReviewerRow>[] = [
    { key: "name", label: "Reviewer", render: (r) => <span style={{ color: "var(--navy)" }} className="font-semibold">{r.name}</span> },
    { key: "assigned", label: "Assigned", align: "right" },
    { key: "completed", label: "Done", align: "right" },
    { key: "pending", label: "Pending", align: "right" },
    { key: "overdue", label: "Overdue", align: "right", render: (r) => <span style={{ color: r.overdue ? "var(--danger)" : undefined, fontWeight: r.overdue ? 700 : undefined }}>{r.overdue}</span> },
    { key: "declined", label: "Declined", align: "right" },
    { key: "avgTurnaroundDays", label: "Avg turnaround", align: "right", render: (r) => days(r.avgTurnaroundDays) },
    { key: "avgCommentWords", label: "Avg words", align: "right", render: (r) => r.avgCommentWords ?? "–" },
  ];
  const splitCols: Column<DisagreementRow>[] = [
    { key: "paperNo", label: "Paper", render: (r) => <span style={{ color: "var(--primary)" }} className="font-semibold whitespace-nowrap">{idOf(r.paperNo)}</span> },
    { key: "title", label: "Title", render: (r) => <span className="line-clamp-1">{r.title}</span> },
    { key: "accept", label: "Accept", align: "right" },
    { key: "revise", label: "Revise", align: "right" },
    { key: "reject", label: "Reject", align: "right" },
    { key: "score", label: "Scores", align: "right", sortValue: (r) => r.maxScore, render: (r) => (r.minScore == null ? "–" : r.minScore === r.maxScore ? r.minScore : `${r.minScore}–${r.maxScore}`) },
  ];
  const a = d.agreement;
  const x = d.extensions;
  const m = d.decisionMatch;
  const matchCols: Column<(typeof m.rows)[number]>[] = [
    { key: "label", label: "Reviewers (majority)", render: (r) => <span style={{ color: "var(--navy)" }} className="font-semibold">{r.label}</span> },
    { key: "accepted", label: "Accepted", align: "right" },
    { key: "revision", label: "Revision", align: "right" },
    { key: "rejected", label: "Rejected", align: "right" },
    { key: "other", label: "Other", align: "right" },
    { key: "total", label: "Papers", align: "right", render: (r) => <span className="font-bold">{r.total}</span> },
  ];

  return (
    <div className="space-y-5">
      <p style={{ color: "var(--ink-faint)" }} className="text-xs">Counts the current review round of the papers that were submitted. Finished rounds of papers sent back for revision are not included.</p>

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        <AnalyticsStatCard icon={CheckCircle2} tone="success" value={`${s.completionRate}%`} label="Reviews Complete" sublabel={`${s.submitted} of ${s.assignments - s.declined} active assignments`} progress={s.completionRate / 100} />
        <AnalyticsStatCard icon={Clock} tone="warning" value={s.pending} label="Pending Reviews" sublabel="Invited or accepted, not yet submitted" />
        <AnalyticsStatCard icon={AlertTriangle} tone="danger" value={s.overdue} label="Overdue" sublabel={s.overdue ? "Past the due date and still open" : "Nothing is late"} />
        <AnalyticsStatCard icon={Timer} tone="primary" value={days(s.avgTurnaroundDays)} label="Avg. Turnaround" sublabel="From assignment to submitted review" />
        <AnalyticsStatCard icon={UserCheck} tone="secondary" value={s.acceptanceRate == null ? "–" : `${s.acceptanceRate}%`} label="Reviewer Acceptance" sublabel={`${s.declined} declined`} />
        <AnalyticsStatCard icon={FileCheck2} tone="accent" value={`${s.fullyReviewedPapers}/${s.papers}`} label="Papers Fully Reviewed" sublabel={s.papersWithoutReviewer ? `${s.papersWithoutReviewer} paper${s.papersWithoutReviewer === 1 ? "" : "s"} without a reviewer` : "Every paper has a reviewer"} />
      </div>

      <SectionLabel icon={Activity}>Review Progress</SectionLabel>
      <div className="grid lg:grid-cols-3 gap-5">
        <AnalyticsCard title="Assignment Status">
          <Donut rows={d.statusBreakdown.map((r) => ({ name: r.label, value: r.count, color: STATUS_COLORS[r.status] ?? CHART_COLORS.primary }))} />
        </AnalyticsCard>
        <AnalyticsCard title="Reviews per Paper" subtitle="Submitted reviews on each paper">
          <Bars rows={d.reviewsPerPaper} x="bucket" y="papers" name="Papers" color={CHART_COLORS.secondary} xLabel="Reviews" yLabel="Papers" />
        </AnalyticsCard>
        <AnalyticsCard title="Reviews Submitted Over Time" subtitle={d.deadline ? `Latest due date: ${d.deadline}` : null}>
          {d.progressOverTime ? (
            <ZoomChart data={d.progressOverTime} height={200} overviewKey="reviews">
              {(v) => (
                <AreaChart data={v.data} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="rvTimeFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={CHART_COLORS.success} stopOpacity={0.35} />
                      <stop offset="100%" stopColor={CHART_COLORS.success} stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid {...GRID} />
                  <XAxis dataKey="date" {...AXIS_STYLE} interval={v.xInterval} />
                  <YAxis {...AXIS_STYLE} width={40} allowDecimals={false} />
                  <Tooltip {...TOOLTIP_STYLE} />
                  <Area type="monotone" dataKey="reviews" name="Reviews" stroke={CHART_COLORS.success} strokeWidth={2.5} fill="url(#rvTimeFill)" dot={v.dots ? { r: 3, fill: "#fff", strokeWidth: 2 } : false} activeDot={{ r: 5 }} />
                </AreaChart>
              )}
            </ZoomChart>
          ) : (
            <AnalyticsEmptyState icon={Activity} title="Not enough data yet" message="The curve appears once reviews were submitted on two different days." />
          )}
        </AnalyticsCard>
      </div>

      <SectionLabel icon={Users}>Reviewer Workload</SectionLabel>
      <div className="grid lg:grid-cols-3 gap-5">
        <AnalyticsCard title="Reviewers" subtitle="Busiest first" className="lg:col-span-2">
          <AnalyticsTable columns={reviewerCols} rows={d.reviewers} rowKey={(r) => r.reviewerId} />
        </AnalyticsCard>
        <AnalyticsCard title="Papers per Reviewer" subtitle="How many reviewers carry how many papers">
          <Bars rows={d.workload} x="bucket" y="reviewers" name="Reviewers" color={CHART_COLORS.primary} xLabel="Papers assigned" yLabel="Reviewers" />
        </AnalyticsCard>
      </div>

      <SectionLabel icon={Scale}>Recommendations & Quality</SectionLabel>
      <div className="grid lg:grid-cols-3 gap-5">
        <AnalyticsCard title="Recommendations">
          <Donut rows={d.recommendations.map((r) => ({ name: r.label, value: r.count, color: REC_COLORS[r.recommendation] ?? CHART_COLORS.primary }))} />
        </AnalyticsCard>
        <AnalyticsCard title="Reviewer Confidence">
          <Donut rows={d.confidence.map((r, i) => ({ name: r.label, value: r.count, color: CHART_CATEGORICAL[[1, 4, 0][i] ?? 0] }))} />
        </AnalyticsCard>
        <AnalyticsCard title="Scores" subtitle={d.avgScore == null ? null : `Average ${d.avgScore} out of 5`}>
          <Bars rows={d.scores} x="score" y="count" name="Reviews" color={CHART_COLORS.accent} xLabel="Score" yLabel="Reviews" />
        </AnalyticsCard>
      </div>

      <div className="grid lg:grid-cols-3 gap-5">
        <AnalyticsCard title="Reviewer Agreement" subtitle="Papers with 2 or more reviews" className="lg:col-span-2">
          {a.comparable ? (
            <>
              <div className="grid grid-cols-3 gap-2 mb-4">
                <MiniTile label="Papers compared" value={a.comparable} />
                <MiniTile label="Same recommendation" value={`${a.unanimous} (${a.unanimousPct}%)`} />
                <MiniTile label="Reviewers differ" value={a.split} />
              </div>
              {a.mostSplit.length ? (
                <>
                  <div style={{ color: "var(--ink-faint)" }} className="text-[0.625rem] font-bold uppercase tracking-wide mb-1">Where reviewers disagree most</div>
                  <AnalyticsTable columns={splitCols} rows={a.mostSplit} rowKey={(r) => r.paperNo} initialCount={5} />
                </>
              ) : (
                <p style={{ color: "var(--ink-muted)" }} className="text-xs">Every paper with 2 or more reviews has one shared recommendation.</p>
              )}
            </>
          ) : (
            <AnalyticsEmptyState icon={Scale} title="Not enough reviews yet" message="Agreement needs papers with at least two submitted reviews." />
          )}
        </AnalyticsCard>
        <AnalyticsCard title="Review Depth" subtitle="How long the comments are">
          <div className="grid grid-cols-2 gap-2">
            <MiniTile label="Avg words / review" value={d.comments.avgWords ?? "–"} />
            <MiniTile label={`Under ${d.comments.shortThreshold} words`} value={d.comments.shortReviews} />
          </div>
        </AnalyticsCard>
      </div>

      <SectionLabel icon={CalendarClock}>Declines & Time Extensions</SectionLabel>
      <div className="grid lg:grid-cols-2 gap-5">
        <AnalyticsCard title="Decline Reasons" subtitle={`${s.declined} declined of ${s.assignments} assignments`}>
                    {d.declineReasons.length ? (
            <ul className="space-y-1.5">
              {d.declineReasons.map((r) => (
                <li key={r.reason} className="flex items-center justify-between gap-3 text-xs">
                  <span style={{ color: "var(--ink)" }} className="truncate">{r.reason}</span>
                  <span style={{ color: "var(--navy)" }} className="font-bold">{r.count}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p style={{ color: "var(--ink-muted)" }} className="text-xs">No reviewer has declined.</p>
          )}
        </AnalyticsCard>
        <AnalyticsCard title="Extension Requests" subtitle="Reviewers asking for more time">
          {x.total ? (
            <>
              <div className="grid grid-cols-3 gap-2 mb-3">
                <MiniTile label="Requests" value={x.total} />
                <MiniTile label="Approved" value={x.approvedPct == null ? "–" : `${x.approved} (${x.approvedPct}%)`} />
                <MiniTile label="Declined" value={x.declined} />
                <MiniTile label="Waiting" value={x.pending} />
                <MiniTile label="Avg. extra time asked" value={days(x.avgDaysAsked)} />
                <MiniTile label="Reviewers asking" value={x.reviewersAsking} />
              </div>
              {x.pending > 0 && <p style={{ color: "var(--warning-ink)" }} className="text-xs font-semibold">{x.pending} request{x.pending === 1 ? " is" : "s are"} waiting for a chair&apos;s answer.</p>}
            </>
          ) : (
            <AnalyticsEmptyState icon={CalendarClock} title="No extension requests" message="No reviewer has asked for more time." />
          )}
        </AnalyticsCard>
      </div>

      <SectionLabel icon={GitCompareArrows}>Reviews vs Final Decision</SectionLabel>
      <AnalyticsCard title="Did the final decision follow the reviewers?" subtitle="Each paper is placed by what most of its reviewers recommended; papers with no majority are split">
        {m.decided ? (
          <>
            <div className="grid grid-cols-3 gap-2 mb-4">
              <MiniTile label="Papers decided" value={m.decided} />
              <MiniTile label="Decision matches reviewers" value={`${m.matched} (${m.matchedPct}%)`} />
              <MiniTile label="Reviewed, no decision yet" value={m.awaitingDecision} />
            </div>
            <AnalyticsTable columns={matchCols} rows={m.rows} rowKey={(r) => r.consensus} />
          </>
        ) : (
          <AnalyticsEmptyState icon={GitCompareArrows} title="No decisions yet" message={m.awaitingDecision ? `${m.awaitingDecision} reviewed paper${m.awaitingDecision === 1 ? " has" : "s have"} no final decision yet.` : "This appears once papers with reviews get a final decision."} />
        )}
      </AnalyticsCard>
    </div>
  );
}
