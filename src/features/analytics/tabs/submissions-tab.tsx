import { useState, Fragment, type ReactNode } from "react";
import type { AnalyticsData } from "../data";
import {
  FileText, CheckCircle2, XCircle, PauseCircle, RotateCcw, HelpCircle,
  Users, User, Globe2, Building2, Calendar, Tag, PieChart as PieChartIcon, LayoutList, Check,
  type LucideIcon,
} from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, PieChart, Pie } from "recharts";
import { AnalyticsCard, AnalyticsStatCard, AnalyticsTable, AnalyticsEmptyState, CountryFlag, SectionLabel, StatChip, SearchInput, FilteredTable } from "../components";
import { CHART_COLORS, TOOLTIP_STYLE, AXIS_STYLE, GRID } from "../chart-theme";
import { ZoomChart } from "../zoom-chart";

const SHOW_OPTIONS = [
  { id: "general", label: "General" },
  { id: "bycountry", label: "By Country" },
  { id: "byinstitution", label: "By Institution" },
  { id: "bydate", label: "By Date" },
  { id: "keywords", label: "Keywords" },
];

const SECTION_KEY: Record<string, string> = {
  general: "general",
  bycountry: "bycountry", byinstitution: "byinstitution", bydate: "bydate", keywords: "keywords",
};

/** The icon of a decision, by its outcome (the chair names the decisions, the outcome is what the system knows). */
const DECISION_ICON: Record<string, LucideIcon> = {
  accept: CheckCircle2, registered: CheckCircle2, reject: XCircle, revise: RotateCcw, waitlist: PauseCircle, no_decision: HelpCircle,
};

/** Slice colour of a decision in the donut, by its outcome (Hold and No Decision must not look the same). */
const DONUT_COLOR: Record<string, string> = {
  accept: CHART_COLORS.success, registered: CHART_COLORS.success, reject: CHART_COLORS.danger,
  revise: CHART_COLORS.warning, waitlist: CHART_COLORS.primary, no_decision: "#CBD5E1",
};

function fmt(n: number | string | null | undefined) {
  return typeof n === "number" ? n.toLocaleString() : n;
}
function pct(n: number, total: number) {
  if (!total) return "0%";
  return `${Math.round((n / total) * 1000) / 10}%`;
}

export default function SubmissionsTab({ data }: { data: AnalyticsData }) {
  const s = data.summary;
  const [show, setShow] = useState<string[]>(["general"]);
  const [countryQuery, setCountryQuery] = useState("");
  const [countryFilter, setCountryFilter] = useState<"all" | "domestic" | "international">("all");
  const [instQuery, setInstQuery] = useState("");
  const [instFilter, setInstFilter] = useState<"all" | "domestic" | "international">("all");
  const [keywordQuery, setKeywordQuery] = useState("");

  // Newest selection goes to the front — that's what drives "most recently clicked shows on top".
  // "General" can't be switched off when it's the only thing selected — it's the floor, so the
  // view never lands on "nothing selected".
  const toggleShow = (id: string) => {
    setShow((prev) => {
      if (prev.includes(id)) {
        if (id === "general" && prev.length === 1) return prev;
        return prev.filter((x) => x !== id);
      }
      return [id, ...prev];
    });
  };

  // Dedupe show[] down to distinct section keys, keeping only the first (= most recent) occurrence
  // of each — this is what turns click order into render order.
  const orderedKeys: string[] = [];
  const seenKeys = new Set<string>();
  show.forEach((id) => {
    const key = SECTION_KEY[id];
    if (key && !seenKeys.has(key)) { seenKeys.add(key); orderedKeys.push(key); }
  });

  const singlePct = data.authors?.singleAuthorPapersPct ?? 0;
  const multiPct = Math.round((100 - singlePct) * 10) / 10;

  // Papers whose lead author gave no country: counted in All, but neither Domestic nor International.
  const noCountry = s.domesticPapers != null ? s.totalPapers - s.domesticPapers - (s.internationalPapers ?? 0) : 0;
  const noCountryAccepted = s.accepted - s.domesticAccepted - s.internationalAccepted;

  // Key Metrics rows: Domestic / International are the papers whose lead author's country is (or is not) the conference country.
  const dom = { n: s.domesticPapers ?? 0, acc: s.domesticAccepted, rej: s.domesticRejected };
  const intl = { n: s.internationalPapers ?? 0, acc: s.internationalAccepted, rej: s.internationalRejected };
  const all = { n: s.totalPapers, acc: s.accepted, rej: s.rejected };
  const perCol = (f: (g: { n: number; acc: number; rej: number }) => string) => ({ all: f(all), domestic: f(dom), international: f(intl) });
  const num = (v: number) => fmt(v) as string;
  type KeyRow = { metric: string; all: string; domestic: string; international: string; tone?: string };
  const keyRows: KeyRow[] = [
    { metric: "Submissions", ...perCol((g) => num(g.n)) },
    { metric: "Share of papers with a country", all: "100%", domestic: `${s.domesticPct ?? 0}%`, international: `${s.internationalPct ?? 0}%` },
    { metric: "Accepted", ...perCol((g) => num(g.acc)), tone: "var(--success-ink)" },
    { metric: "Rejected", ...perCol((g) => num(g.rej)), tone: "var(--danger-ink)" },
    { metric: "Decision pending", ...perCol((g) => num(g.n - g.acc - g.rej)), tone: "var(--warning-ink)" },
    { metric: "Decided so far", ...perCol((g) => pct(g.acc + g.rej, g.n)) },
    { metric: "Acceptance Rate", ...perCol((g) => pct(g.acc, g.acc + g.rej)) },
    { metric: "Rejection Rate", ...perCol((g) => pct(g.rej, g.acc + g.rej)) },
    // Papers whose lead author gave no country are in neither column: say so, so Domestic + International adds up to All.
    ...(noCountry > 0 ? [{ metric: "Country not given", all: `${fmt(noCountry)} (${fmt(noCountryAccepted)} accepted)`, domestic: "—", international: "—" }] : []),
  ];

  // Every decision with papers (plus No Decision Yet) is one slice of the donut.
  const slices = data.decisionBreakdown.filter((d) => d.count > 0);
  const decisionsView = (
      <div className="space-y-5">
        <SectionLabel icon={PieChartIcon}>Decision Breakdown</SectionLabel>
        <div className="grid lg:grid-cols-5 gap-5 items-stretch">
          <AnalyticsCard title="Decision Breakdown" className="lg:col-span-2">
            <div className="relative mx-auto" style={{ height: 220, width: 220 }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={slices} dataKey="count" nameKey="label" innerRadius={70} outerRadius={104} paddingAngle={slices.length > 1 ? 2 : 0} stroke="none" cornerRadius={4}>
                    {slices.map((d) => <Cell key={d.label} fill={DONUT_COLOR[d.outcome] ?? CHART_COLORS.accent} />)}
                  </Pie>
                  <Tooltip {...TOOLTIP_STYLE} />
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <div style={{ color: "var(--navy)" }} className="text-3xl font-extrabold">{fmt(s.totalPapers)}</div>
                <div style={{ color: "var(--ink-faint)" }} className="text-[0.625rem] font-bold uppercase tracking-wide">Papers</div>
              </div>
            </div>
            <div className="mt-4 space-y-1.5">
              {data.decisionBreakdown.map((d) => (
                <div key={d.label} className="flex items-center justify-between gap-3 text-xs font-semibold" style={{ color: "var(--ink)" }}>
                  <span className="inline-flex items-center gap-1.5 min-w-0">
                    <span style={{ background: DONUT_COLOR[d.outcome] ?? CHART_COLORS.accent }} className="w-2 h-2 rounded-full inline-block shrink-0" />
                    <span className="truncate">{d.label}</span>
                  </span>
                  <span style={{ color: "var(--ink-muted)" }} className="shrink-0">{fmt(d.count)} ({pct(d.count, s.totalPapers)})</span>
                </div>
              ))}
            </div>
          </AnalyticsCard>

          <div className="lg:col-span-3 grid grid-cols-2 sm:grid-cols-3 gap-4 auto-rows-fr [&>div]:h-full">
            <AnalyticsStatCard icon={FileText} tone="primary" value={fmt(s.totalPapers)} label="Total Papers" sublabel="100% of total" />
            {data.decisionBreakdown.map((d) => {
              const Icon = DECISION_ICON[d.outcome] || HelpCircle;
              return (
                <AnalyticsStatCard
                  key={d.label} icon={Icon} tone={d.tone} value={fmt(d.count)}
                  label={d.label.toUpperCase()} sublabel={`${pct(d.count, s.totalPapers)} of total`}
                  progress={s.totalPapers ? d.count / s.totalPapers : 0}
                />
              );
            })}
          </div>
        </div>

        {data.authors && (
          <>
            <SectionLabel icon={Users}>Paper Composition</SectionLabel>
            <AnalyticsCard>
              <div className="flex items-center justify-between mb-2.5">
                <span style={{ color: "var(--ink-muted)" }} className="text-xs font-semibold">Single vs. Multi-Author Papers</span>
                <span style={{ color: "var(--ink-faint)" }} className="text-xs">{fmt(data.authors.singleAuthorPapers + data.authors.multiAuthorPapers)} papers</span>
              </div>
              <div className="w-full h-9 rounded-full overflow-hidden flex shadow-inner" style={{ background: "var(--muted)" }}>
                <div
                  className="h-full flex items-center justify-center text-xs font-extrabold transition-all duration-500"
                  style={{ width: `${singlePct}%`, background: "var(--warning)", color: "#FFFFFF" }}
                >
                  {singlePct >= 12 ? `${singlePct}%` : ""}
                </div>
                <div
                  className="h-full flex items-center justify-center text-xs font-extrabold transition-all duration-500"
                  style={{ width: `${multiPct}%`, background: "var(--secondary)", color: "#FFFFFF" }}
                >
                  {multiPct >= 12 ? `${multiPct}%` : ""}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4 mt-4">
                <div className="flex items-center gap-3">
                  <div style={{ background: "var(--warning-soft)", color: "var(--warning-ink)" }} className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0">
                    <User size="1.125rem" />
                  </div>
                  <div className="min-w-0">
                    <div style={{ color: "var(--navy)" }} className="text-lg font-extrabold leading-none">{fmt(data.authors.singleAuthorPapers)}</div>
                    <div style={{ color: "var(--ink-muted)" }} className="text-[0.6875rem] font-semibold mt-0.5 truncate">Single Author Papers</div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div style={{ background: "var(--secondary-soft)", color: "var(--secondary)" }} className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0">
                    <Users size="1.125rem" />
                  </div>
                  <div className="min-w-0">
                    <div style={{ color: "var(--navy)" }} className="text-lg font-extrabold leading-none">{fmt(data.authors.multiAuthorPapers)}</div>
                    <div style={{ color: "var(--ink-muted)" }} className="text-[0.6875rem] font-semibold mt-0.5 truncate">Multi Author Papers</div>
                  </div>
                </div>
              </div>
            </AnalyticsCard>
          </>
        )}
      </div>
  );

  const sections: Record<string, ReactNode> = {
    // How many authors papers tend to have — general submission shape, not decision-outcome data
    // (Decision Breakdown + Paper Composition both live under "decisions" below).
    general: (
      <div className="space-y-5">
        {decisionsView}
        {data.authors ? (
          <>
            <SectionLabel icon={LayoutList}>Charts</SectionLabel>
            <div className={s.domesticPapers != null ? "grid lg:grid-cols-2 gap-5 items-stretch" : "max-w-lg"}>
              <AnalyticsCard title="Authors per Paper">
                <div className="grid grid-cols-4 gap-2 mb-3">
                  {[
                    { label: "Average", value: data.authors.avgAuthorsPerPaper },
                    { label: "Maximum", value: data.authors.maxAuthorsOnPaper },
                    { label: "Single Author", value: fmt(data.authors.singleAuthorPapers) },
                    { label: "Multi Author", value: fmt(data.authors.multiAuthorPapers) },
                  ].map((k) => (
                    <div key={k.label} style={{ background: "var(--canvas)", border: "1px solid var(--border)" }} className="rounded-lg px-2 py-2 text-center">
                      <div style={{ color: "var(--navy)" }} className="text-sm font-extrabold">{k.value}</div>
                      <div style={{ color: "var(--ink-faint)" }} className="text-[0.5938rem] font-semibold uppercase tracking-wide mt-0.5 leading-tight">{k.label}</div>
                    </div>
                  ))}
                </div>
                <div style={{ height: 170 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.authors.authorsPerSubmissionHistogram} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
                      <CartesianGrid {...GRID} />
                      <XAxis dataKey="bucket" {...AXIS_STYLE} />
                      <YAxis {...AXIS_STYLE} width={32} allowDecimals={false} />
                      <Tooltip {...TOOLTIP_STYLE} />
                      <Bar dataKey="papers" name="Papers" fill={CHART_COLORS.secondary} radius={[4, 4, 0, 0]} maxBarSize={56} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </AnalyticsCard>

              {s.domesticPapers != null && (
                <AnalyticsCard title="Key Metrics">
                  <AnalyticsTable
                    rowKey={(r) => r.metric}
                    columns={[
                      { key: "metric", label: "", render: (r) => <span style={{ color: r.tone }}>{r.metric}</span> },
                      ...(["all", "domestic", "international"] as const).map((k) => ({
                        key: k, label: k === "all" ? "All" : k === "domestic" ? "Domestic" : "International", align: "right" as const,
                        render: (r: KeyRow) => <span style={{ color: r.tone }}>{r[k]}</span>,
                      })),
                    ]}
                    rows={keyRows}
                    initialCount={keyRows.length}
                    sortable={false}
                  />
                  <p style={{ color: "var(--ink-faint)" }} className="text-[0.6875rem] leading-relaxed mt-3">
                    Acceptance rate = accepted ÷ (accepted + rejected), rejection rate = rejected ÷ (accepted + rejected); papers still without a decision are not counted (see Decision pending and Decided so far).
                    A paper is Domestic when its lead author (the corresponding author, else the first) is from the conference country, otherwise International.
                    {noCountry > 0 && " Papers whose lead author gave no country are in All only."}
                  </p>
                </AnalyticsCard>
              )}
            </div>
          </>
        ) : (
          <AnalyticsEmptyState icon={Users} title="Not enough data" message="Author-count breakdowns need more submission volume." />
        )}
      </div>
    ),

    bycountry: (
      <AnalyticsCard title="Submission Analytics by Country">
        {data.countries ? (
          <FilteredTable
            rows={data.countries.table}
            query={countryQuery} setQuery={setCountryQuery}
            filter={{ value: countryFilter, onChange: setCountryFilter }}
            matchDomestic={(r) => r.country === s.domesticCountry}
            chips={<StatChip label="Countries" value={fmt(data.countries.unique)} />}
            columns={[
              { key: "country", label: "Country", render: (r) => <span className="inline-flex items-center gap-1.5"><CountryFlag country={r.country} /> {r.country}</span> },
              { key: "papersSubmitted", label: "Papers Submitted", align: "right", render: (r) => fmt(r.papersSubmitted) },
              { key: "papersAccepted", label: "Papers Accepted", align: "right", render: (r) => fmt(r.papersAccepted) },
              { key: "affiliations", label: "Unique Institutions", align: "right", render: (r) => fmt(r.affiliations) },
            ]}
          />
        ) : (
          <AnalyticsEmptyState icon={Globe2} title="No country data" message="Author country isn't tracked for this conference yet." />
        )}
      </AnalyticsCard>
    ),

    byinstitution: (
      <AnalyticsCard title="Submission Analytics by Institution">
        {data.institutions ? (
          <FilteredTable
            rows={data.institutions.table}
            query={instQuery} setQuery={setInstQuery}
            filter={{ value: instFilter, onChange: setInstFilter }}
            matchDomestic={(r) => r.country === s.domesticCountry}
            chips={<StatChip label="Institutions" value={fmt(data.institutions.unique)} />}
            columns={[
              { key: "name", label: "Institution" },
              { key: "country", label: "Country", render: (r) => <span className="inline-flex items-center gap-1.5"><CountryFlag country={r.country} /> {r.country}</span> },
              { key: "submitted", label: "Papers Submitted", align: "right", render: (r) => fmt(r.submitted) },
              { key: "accepted", label: "Papers Accepted", align: "right", render: (r) => fmt(r.accepted) },
            ]}
          />
        ) : (
          <AnalyticsEmptyState icon={Building2} title="No institution data" message="Institutions aren't normalized yet." />
        )}
      </AnalyticsCard>
    ),

    bydate: <DailyView data={data} s={s} />,

    keywords: (
      <AnalyticsCard title="Keywords">
        {data.keywordStats ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2 flex-wrap">
                <StatChip label="Keywords" value={fmt(data.keywordStats.unique)} />
                <StatChip label="Listed" value={fmt(data.keywordStats.listed)} />
                <StatChip label="Mentions" value={fmt(data.keywordStats.mentions)} />
              </div>
              <SearchInput value={keywordQuery} onChange={setKeywordQuery} placeholder="Search keywords…" />
            </div>
            <div style={{ color: "var(--navy)" }} className="text-xs font-bold">
              Most Mentioned Keywords <span style={{ color: "var(--ink-faint)" }} className="font-normal">({data.topKeywords.length} listed of {fmt(data.keywordStats.unique)})</span>
            </div>
            <AnalyticsTable
              rowKey={(r) => r.keyword}
              columns={[
                { key: "sr", label: "Sr. No.", align: "right", render: (_r, i) => i + 1 },
                { key: "keyword", label: "Keyword" },
                { key: "count", label: "Mentions", align: "right", render: (r) => fmt(r.count) },
              ]}
              rows={data.topKeywords.filter((k) => k.keyword.toLowerCase().includes(keywordQuery.toLowerCase()))}
              initialCount={10}
            />
          </div>
        ) : (
          <AnalyticsEmptyState icon={Tag} title="No keywords yet" message="Keyword trends will appear once submissions start coming in." />
        )}
      </AnalyticsCard>
    ),
  };

  return (
    <div className="space-y-5">
      <AnalyticsCard>
        <div className="flex items-center gap-2 flex-wrap">
          <span style={{ color: "var(--ink-faint)" }} className="text-[0.6875rem] font-bold uppercase tracking-wide mr-1 shrink-0">Show</span>
          {SHOW_OPTIONS.map((opt) => {
            const active = show.includes(opt.id);
            return (
              <button
                key={opt.id}
                onClick={() => toggleShow(opt.id)}
                aria-pressed={active}
                style={{
                  background: active ? "var(--primary-soft)" : "transparent",
                  color: active ? "var(--primary)" : "var(--ink-muted)",
                  border: `1px solid ${active ? "var(--primary-soft-border)" : "var(--border)"}`,
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors hover:bg-[var(--canvas)] shrink-0 cursor-pointer"
              >
                {active && <Check size="0.75rem" strokeWidth={3} />}
                {opt.label}
              </button>
            );
          })}
        </div>
      </AnalyticsCard>

      {orderedKeys.length === 0 && (
        <AnalyticsCard>
          <AnalyticsEmptyState icon={LayoutList} title="Nothing selected" message="Pick one or more views above (General, Rounds, By Country, …) to show their data here." />
        </AnalyticsCard>
      )}

      {orderedKeys.map((key) => <Fragment key={key}>{sections[key]}</Fragment>)}
    </div>
  );
}

// Compact KPI tiles + a daily bar chart with the peak day highlighted in a different color, so
// the "Peak"/"Peak Date" tiles visually tie back to the one bar they describe.
function DailyView({ data, s }: { data: AnalyticsData; s: AnalyticsData["summary"] }) {
  if (!data.submissionsPerDay || !data.peakDay) {
    return (
      <AnalyticsCard title="Papers Submitted per Day">
        <AnalyticsEmptyState icon={Calendar} title="No daily data" message="Day-by-day submission timing isn't available for this conference yet." />
      </AnalyticsCard>
    );
  }

  const maxCount = Math.max(...data.submissionsPerDay.map((d) => d.count));

  return (
    <AnalyticsCard title="Papers Submitted per Day" subtitle={`Peak of ${data.peakDay.count} on ${data.peakDay.date}`}>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-4">
        {[
          { label: "Total", value: fmt(s.totalPapers) },
          { label: "Days", value: data.submissionWindowDays },
          { label: "Peak", value: data.peakDay.count },
          { label: "Peak Date", value: data.peakDay.date },
        ].map((k) => (
          <div key={k.label} style={{ background: "var(--canvas)", border: "1px solid var(--border)" }} className="rounded-lg px-2 py-2.5 text-center">
            <div style={{ color: "var(--navy)" }} className="text-base font-extrabold">{k.value}</div>
            <div style={{ color: "var(--ink-faint)" }} className="text-[0.625rem] font-semibold uppercase tracking-wide mt-0.5">{k.label}</div>
          </div>
        ))}
      </div>
      <ZoomChart data={data.submissionsPerDay} height={280} minPoints={14} overviewKey="count">
        {(v) => (
          <BarChart data={v.data} margin={{ top: 4, right: 4, left: -20, bottom: 20 }} barCategoryGap={v.data.length > 40 ? "8%" : "20%"}>
            <CartesianGrid {...GRID} />
            <XAxis dataKey="date" {...AXIS_STYLE} interval={v.xInterval} angle={-40} textAnchor="end" height={50} />
            <YAxis {...AXIS_STYLE} width={32} label={{ value: "Papers", angle: -90, position: "insideLeft", fontSize: 11, fill: CHART_COLORS.axisText }} />
            <Tooltip {...TOOLTIP_STYLE} />
            <Bar dataKey="count" name="Papers" radius={[3, 3, 0, 0]} maxBarSize={44}>
              {v.data.map((d, i) => (
                <Cell key={i} fill={d.count === maxCount ? CHART_COLORS.warning : CHART_COLORS.primary} />
              ))}
            </Bar>
          </BarChart>
        )}
      </ZoomChart>
    </AnalyticsCard>
  );
}
