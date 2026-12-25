import type { ReactNode } from "react";
import { ArrowUpRight, ArrowDownRight, Minus } from "lucide-react";
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from "recharts";
import { AnalyticsTable, type Column } from "../components";
import { CHART_COLORS, TOOLTIP_STYLE, AXIS_STYLE, GRID, legendText } from "../chart-theme";
import { ZoomChart } from "../zoom-chart";

/* Building blocks of the Compare tab. The chosen conference is always the BASELINE ("B"): every change reads "this conference against B", so
   +12 (+18%) means this conference has 12 more (18% more) than B. A is drawn purple and B cyan everywhere, in charts, tables and cards. */

export const SIDE = { a: CHART_COLORS.primary, b: CHART_COLORS.accent };
export type Unit = "" | "%" | "d";
export interface Metric { label: string; a: number | null | undefined; b: number | null | undefined; unit?: Unit; better?: "up" | "down"; hint?: string }

const round1 = (n: number) => Math.round(n * 10) / 10;
export const showValue = (v: number | null | undefined, unit: Unit = "") => (v == null ? "–" : `${v.toLocaleString()}${unit === "%" ? "%" : unit === "d" ? " d" : ""}`);

/** `a` against `b`: an arrow, the difference and (for counts) the relative change. Percent metrics show percentage points. */
export function Delta({ a, b, unit = "", better }: { a: number | null | undefined; b: number | null | undefined; unit?: Unit; better?: "up" | "down" }) {
  if (a == null || b == null) return <span style={{ color: "var(--ink-faint)" }}>–</span>;
  const diff = round1(a - b);
  if (diff === 0) return <span style={{ color: "var(--ink-muted)" }} className="inline-flex items-center gap-1 font-semibold"><Minus size="0.75rem" /> Same</span>;
  const up = diff > 0;
  const good = better ? up === (better === "up") : null;
  const color = good == null ? "var(--primary)" : good ? "var(--success)" : "var(--danger)";
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  const abs = Math.abs(diff).toLocaleString();
  const rel = unit === "" && b ? ` (${up ? "+" : "−"}${Math.abs(round1((diff / b) * 100))}%)` : "";
  return (
    <span style={{ color }} className="inline-flex items-center gap-1 font-bold whitespace-nowrap tabular-nums">
      <Icon size="0.8125rem" /> {up ? "+" : "−"}{abs}{unit === "%" ? " pp" : unit === "d" ? " d" : ""}{rel}
    </span>
  );
}

export function SideLegend({ aName, bName }: { aName: string; bName: string }) {
  return (
    <div className="flex items-center gap-4 flex-wrap text-xs font-semibold">
      <span className="inline-flex items-center gap-1.5" style={{ color: "var(--navy)" }}><span style={{ background: SIDE.a }} className="w-2.5 h-2.5 rounded-full" />{aName} <span style={{ color: "var(--ink-faint)" }} className="font-medium">(this conference)</span></span>
      <span className="inline-flex items-center gap-1.5" style={{ color: "var(--navy)" }}><span style={{ background: SIDE.b }} className="w-2.5 h-2.5 rounded-full" />{bName} <span style={{ color: "var(--ink-faint)" }} className="font-medium">(compared with)</span></span>
    </div>
  );
}

/** A big number for each side with the change underneath: the headline of a module. */
export function HeadlineCard({ metric, aName, bName }: { metric: Metric; aName: string; bName: string }) {
  return (
    <div style={{ border: "1px solid var(--border)", boxShadow: "var(--shadow-card)" }} className="bg-white rounded-2xl p-4">
      <div style={{ color: "var(--ink-muted)" }} className="text-xs font-semibold">{metric.label}</div>
      <div className="grid grid-cols-2 gap-3 mt-3">
        {([[aName, metric.a, SIDE.a], [bName, metric.b, SIDE.b]] as const).map(([name, v, color]) => (
          <div key={name} style={{ borderLeft: `3px solid ${color}` }} className="pl-2.5 min-w-0">
            <div style={{ color: "var(--navy)" }} className="text-xl font-extrabold leading-none tabular-nums truncate">{showValue(v, metric.unit)}</div>
            <div style={{ color: "var(--ink-faint)" }} className="text-[0.6563rem] font-semibold mt-1 truncate">{name}</div>
          </div>
        ))}
      </div>
      <div style={{ borderTop: "1px solid var(--muted)" }} className="mt-3 pt-2.5 text-xs"><Delta a={metric.a} b={metric.b} unit={metric.unit} better={metric.better} /></div>
    </div>
  );
}

/** Metric | this conference | the other | change. Sortable like every table of the page. */
export function MetricTable({ rows, aName, bName }: { rows: Metric[]; aName: string; bName: string }) {
  const cols: Column<Metric>[] = [
    { key: "label", label: "Metric", render: (r) => <span title={r.hint}><span style={{ color: "var(--navy)" }} className="font-semibold">{r.label}</span></span> },
    { key: "a", label: aName, align: "right", render: (r) => <span style={{ color: SIDE.a }} className="font-bold">{showValue(r.a, r.unit)}</span> },
    { key: "b", label: bName, align: "right", render: (r) => <span style={{ color: "var(--ink)" }} className="font-bold">{showValue(r.b, r.unit)}</span> },
    { key: "change", label: `Change vs ${bName}`, align: "right", sortValue: (r) => (r.a == null || r.b == null ? null : r.a - r.b), render: (r) => <Delta a={r.a} b={r.b} unit={r.unit} better={r.better} /> },
  ];
  return <AnalyticsTable columns={cols} rows={rows} rowKey={(r) => r.label} initialCount={50} />;
}

type Pair = { name: string; a: number; b: number };

/** Two bars (this conference, the other) for every name. */
export function PairBars({ data, aName, bName, height = 240, unit = "", xLabel }: { data: Pair[]; aName: string; bName: string; height?: number; unit?: "" | "%"; xLabel?: string }) {
  return (
    <ZoomChart data={data} height={height} minPoints={10} overviewKey="a">
      {(v) => (
        <BarChart data={v.data} margin={{ top: 8, right: 8, left: -12, bottom: xLabel ? 18 : 0 }} barCategoryGap="18%">
          <CartesianGrid {...GRID} />
          <XAxis dataKey="name" {...AXIS_STYLE} interval={v.xInterval} label={xLabel ? { value: xLabel, position: "insideBottom", offset: -6, fontSize: 11, fill: CHART_COLORS.axisText } : undefined} />
          <YAxis {...AXIS_STYLE} width={44} allowDecimals={false} unit={unit} />
          <Tooltip {...TOOLTIP_STYLE} formatter={(v) => `${Number(v).toLocaleString()}${unit}`} />
          <Legend formatter={legendText} wrapperStyle={{ fontSize: 12 }} />
          <Bar dataKey="a" name={aName} fill={SIDE.a} radius={[6, 6, 0, 0]} maxBarSize={36} />
          <Bar dataKey="b" name={bName} fill={SIDE.b} radius={[6, 6, 0, 0]} maxBarSize={36} />
        </BarChart>
      )}
    </ZoomChart>
  );
}

export function PairLine({ data, aName, bName, xLabel, height = 260 }: { data: Array<{ day: number; a: number; b: number }>; aName: string; bName: string; xLabel: string; height?: number }) {
  return (
    <ZoomChart data={data} height={height} minPoints={14} overviewKey="a">
      {(v) => (
        <LineChart data={v.data} margin={{ top: 8, right: 12, left: -12, bottom: 18 }}>
          <CartesianGrid {...GRID} />
          <XAxis dataKey="day" {...AXIS_STYLE} interval={v.xInterval} label={{ value: xLabel, position: "insideBottom", offset: -6, fontSize: 11, fill: CHART_COLORS.axisText }} />
          <YAxis {...AXIS_STYLE} width={44} allowDecimals={false} />
          <Tooltip {...TOOLTIP_STYLE} labelFormatter={(d) => `Day ${d}`} />
          <Legend formatter={legendText} wrapperStyle={{ fontSize: 12 }} />
          <Line type="monotone" dataKey="a" name={aName} stroke={SIDE.a} strokeWidth={2.5} dot={v.dots ? { r: 3, fill: "#fff", strokeWidth: 2 } : false} activeDot={{ r: 5 }} />
          <Line type="monotone" dataKey="b" name={bName} stroke={SIDE.b} strokeWidth={2.5} dot={v.dots ? { r: 3, fill: "#fff", strokeWidth: 2 } : false} activeDot={{ r: 5 }} />
        </LineChart>
      )}
    </ZoomChart>
  );
}

export function Note({ children }: { children: ReactNode }) {
  return <p style={{ color: "var(--ink-faint)" }} className="text-xs">{children}</p>;
}
