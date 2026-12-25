"use client";
/* Submissions & review, read-only (the prototype's ReviewPages.jsx):
   ConferenceReviewCard (a conference's page): counts, reviewer coverage, late reviews, warnings and
     the paper list; no reviewer is named here. */
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AlertTriangle, CalendarClock, CheckCircle2, ChevronRight, ClipboardCheck, Clock, FileText, Info, Users } from "lucide-react";
import { loadConferencePaperPage, loadPaperHealth, type AdminPaper } from "../services";
import { REVIEW_STAGES, RISK, reviewHealthFrom, STAGE_BY_KEY, STAGE_COLORS } from "../review-health";
import { useData } from "../use-data";
import { usePagedList, useServerSort } from "../use-paged-list";
import { Badge, Card, CardTitle, fmtDate, Loading, ScrollMore, SortTh, TONES, type Icon, type Tone } from "./ui";

export function Metric({ icon: IconC, label, value, sub, tone }: { icon: Icon; label: string; value: string | number; sub?: string; tone?: Tone }) {
  return (
    <div className="rounded-xl p-4" style={{ background: "var(--canvas)", border: "1px solid var(--border)" }}>
      <p className="flex items-center gap-1.5 text-[0.7813rem]" style={{ color: "var(--text-muted)" }}>
        <IconC size={14} style={{ color: tone ? TONES[tone].fg : "var(--primary)" }} />
        {label}
      </p>
      <p className="text-[1.375rem] font-bold mt-1 tabular-nums" style={{ color: tone === "danger" ? "var(--danger-ink)" : "var(--text)" }}>
        {value}
      </p>
      {sub && (
        <p className="text-[0.75rem] mt-0.5" style={{ color: "var(--text-muted)" }}>
          {sub}
        </p>
      )}
    </div>
  );
}

export function StageBadge({ stage }: { stage: string | null }) {
  const s = stage ? STAGE_BY_KEY[stage] : null;
  return <Badge tone={s?.tone ?? "neutral"}>{s?.label ?? stage ?? "—"}</Badge>;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** The columns that start with the biggest number. */
const DESC_FIRST = ["reviews", "avg"] as const;

/* The counts come from one small server call over every paper; the table below them is read 50 papers at a time (the server filters by stage and sorts). */
export function ConferenceReviewCard({ conferenceId }: { conferenceId: string }) {
  const router = useRouter();
  const [stage, setStage] = useState<string | null>(null);
  const health = useData(() => loadPaperHealth(conferenceId), [conferenceId]);
  const { sort, toggle } = useServerSort({ key: "submitted", dir: "desc" }, DESC_FIRST);
  const list = usePagedList<AdminPaper>(
    `${conferenceId}|${stage ?? ""}|${sort.key}|${sort.dir}`,
    (offset) => loadConferencePaperPage(conferenceId, { stage, sort: sort.key, dir: sort.dir, offset }).then((p) => ({ rows: p.rows, total: p.total })),
  );
  const rows = list.rows;
  const th = (label: string, key: string, className?: string) => <SortTh label={label} sortKey={key} sort={sort} onSort={toggle} className={className} />;
  if (!health.data) {
    return health.error ? null : (
      <Card className="mb-6">
        <Loading />
      </Card>
    );
  }
  const h = reviewHealthFrom(health.data);

  if (h.papers === 0) {
    return (
      <Card className="mb-6">
        <CardTitle title="Submissions & review" />
        <p className="text-[0.8438rem] flex items-start gap-2" style={{ color: "var(--text-muted)" }}>
          <Info size="1rem" className="shrink-0 mt-px" />
          No papers submitted yet{h.drafts ? ` · ${plural(h.drafts, "draft")}` : ""}.
        </p>
      </Card>
    );
  }
  const [riskLabel, riskTone] = RISK[h.risk];
  return (
    <Card className="mb-6 !px-0 !pb-2">
      <div className="px-6">
        <CardTitle
          title="Submissions & review"
          subtitle="Counts only, no reviewer names"
          right={
            <Badge tone={riskTone}>
              {h.risk === "ok" ? <CheckCircle2 size="0.75rem" /> : <AlertTriangle size="0.75rem" />}
              {riskLabel}
            </Badge>
          }
        />
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <Metric icon={FileText} label="Papers" value={h.papers} sub={[h.drafts && plural(h.drafts, "draft"), h.withdrawn && `${h.withdrawn} withdrawn`].filter(Boolean).join(" · ") || "submitted"} />
          <Metric icon={Users} label="Reviewer coverage" value={h.coverage == null ? "—" : `${h.coverage}%`} sub={`${h.fullyAssigned} of ${h.reviewable} papers have ${h.target} reviewers`} tone={h.coverage != null && h.coverage < 80 ? "warning" : "success"} />
          <Metric icon={ClipboardCheck} label="Reviews in" value={`${h.reviewsIn} / ${h.reviewsExpected}`} sub={`${plural(h.decided, "paper")} decided`} />
          <Metric icon={Clock} label="Overdue reviews" value={h.overdueReviews} sub="past their due date" tone={h.overdueReviews ? "danger" : "success"} />
          <Metric
            icon={CalendarClock}
            label="Reviews due"
            value={h.reviewDue ? fmtDate(h.reviewDue) : "—"}
            sub={h.daysToDue == null ? "" : h.daysToDue < 0 ? `${-h.daysToDue} days ago` : `in ${h.daysToDue} days`}
            tone={h.daysToDue != null && h.daysToDue < 0 ? "danger" : "primary"}
          />
        </div>

        {/* Pipeline: one bar, a segment per stage; a stage filters the list below. */}
        <div className="mt-5">
          <div className="flex h-3 rounded-full overflow-hidden" style={{ background: "var(--muted)" }} role="img" aria-label="Papers by review stage">
            {REVIEW_STAGES.filter((s) => h.byStage[s.key]).map((s) => (
              <span key={s.key} title={`${s.label}: ${h.byStage[s.key]}`} style={{ width: `${(h.byStage[s.key] / Math.max(1, h.papers)) * 100}%`, background: STAGE_COLORS[s.tone], opacity: stage && stage !== s.key ? 0.3 : 1 }} />
            ))}
          </div>
          <div className="flex flex-wrap gap-1.5 mt-3">
            {REVIEW_STAGES.map((s) => {
              const n = h.byStage[s.key];
              const on = stage === s.key;
              return (
                <button
                  key={s.key}
                  type="button"
                  disabled={!n}
                  onClick={() => setStage(on ? null : s.key)}
                  aria-pressed={on}
                  className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[0.75rem] font-semibold transition-colors disabled:opacity-40 disabled:cursor-default cursor-pointer"
                  style={on ? { background: "var(--navy)", color: "#FFFFFF" } : { background: "#FFFFFF", border: "1px solid var(--border)", color: "var(--text-soft)" }}
                >
                  <span className="w-2 h-2 rounded-full" style={{ background: STAGE_COLORS[s.tone] }} />
                  {s.label} <span className="tabular-nums opacity-75">{n}</span>
                </button>
              );
            })}
          </div>
        </div>

        {h.flags.length > 0 && (
          <ul className="mt-4 space-y-1.5">
            {h.flags.map((f) => (
              <li key={f.text} className="flex items-center gap-2 text-[0.8125rem] rounded-lg px-3 py-2" style={{ background: TONES[f.tone].bg, color: TONES[f.tone].fg }}>
                {f.tone === "primary" ? <Info size="0.875rem" className="shrink-0" /> : <AlertTriangle size="0.875rem" className="shrink-0" />}
                {f.text}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="overflow-x-auto mt-5">
        <table className="sa-table">
          <thead>
            <tr>
              {th("Paper", "paper", "!pl-6")}
              {th("Stage", "stage")}
              {th("Reviewers", "reviewers")}
              {th("Reviews in", "reviews")}
              {th("Avg score", "avg")}
              {th("Decision", "decision")}
              <th aria-label="Open" />
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => {
              const assigned = (p.reviewers ?? []).filter((r) => r.status !== "declined" && r.status !== "removed").length;
              return (
                <tr key={p.id} className="sa-clickable cursor-pointer" onClick={() => router.push(`/super-admin/conferences/${conferenceId}/papers/${p.id}`)}>
                  <td className="!pl-6">
                    <p className="font-semibold" style={{ color: "var(--text)" }}>
                      {p.paperId}
                    </p>
                    <p className="text-[0.7813rem] truncate max-w-[20rem]" style={{ color: "var(--text-muted)" }}>
                      {p.title}
                    </p>
                  </td>
                  <td>
                    <StageBadge stage={p.stage} />
                  </td>
                  <td className="tabular-nums" style={{ color: assigned < p.reviewersWanted && p.stage !== "decided" ? "var(--warning-ink)" : "var(--text-soft)" }}>
                    {assigned} of {p.reviewersWanted}
                  </td>
                  <td className="tabular-nums">
                    {p.reviewsIn} of {Math.max(assigned, p.reviewersWanted)}
                  </td>
                  <td className="tabular-nums">
                    {p.averageScore != null ? `${p.averageScore}/5` : "—"}
                    {p.split && (
                      <span title="Reviewers disagree" className="ml-1.5">
                        <Badge tone="warning">Split</Badge>
                      </span>
                    )}
                  </td>
                  <td>{p.decision ? <Badge tone="neutral">{p.decision}</Badge> : <span style={{ color: "var(--text-faint)" }}>—</span>}</td>
                  <td className="pr-6 text-right">
                    <ChevronRight size="1.0625rem" style={{ color: "var(--text-faint)" }} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {rows.length === 0 && !list.loading && (
          <p className="px-6 py-6 text-[0.8125rem]" style={{ color: "var(--text-muted)" }}>
            No papers here.
          </p>
        )}
        <ScrollMore shown={rows.length} total={list.total} hasMore={list.hasMore} onMore={list.more} busy={list.loadingMore} noun="papers" />
      </div>
    </Card>
  );
}
