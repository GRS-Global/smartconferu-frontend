"use client";
/* Dashboard: what happened on the platform and what needs the admin. A greeting with the one next action and a period switch
   (7 days, 30 days, a year); what needs attention (past the review promise, waiting for a decision, licenses ending, failed
   emails); five key figures with their trend against the period before (live conferences, users, papers, reviews, fees
   recorded); the monthly activity chart beside what has waited longest; where the live conferences are; licenses ending soon;
   recent activity; and the platform's health (emails, AI helpers, sign-ins, accounts). The figures come from GET /admin/dashboard
   in one call; the queues and conferences from the lists the console already loads. */
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useState } from "react";
import { useAdmin } from "../session";
import { isLate, pendingFrom, QUEUE_INFO, QUEUE_KEYS } from "../pending";
import { loadActivity, loadCfps, loadConferences, loadDashboard, loadDeletionRequests, loadLicenseRequests, loadQueueState, type AdminConference, type PeriodCount } from "../services";
import { useData } from "../use-data";
import { activityText, activityTone } from "./activity";
import { ActivityChart } from "./activity-chart";
import { DeletionRequestsBanner } from "./deletion-banner";
import { daysUntil } from "./more-queues";
import { Avatar, Badge, Card, CardTitle, Failed, fmtDate, fmtDateTime, Loading, SLA_DAYS, TONES, WaitingBadge, waitingLabel } from "./ui";

const PERIODS = [[7, "7 days"], [30, "30 days"], [365, "This year"]] as const;
const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
};
const num = (n: number) => n.toLocaleString("en-US");
const money = (n: number, currency: string) => `${currency} ${n >= 10_000 ? `${(n / 1000).toLocaleString("en-US", { maximumFractionDigits: 1 })}k` : n.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;

/** "▲ 18% vs the 30 days before" (or a plain count when there is nothing to compare with). */
function Trend({ c, noun, days }: { c: PeriodCount; noun: string; days: number }) {
  const span = days === 365 ? "year" : `${days} days`;
  if (c.before === 0) {
    return <span className={c.now ? "sa-trend-up" : "sa-trend-flat"}>{c.now ? `▲ ${num(c.now)} ${noun} in ${days === 365 ? "a year" : `${days} days`}` : `No new ${noun} in ${span}`}</span>;
  }
  const pct = Math.round(((c.now - c.before) / c.before) * 100);
  const cls = pct > 0 ? "sa-trend-up" : pct < 0 ? "sa-trend-down" : "sa-trend-flat";
  return <span className={cls}>{pct > 0 ? "▲" : pct < 0 ? "▼" : "="} {Math.abs(pct)}% · {num(c.now)} {noun} vs {num(c.before)} the {span} before</span>;
}

type StageKey = "setup" | "open" | "review" | "now" | "over";
const STAGES: { key: StageKey; label: string; color: string }[] = [
  { key: "open", label: "Taking submissions", color: "#7C3AED" },
  { key: "review", label: "Reviewing and deciding", color: "#8B5CF6" },
  { key: "now", label: "Event happening now", color: "#F59E0B" },
  { key: "over", label: "Event over", color: "#94A3B8" },
  { key: "setup", label: "Setting up (no deadline yet)", color: "#C4B5FD" },
];
/** Where a live conference stands, from its dates. */
function stageOf(c: AdminConference, today: string): StageKey {
  if (c.endDate && c.endDate < today) return "over";
  if (c.startDate && c.startDate <= today) return "now";
  if (!c.submissionDeadline) return "setup";
  return c.submissionDeadline.slice(0, 10) >= today ? "open" : "review";
}

export function DashboardPage() {
  const { me, name } = useAdmin();
  const [days, setDays] = useState<number>(30);
  const figures = useData(() => loadDashboard(days), [days]);
  const { data, error, loading, reload } = useData(async () => {
    const [conferences, deletions, licenses, cfps, activity] = await Promise.all([
      loadConferences(),
      loadDeletionRequests(),
      loadLicenseRequests("pending").catch(() => []),
      loadCfps("in_review").catch(() => []),
      loadActivity({ limit: 6 }),
    ]);
    // Who is on what, per queue ("assigned to you").
    const claims = await Promise.all(
      QUEUE_KEYS.map((k) => loadQueueState(k).then((st) => st.claims.map((c) => `${k}:${c.itemId}:${c.admin.id}`)).catch(() => [] as string[])),
    );
    return { conferences, deletions, licenses, cfps, claims: new Set(claims.flat()), activity: activity.data };
  });
  if (loading && !data) return <Loading />;
  if (error || !data) return <Failed error={error} onRetry={reload} />;
  const { conferences, deletions, licenses, cfps, claims, activity } = data;
  const f = figures.data;

  const pending = pendingFrom(conferences, deletions, licenses, cfps);
  const late = pending.filter(isLate);
  const mine = pending.filter((p) => claims.has(`${p.queue}:${p.id}:${me.id}`));
  const live = conferences.filter((c) => c.status === "active" && !c.suspended);
  const waitingApproval = conferences.filter((c) => c.status === "pending_approval").length;
  const expiring = live.map((c) => ({ ...c, left: daysUntil(c.licenseExpiry) })).sort((a, b) => a.left - b.left);
  const endingWeek = expiring.filter((c) => c.left <= 7);
  const today = new Date().toISOString().slice(0, 10);
  const stageCount = Object.fromEntries(STAGES.map((s) => [s.key, 0])) as Record<StageKey, number>;
  for (const c of live) stageCount[stageOf(c, today)] += 1;
  const biggestStage = Math.max(1, ...Object.values(stageCount));
  const topFee = f?.fees.byCurrency[0];

  const attention = [
    { n: late.length, title: `Past the ${SLA_DAYS}-day promise`, note: late[0] ? `Oldest: ${late[0].acronym}, ${waitingLabel(late[0].since).toLowerCase()}` : "Every request is inside the limit", href: late[0]?.href, bg: late.length ? "#FEE2E2" : "#DCFCE7", fg: late.length ? "#B91C1C" : "#166534" },
    { n: pending.length, title: "Waiting for a decision", note: `${QUEUE_KEYS.length} queues · ${mine.length} assigned to you`, href: pending[0]?.href, bg: "#FEF3C7", fg: "#92400E" },
    { n: endingWeek.length, title: "Licenses end this week", note: endingWeek[0] ? `Next: ${endingWeek[0].acronym}` : "None in the next 7 days", href: "/super-admin/conferences", bg: "#EDE9FE", fg: "#5B21B6" },
    { n: f?.emails.failed ?? 0, title: `Emails failed (${days === 365 ? "a year" : `${days} days`})`, note: f ? `${num(f.emails.sent)} sent · ${num(f.emails.waiting)} waiting` : "…", href: undefined, bg: f?.emails.failed ? "#FFEDD5" : "#F1F2F6", fg: f?.emails.failed ? "#9A3412" : "#374151" },
  ];

  const kpis = [
    { label: "Live conferences", value: num(live.length), trend: <span className="sa-trend-flat">{live.filter((c) => c.onTrial).length} on trial</span>, note: `${waitingApproval} waiting approval`, href: "/super-admin/conferences" },
    { label: "Registered users", value: f ? num(f.users.total) : "…", trend: f ? <Trend c={f.users.joined} noun="new" days={days} /> : null, note: f ? `${num(f.users.signedIn)} signed in · ${num(f.users.verified)} verified` : "", href: "/super-admin/users" },
    { label: "Papers submitted", value: f ? num(f.papers.total) : "…", trend: f ? <Trend c={f.papers.submitted} noun="papers" days={days} /> : null, note: f ? `${num(f.papers.withdrawn)} withdrawn · ${num(f.papers.drafts)} drafts` : "", href: "/super-admin/conferences" },
    { label: "Reviews done", value: f ? num(f.reviews.total) : "…", trend: f ? <Trend c={f.reviews.submitted} noun="reviews" days={days} /> : null, note: f ? `${f.reviews.onTimePercent === null ? "No due dates yet" : `${f.reviews.onTimePercent}% on time`} · ${f.reviews.perPaper} per paper` : "", href: undefined },
    { label: "Fees recorded", value: topFee ? money(topFee.total, topFee.currency) : f ? "None yet" : "…", trend: f ? <span className={f.fees.today ? "sa-trend-up" : "sa-trend-flat"}>{f.fees.today ? `▲ ${f.fees.today} today` : "None today"}</span> : null, note: f ? (f.fees.byCurrency.length > 1 ? `+ ${f.fees.byCurrency.slice(1).map((c) => money(c.total, c.currency)).join(" · ")}` : `${f.fees.byCurrency.reduce((s, c) => s + c.payments, 0)} payments · ${f.fees.conferences} conferences`) : "", href: undefined },
  ];

  const health = f
    ? [
        { label: "Emails sent", period: true, value: num(f.emails.sent), note: `${num(f.emails.failed)} failed · ${num(f.emails.waiting)} waiting` },
        { label: "AI helpers", period: true, value: `USD ${f.ai.costUsd.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, note: `${num(f.ai.requests)} requests · ${num(f.ai.failed)} failed` },
        { label: "People signed in", period: true, value: num(f.users.signedIn), note: `${num(f.users.twoStepOn)} accounts use 2-step` },
        { label: "Accounts", period: false, value: `${f.users.total ? Math.round((f.users.verified / f.users.total) * 100) : 0}% verified`, note: `${num(f.users.total - f.users.verified)} not verified · ${num(f.users.suspended)} suspended` },
      ]
    : [];

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[13px] font-medium" style={{ color: "var(--text-muted)" }}>{new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</p>
          <h1 className="text-[26px] font-extrabold tracking-tight leading-tight mt-0.5" style={{ color: "var(--text)" }}>{greeting()}, {name.split(" ")[0]}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span role="radiogroup" aria-label="Period" className="flex rounded-[10px] bg-white p-[3px]" style={{ border: "1px solid var(--border)" }}>
            {PERIODS.map(([d, label]) => (
              <button key={d} type="button" role="radio" aria-checked={days === d} onClick={() => setDays(d)} className="rounded-[7px] px-3 py-1.5 text-[12.5px] font-bold" style={days === d ? { background: "var(--primary-soft-hover)", color: "#5B21B6" } : { color: "var(--text-muted)" }}>
                {label}
              </button>
            ))}
          </span>
          {pending[0] && (
            <Link href={pending[0].href} className="sa-btn inline-flex items-center gap-2 rounded-[10px] px-4 h-10 text-[13.5px] font-bold text-white" style={{ background: "var(--primary)" }}>
              Review oldest request <ArrowRight size={16} aria-hidden="true" />
            </Link>
          )}
        </div>
      </div>

      <div className="empty:hidden">
        <DeletionRequestsBanner requests={deletions} />
      </div>

      <section aria-label="Needs attention" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {attention.map((a) => {
          const inner = (
            <>
              <span className="sa-attn-n" style={{ background: a.bg, color: a.fg }}>{num(a.n)}</span>
              <span className="min-w-0 flex flex-col">
                <b className="text-[13.5px]" style={{ color: "var(--text)" }}>{a.title}</b>
                <span className="text-[12px] truncate" style={{ color: "var(--text-muted)" }}>{a.note}</span>
              </span>
            </>
          );
          return a.href ? <Link key={a.title} href={a.href} className="sa-attn">{inner}</Link> : <div key={a.title} className="sa-attn">{inner}</div>;
        })}
      </section>

      <section aria-label="Key figures" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {kpis.map((k) => {
          const inner = (
            <>
              <span className="text-[12.5px] font-semibold" style={{ color: "var(--text-muted)" }}>{k.label}</span>
              <span className="text-[26px] font-extrabold leading-none tracking-tight tabular-nums truncate" style={{ color: "var(--text)" }}>{k.value}</span>
              <span className="min-h-[18px] leading-snug">{k.trend}</span>
              <span className="text-[11.5px] leading-snug" style={{ color: "var(--text-muted)" }}>{k.note}</span>
            </>
          );
          return k.href ? <Link key={k.label} href={k.href} className="sa-kpi">{inner}</Link> : <div key={k.label} className="sa-kpi">{inner}</div>;
        })}
      </section>
      {figures.error ? <p role="alert" className="text-[13px] font-semibold" style={{ color: "var(--danger-ink)" }}>Couldn&apos;t load the platform figures. <button type="button" onClick={figures.reload} className="underline">Try again</button></p> : null}

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-8"><ActivityChart /></div>
        <Card className="lg:col-span-4 !px-0 !pb-2">
          <div className="px-6"><CardTitle title="Waiting the longest" subtitle={`We answer within ${SLA_DAYS} days`} /></div>
          {pending.length === 0 ? (
            <p className="px-6 pb-4 text-[13.5px]" style={{ color: "var(--text-muted)" }}>Nothing is waiting. Every queue is clear.</p>
          ) : (
            <ul className="-mt-2">
              {pending.slice(0, 6).map((p) => (
                <li key={`${p.queue}-${p.id}`} style={{ borderTop: "1px solid var(--muted)" }}>
                  <Link href={p.href} className="sa-row-link !px-6">
                    <Avatar name={p.person} size={32} />
                    <span className="flex-1 min-w-0">
                      <span className="block text-[13.5px] font-semibold truncate" style={{ color: "var(--text)" }}>{p.acronym}</span>
                      <span className="block text-[12px] truncate" style={{ color: "var(--text-muted)" }}>{QUEUE_INFO[p.queue].label} · {p.person}</span>
                    </span>
                    <WaitingBadge since={p.since} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card>
          <CardTitle title="Where conferences are" subtitle={`${live.length} live conference${live.length === 1 ? "" : "s"}, by their dates`} />
          <ul className="flex flex-col gap-3">
            {STAGES.map((s) => (
              <li key={s.key}>
                <div className="flex justify-between text-[13px] mb-1"><span style={{ color: "var(--text-soft)" }}>{s.label}</span><b className="tabular-nums" style={{ color: "var(--text)" }}>{stageCount[s.key]}</b></div>
                <div className="sa-meter"><span style={{ width: `${(stageCount[s.key] / biggestStage) * 100}%`, background: s.color }} /></div>
              </li>
            ))}
          </ul>
        </Card>

        <Card className="!px-0 !pb-2">
          <div className="px-6"><CardTitle title="Licenses ending soon" right={<Link href="/super-admin/conferences" className="text-[12.5px] font-semibold" style={{ color: "var(--primary)" }}>All conferences</Link>} /></div>
          {expiring.length === 0 ? (
            <p className="px-6 pb-4 text-[13.5px]" style={{ color: "var(--text-muted)" }}>No live conferences yet.</p>
          ) : (
            <ul className="-mt-2">
              {expiring.slice(0, 5).map((c) => (
                <li key={c.id} style={{ borderTop: "1px solid var(--muted)" }}>
                  <Link href={`/super-admin/conferences/${c.id}`} className="sa-row-link !px-6">
                    <span className="w-9 h-9 rounded-[10px] inline-flex items-center justify-center text-[11px] font-extrabold shrink-0" style={{ background: "var(--primary-soft-hover)", color: "#5B21B6" }}>{c.acronym.slice(0, 2).toUpperCase()}</span>
                    <span className="flex-1 min-w-0">
                      <span className="block text-[13.5px] font-semibold truncate" style={{ color: "var(--text)" }}>{c.acronym}</span>
                      <span className="block text-[12px] truncate" style={{ color: "var(--text-muted)" }}>{num(c.papers)} papers · {c.onTrial ? "trial" : `ends ${fmtDate(c.licenseExpiry)}`}</span>
                    </span>
                    <Badge tone={c.left <= 3 ? "danger" : c.left <= 7 ? "warning" : "neutral"}>{c.left <= 0 ? "Ended" : `${c.left} day${c.left === 1 ? "" : "s"}`}</Badge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardTitle title="Recent activity" right={<Link href="/super-admin/audit-log" className="text-[12.5px] font-semibold" style={{ color: "var(--primary)" }}>Activity log</Link>} />
          {activity.length === 0 ? (
            <p className="text-[13.5px]" style={{ color: "var(--text-muted)" }}>Nothing yet.</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {activity.map((a) => (
                <li key={a.id} className="flex gap-2.5">
                  <span className="mt-[6px] h-2 w-2 shrink-0 rounded-full" style={{ background: TONES[activityTone(a.action)].solid }} aria-hidden="true" />
                  <span className="min-w-0 text-[13px] leading-snug" style={{ color: "var(--text-soft)" }}>
                    {activityText(a)}
                    <span className="block text-[11.5px]" style={{ color: "var(--text-muted)" }}>{fmtDateTime(a.occurredAt)}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {health.length > 0 && (
        <Card className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {health.map((h) => (
            <div key={h.label} className="flex flex-col gap-1">
              <span className="text-[12.5px] font-semibold" style={{ color: "var(--text-muted)" }}>{h.label}{h.period ? ` · ${days === 365 ? "a year" : `${days} days`}` : ""}</span>
              <b className="text-[19px] tabular-nums" style={{ color: "var(--text)" }}>{h.value}</b>
              <span className="text-[12px]" style={{ color: "var(--text-muted)" }}>{h.note}</span>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
