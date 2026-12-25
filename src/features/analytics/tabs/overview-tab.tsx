import { Fragment } from "react";
import type { AnalyticsData } from "../data";
import type { Conference } from "@/types/conference";
import { FileText, CheckCircle2, XCircle, HelpCircle, Users, Globe2, Sparkles, MapPin, Calendar, ChevronRight } from "lucide-react";
import { AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { legendText } from "../chart-theme";
import { ZoomChart } from "../zoom-chart";
import { AnalyticsCard, AnalyticsStatCard, AnalyticsEmptyState } from "../components";
import { CHART_COLORS, TOOLTIP_STYLE, AXIS_STYLE, GRID, STATUS_TONE, type Tone } from "../chart-theme";

export default function OverviewTab({ conference, data, onTabChange = () => {} }: { conference: Conference; data: AnalyticsData; onTabChange?: (tab: string) => void }) {
  const s = data.summary;
  const hasDomInt = s.domesticPapers != null;
  // The decisions the chair set up, other than accept / reject / still open, shown as small chips under the main cards.
  const noDecision = data.decisionBreakdown.find((d) => d.outcome === "no_decision")?.count ?? s.awaitingDecision;
  const otherDecisions = data.decisionBreakdown.filter((d) => !["accept", "registered", "reject", "no_decision"].includes(d.outcome) && d.count > 0);

  type GlanceRow = { label: string; count: number; share: string; total?: boolean; tone?: Tone; action?: { label: string; tab: string } };
  const glanceGroups = ([
    {
      group: "Decision Status",
      rows: [
        { label: "Papers Submitted", count: s.totalPapers, share: "100%", total: true, action: { label: "Details", tab: "submissions" } },
        { label: "Accepted", count: s.accepted, share: `${s.acceptanceRate}%`, tone: "success", action: { label: "Decisions", tab: "submissions" } },
        { label: "Rejected", count: s.rejected, share: pct(s.rejected, s.totalPapers), tone: "danger" },
        { label: "Under Review", count: s.underReview, share: pct(s.underReview, s.totalPapers), tone: "neutral" },
      ],
    },
    hasDomInt && {
      group: "Geography",
      rows: [
        { label: `Domestic Papers (${s.domesticCountry})`, count: s.domesticPapers ?? 0, share: `${s.domesticPct}%`, action: { label: "By Country", tab: "countries" } },
        { label: "International Papers", count: s.internationalPapers ?? 0, share: `${s.internationalPct}%` },
      ],
    },
    {
      group: "Participation",
      rows: [
        { label: "Unique Authors", count: s.uniqueAuthors, share: "—", action: { label: "Authors", tab: "authors" } },
        s.organizations != null && { label: "Organizations", count: s.organizations, share: "—", action: { label: "Institutions", tab: "institutions" } },
        s.countries != null && { label: "Countries Represented", count: s.countries, share: "—", action: { label: "By Country", tab: "countries" } },
      ].filter(Boolean) as GlanceRow[],
    },
  ] as Array<false | { group: string; rows: GlanceRow[] }>).filter((g): g is { group: string; rows: GlanceRow[] } => g !== false);

  const location = [conference?.city, conference?.country].filter(Boolean).join(", ");
  const dateRange = formatDateRange(conference?.startDate, conference?.endDate);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <AnalyticsStatCard icon={FileText} tone="primary" value={fmt(s.totalPapers)} label="Total Papers"
          sublabel={hasDomInt ? `${s.domesticPct}% domestic · ${s.internationalPct}% intl.` : null} />
        <AnalyticsStatCard icon={CheckCircle2} tone="success" value={fmt(s.accepted)} label="Accepted"
          title="Acceptance rate = accepted / (accepted + rejected). Papers still without a decision are not counted."
          onClick={() => onTabChange("submissions")}
          sublabel={`${pct(s.accepted, s.totalPapers)} of all papers · ${s.acceptanceRate}% acceptance rate`} />
        <AnalyticsStatCard icon={XCircle} tone="danger" value={fmt(s.rejected)} label="Rejected"
          onClick={() => onTabChange("submissions")}
          sublabel={`${pct(s.rejected, s.totalPapers)} of all papers`} />
        <AnalyticsStatCard icon={HelpCircle} tone="warning" value={fmt(noDecision)} label="No Decision Yet"
          onClick={() => onTabChange("submissions")}
          sublabel={`${pct(noDecision, s.totalPapers)} of all papers · still to decide`} />
      </div>

      {(
        <div className="flex flex-wrap items-center gap-2 -mt-1">
          {otherDecisions.map((d) => (
            <span key={d.label} style={{ background: "var(--muted)", color: "var(--ink-soft)", border: "1px solid var(--border)" }}
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold">
              {d.label} <b style={{ color: "var(--navy)" }}>{fmt(d.count)}</b>
              <span style={{ color: "var(--ink-faint)" }}>{pct(d.count, s.totalPapers)}</span>
            </span>
          ))}
          <span style={{ background: "var(--muted)", color: "var(--ink-soft)", border: "1px solid var(--border)" }}
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold">
            <Users size="0.75rem" /> Unique Authors <b style={{ color: "var(--navy)" }}>{fmt(s.uniqueAuthors)}</b>
          </span>
          <span style={{ background: "var(--muted)", color: "var(--ink-soft)", border: "1px solid var(--border)" }}
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold">
            <Globe2 size="0.75rem" /> Countries <b style={{ color: "var(--navy)" }}>{s.countries != null ? fmt(s.countries) : "—"}</b>
          </span>
        </div>
      )}

      <AnalyticsCard>
        <div style={{ color: "var(--primary)" }} className="text-[0.6875rem] font-bold uppercase tracking-wide">Summary</div>
        <h3 style={{ color: "var(--navy)" }} className="text-xl font-extrabold tracking-tight mt-1">
          {conference?.acronym || conference?.name || "This conference"}
        </h3>
        {(location || dateRange) && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2">
            {location && (
              <span style={{ color: "var(--ink-muted)" }} className="inline-flex items-center gap-1.5 text-xs font-medium">
                <MapPin size="0.8125rem" /> {location}
              </span>
            )}
            {dateRange && (
              <span style={{ color: "var(--ink-muted)" }} className="inline-flex items-center gap-1.5 text-xs font-medium">
                <Calendar size="0.8125rem" /> {dateRange}
              </span>
            )}
          </div>
        )}
        <p style={{ color: "var(--ink-soft)" }} className="text-sm leading-relaxed mt-3">
          {conference?.acronym || "This conference"} received <b style={{ color: "var(--ink)" }}>{fmt(s.totalPapers)}</b> papers from <b style={{ color: "var(--ink)" }}>{fmt(s.uniqueAuthors)}</b> authors
          {s.countries != null && <> across <b style={{ color: "var(--ink)" }}>{s.countries}</b> countries{s.organizations != null && <> and <b style={{ color: "var(--ink)" }}>{fmt(s.organizations)}</b> organizations</>}</>}.{" "}
          <b style={{ color: "var(--ink)" }}>{fmt(s.accepted)}</b> were accepted at a <b style={{ color: "var(--ink)" }}>{s.acceptanceRate}%</b> acceptance rate, with <b style={{ color: "var(--ink)" }}>{fmt(s.rejected)}</b> rejected.
          {hasDomInt && <> Submissions were <b style={{ color: "var(--ink)" }}>{s.domesticPct}%</b> domestic ({s.domesticCountry}) and <b style={{ color: "var(--ink)" }}>{s.internationalPct}%</b> international.</>}
        </p>
      </AnalyticsCard>

      <div className="grid sm:grid-cols-2 gap-5">
        <AnalyticsCard title="Submissions Over Time">
          {data.submissionsOverTime ? (
            <ZoomChart data={data.submissionsOverTime} height={220} overviewKey="cumulative">
              {(v) => (
                <AreaChart data={v.data} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="ovTimeFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={CHART_COLORS.primary} stopOpacity={0.35} />
                      <stop offset="100%" stopColor={CHART_COLORS.primary} stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid {...GRID} />
                  <XAxis dataKey="date" {...AXIS_STYLE} interval={v.xInterval} />
                  <YAxis {...AXIS_STYLE} width={40} />
                  <Tooltip {...TOOLTIP_STYLE} />
                  <Area type="monotone" dataKey="cumulative" name="Submissions" stroke={CHART_COLORS.primary} strokeWidth={2.5} fill="url(#ovTimeFill)" dot={v.dots ? { r: 3, fill: "#fff", strokeWidth: 2 } : false} activeDot={{ r: 5 }} />
                </AreaChart>
              )}
            </ZoomChart>
          ) : (
            <AnalyticsEmptyState icon={Sparkles} title="Not enough data yet" message="Submission timing trends will appear here once this conference has more activity." />
          )}
        </AnalyticsCard>

        <AnalyticsCard title="Domestic vs International">
          {hasDomInt ? (
            <div style={{ height: 220 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={[
                  { name: "Accepted", Domestic: s.domesticAccepted, International: s.internationalAccepted },
                  { name: "Rejected", Domestic: s.domesticRejected, International: s.internationalRejected },
                ]} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                  <CartesianGrid {...GRID} />
                  <XAxis dataKey="name" {...AXIS_STYLE} />
                  <YAxis {...AXIS_STYLE} width={40} />
                  <Tooltip {...TOOLTIP_STYLE} />
                  <Legend formatter={legendText} wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="Domestic" fill={CHART_COLORS.warning} radius={[6, 6, 0, 0]} maxBarSize={56} />
                  <Bar dataKey="International" fill={CHART_COLORS.primary} radius={[6, 6, 0, 0]} maxBarSize={56} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <AnalyticsEmptyState icon={Globe2} title="No country data" message="Domestic/international split needs author country data, which this conference doesn't have yet." />
          )}
        </AnalyticsCard>
      </div>

      <AnalyticsCard title="Conference at a Glance">
        <div className="overflow-x-auto -mx-1">
          <table className="ui-table ui-table-grouped w-full text-xs min-w-[28.75rem] border-separate" style={{ borderSpacing: 0 }}>
            <thead>
              <tr style={{ borderBottom: "1px solid var(--border)" }}>
                <th style={{ color: "var(--ink-muted)" }} className="text-left px-3 py-2 font-semibold">Metric</th>
                <th style={{ color: "var(--ink-muted)" }} className="text-right px-3 py-2 font-semibold">Count</th>
                <th style={{ color: "var(--ink-muted)" }} className="text-right px-3 py-2 font-semibold">Share</th>
                <th className="px-3 py-2 w-px" />
              </tr>
            </thead>
            <tbody>
              {glanceGroups.map((g, gi) => (
                <Fragment key={g.group}>
                  <tr>
                    <td
                      colSpan={4}
                      style={{ color: "var(--ink-faint)", borderTop: gi > 0 ? "1px solid var(--border)" : "none" }}
                      className={`px-3 text-[0.625rem] font-bold uppercase tracking-wide ${gi > 0 ? "pt-3 pb-1.5" : "pt-1 pb-1.5"}`}
                    >
                      {g.group}
                    </td>
                  </tr>
                  {g.rows.map((r, ri) => {
                    const t = r.tone ? STATUS_TONE[r.tone] : null;
                    return (
                      <tr key={r.label} style={{ background: r.total ? "var(--muted)" : undefined }} className={`transition-colors ${ri % 2 ? "ui-row-alt" : ""}`}>
                        <td style={{ color: "var(--ink)", borderBottom: "1px solid var(--muted)" }} className={`px-3 py-2.5 ${r.total ? "font-bold" : "font-medium"}`}>
                          <span className="inline-flex items-center gap-2">
                            {t && <span style={{ background: t.dot }} className="w-1.5 h-1.5 rounded-full inline-block shrink-0" />}
                            {r.label}
                          </span>
                        </td>
                        <td style={{ color: "var(--navy)", borderBottom: "1px solid var(--muted)" }} className="px-3 py-2.5 text-right font-bold tabular-nums">{fmt(r.count)}</td>
                        <td style={{ borderBottom: "1px solid var(--muted)" }} className="px-3 py-2.5 text-right">
                          {t ? (
                            <span style={{ background: t.bg, color: t.fg }} className="inline-block px-2 py-0.5 rounded-full text-[0.6563rem] font-bold tabular-nums">
                              {r.share}
                            </span>
                          ) : (
                            <span style={{ color: "var(--ink-faint)" }} className="tabular-nums">{r.share}</span>
                          )}
                        </td>
                        <td style={{ borderBottom: "1px solid var(--muted)" }} className="px-3 py-2.5 text-right whitespace-nowrap">
                          {r.action && (
                            <button
                              onClick={() => onTabChange(r.action?.tab ?? "")}
                              style={{ background: "var(--primary-soft)", color: "var(--primary)", border: "1px solid var(--primary-soft-border)" }}
                              className="inline-flex items-center justify-center gap-1 w-32 py-1 rounded-full text-[0.6875rem] font-semibold whitespace-nowrap hover:bg-[var(--primary-soft-hover)] transition-colors cursor-pointer"
                            >
                              {r.action.label} <ChevronRight size="0.75rem" />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </AnalyticsCard>
    </div>
  );
}

function pct(n: number, total: number) {
  if (!total) return "0%";
  return `${Math.round((n / total) * 1000) / 10}%`;
}

function fmt(n: number | string | null | undefined) {
  return typeof n === "number" ? n.toLocaleString() : n;
}

function formatDateRange(startDate: string | undefined, endDate: string | undefined) {
  if (!startDate) return null;
  const start = new Date(startDate);
  const end = endDate ? new Date(endDate) : start;
  const monthShort = (d: Date) => d.toLocaleDateString("en-GB", { month: "short" });
  if (start.getTime() === end.getTime()) return `${start.getDate()} ${monthShort(start)} ${start.getFullYear()}`;
  const sameMonth = start.getMonth() === end.getMonth() && start.getFullYear() === end.getFullYear();
  if (sameMonth) return `${start.getDate()}–${end.getDate()} ${monthShort(end)} ${end.getFullYear()}`;
  return `${start.getDate()} ${monthShort(start)} – ${end.getDate()} ${monthShort(end)} ${end.getFullYear()}`;
}
