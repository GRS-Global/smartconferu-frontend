"use client";

import { Eye, Globe2, MousePointerClick, Users } from "lucide-react";
import { useMemo, useState, useSyncExternalStore } from "react";
import { SAMPLE_CALLS, daysLeft, shortDate } from "../sample-data";
import { statsFor } from "../visit-stats";
import { SmartCfpHeader } from "./smart-cfp-header";

/* "My calls": the organizer's published Smart CFP calls with who looked at them. DESIGN PREVIEW: the numbers below are made up from the
   call's slug (so they stay the same between visits). When the backend counts visits, the same shapes come from it: a count per day,
   plus the clicks on Submit / Website / Save. Only totals are shown, never a visitor's name or email. */

const RANGES = [7, 30, 90] as const;
type Range = (typeof RANGES)[number];

const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
const fmt = (n: number) => n.toLocaleString("en-US");
const lastN = (a: number[], n: number) => a.slice(a.length - n);

function Spark({ data, w = 96, h = 28 }: { data: number[]; w?: number; h?: number }) {
  const max = Math.max(...data, 1);
  const pts = data.map((v, i) => `${(i / (data.length - 1)) * w},${h - 2 - (v / max) * (h - 4)}`).join(" ");
  return <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true"><polyline points={pts} fill="none" stroke="#6d4fe0" strokeWidth="1.75" strokeLinejoin="round" strokeLinecap="round" /></svg>;
}

/** Views (area) and unique visitors (line) for the chosen range; hover shows the day. */
function Chart({ views, unique }: { views: number[]; unique: number[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 720, H = 220, L = 38, B = 22, T = 10, R = 8;
  const max = Math.max(...views, 1), top = Math.ceil(max / 10) * 10;
  const x = (i: number) => L + (i / (views.length - 1)) * (W - L - R);
  const y = (v: number) => T + (1 - v / top) * (H - T - B);
  const line = (a: number[]) => a.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join("");
  const day = (i: number) => { const d = new Date(); d.setDate(d.getDate() - (views.length - 1 - i)); return d.toLocaleDateString("en-US", { day: "numeric", month: "short" }); };
  const ticks = [0, 0.5, 1].map((k) => Math.round(top * k));
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label="Views and unique visitors per day"
        onMouseLeave={() => setHover(null)}
        onMouseMove={(e) => { const b = e.currentTarget.getBoundingClientRect(); const px = ((e.clientX - b.left) / b.width) * W; setHover(Math.max(0, Math.min(views.length - 1, Math.round(((px - L) / (W - L - R)) * (views.length - 1))))); }}>
        {ticks.map((t) => <g key={t}><line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="#e3e8f4" /><text x={L - 6} y={y(t) + 3} textAnchor="end" fontSize="10" fill="#7a86a3">{t}</text></g>)}
        <path d={`${line(views)}L${x(views.length - 1)},${y(0)}L${x(0)},${y(0)}Z`} fill="#6d4fe0" opacity=".12" />
        <path d={line(views)} fill="none" stroke="#6d4fe0" strokeWidth="2" strokeLinejoin="round" />
        <path d={line(unique)} fill="none" stroke="#e0a21f" strokeWidth="2" strokeLinejoin="round" strokeDasharray="4 3" />
        {[0, Math.floor(views.length / 2), views.length - 1].map((i) => <text key={i} x={x(i)} y={H - 6} textAnchor={i === 0 ? "start" : i === views.length - 1 ? "end" : "middle"} fontSize="10" fill="#7a86a3">{day(i)}</text>)}
        {hover !== null && <g><line x1={x(hover)} x2={x(hover)} y1={T} y2={H - B} stroke="#6d4fe0" opacity=".35" /><circle cx={x(hover)} cy={y(views[hover])} r="4" fill="#6d4fe0" /><circle cx={x(hover)} cy={y(unique[hover])} r="4" fill="#e0a21f" /></g>}
      </svg>
      {hover !== null && (
        <div className="pointer-events-none absolute top-1 rounded-lg bg-[#0f1b3d] px-3 py-2 text-xs text-white shadow-lg" style={{ left: `${(x(hover) / W) * 100}%`, transform: `translateX(${hover > views.length * 0.7 ? "-105%" : "8%"})` }}>
          <b>{day(hover)}</b><br />{views[hover]} views · {unique[hover]} unique
        </div>
      )}
    </div>
  );
}

const CARD = "rounded-2xl border border-[#e3e8f4] bg-white shadow-[0_1px_2px_rgba(15,27,61,.04),0_8px_24px_-12px_rgba(15,27,61,.12)]";

/** False while the server draws the page, true in the browser: the numbers depend on today's date, so they are drawn only there. */
const useMounted = () => useSyncExternalStore(() => () => {}, () => true, () => false);

export function MyCallsPage({ fontClass }: { fontClass: string }) {
  const mounted = useMounted();
  return (
    <div className={`${fontClass} min-h-screen bg-[#f5f7fc] text-[#0f1b3d]`}>
      <SmartCfpHeader />
      {mounted ? <Body /> : <div className="min-h-[60vh]" aria-busy="true" />}
    </div>
  );
}

function Body() {
  const mine = useMemo(() => SAMPLE_CALLS.slice(0, 4), []);
  const all = useMemo(() => Object.fromEntries(mine.map((c) => [c.slug, statsFor(c)])), [mine]);
  const [slug, setSlug] = useState(mine[0].slug);
  const [range, setRange] = useState<Range>(30);
  const call = mine.find((c) => c.slug === slug) ?? mine[0];
  const s = all[call.slug];
  const views = lastN(s.views, range), unique = lastN(s.unique, range);
  const prev = s.views.slice(s.views.length - range * 2, s.views.length - range);
  const tv = sum(views), tu = sum(unique);
  const change = prev.length === range && sum(prev) > 0 ? Math.round(((tv - sum(prev)) / sum(prev)) * 100) : null;
  const scale = tv / sum(s.views);
  const submit = Math.round(s.submit * scale), website = Math.round(s.website * scale), saved = Math.round(s.saved * scale);
  const best = views.indexOf(Math.max(...views));
  const bestDay = (() => { const d = new Date(); d.setDate(d.getDate() - (views.length - 1 - best)); return d.toLocaleDateString("en-US", { weekday: "long", day: "numeric", month: "short" }); })();
  const totalAll30 = sum(mine.map((c) => sum(lastN(all[c.slug].views, 30))));
  const uniqAll30 = sum(mine.map((c) => sum(lastN(all[c.slug].unique, 30))));

  return (
    <>
      <main className="mx-auto max-w-[1180px] px-5 pb-20 pt-10">
        <h1 className="m-0 text-[2rem] font-bold" style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}>My calls</h1>
        <p className="mb-2 mt-1.5 max-w-2xl text-[#55627f]">The calls you published, and how many people looked at them. You see totals only, never who a visitor is.</p>
        <p className="mb-6 inline-block rounded-full bg-[#fff6dd] px-3 py-1 text-xs font-semibold text-[#8a6100]">Design preview · the numbers are sample data</p>

        <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[[Eye, "Views, last 30 days", fmt(totalAll30)], [Users, "Unique visitors", fmt(uniqAll30)], [Globe2, "Calls published", String(mine.length)], [MousePointerClick, "Clicked Submit", fmt(sum(mine.map((c) => all[c.slug].submit)))]].map(([Icon, label, val]) => {
            const I = Icon as typeof Eye;
            return <div key={label as string} className={`${CARD} flex items-center gap-3 p-4`}><span className="grid h-10 w-10 place-items-center rounded-xl bg-[#efeafd] text-[#6d4fe0]"><I size={18} aria-hidden="true" /></span><div><div className="text-[1.375rem] font-bold leading-tight">{val as string}</div><div className="text-xs text-[#7a86a3]">{label as string}</div></div></div>;
          })}
        </div>

        <div className={`${CARD} mb-6 overflow-x-auto`}>
          <table className="w-full min-w-[46rem] border-collapse text-sm">
            <thead><tr className="border-b border-[#e3e8f4] bg-[#f8f9fe] text-left text-xs font-semibold text-[#7a86a3]">
              {["Call", "Status", "Views (30 days)", "Unique", "Trend", "Deadline"].map((h) => <th key={h} className="px-4 py-3">{h}</th>)}
            </tr></thead>
            <tbody>
              {mine.map((c) => {
                const st = all[c.slug], v30 = sum(lastN(st.views, 30)), open = daysLeft(c.deadline) >= 0, on = c.slug === call.slug;
                return (
                  <tr key={c.slug} onClick={() => setSlug(c.slug)} className={`cursor-pointer border-b border-[#eef1fa] transition-colors last:border-0 hover:bg-[#f8f9fe] ${on ? "bg-[#f3efff]" : ""}`} aria-selected={on}>
                    <td className="px-4 py-3.5"><button type="button" onClick={() => setSlug(c.slug)} className="cursor-pointer border-0 bg-transparent p-0 text-left"><b className="block text-[#0f1b3d]">{c.acronym}</b><span className="block max-w-[22rem] truncate text-xs text-[#7a86a3]">{c.title}</span></button></td>
                    <td className="px-4 py-3.5"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${open ? "bg-[#e3f6ee] text-[#0f8a5f]" : "bg-[#eef1fa] text-[#55627f]"}`}>{open ? "Accepting papers" : "Closed"}</span></td>
                    <td className="px-4 py-3.5 font-semibold">👁 {fmt(v30)}</td>
                    <td className="px-4 py-3.5 text-[#55627f]">{fmt(sum(lastN(st.unique, 30)))}</td>
                    <td className="px-4 py-3.5"><Spark data={lastN(st.views, 14)} /></td>
                    <td className="px-4 py-3.5 text-[#55627f]">{shortDate(c.deadline)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <section className={`${CARD} p-6`} aria-label={`Visitors of ${call.acronym}`}>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div><h2 className="m-0 text-xl font-bold" style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}>{call.acronym} · Visitors</h2><p className="m-0 text-sm text-[#7a86a3]">{call.title}</p></div>
            <div role="group" aria-label="Time range" className="inline-flex rounded-xl bg-[#eef1fa] p-1">
              {RANGES.map((r) => <button key={r} type="button" aria-pressed={range === r} onClick={() => setRange(r)} className={`cursor-pointer rounded-lg border-0 px-3.5 py-1.5 text-sm font-semibold ${range === r ? "bg-white text-[#6d4fe0] shadow-sm" : "bg-transparent text-[#55627f]"}`}>{r} days</button>)}
            </div>
          </div>

          <div className="mb-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div><div className="text-xs text-[#7a86a3]">Views</div><div className="text-2xl font-bold">{fmt(tv)}</div>{change !== null && <div className={`text-xs font-semibold ${change >= 0 ? "text-[#0f8a5f]" : "text-[#c2410c]"}`}>{change >= 0 ? "▲" : "▼"} {Math.abs(change)}% vs the {range} days before</div>}</div>
            <div><div className="text-xs text-[#7a86a3]">Unique visitors</div><div className="text-2xl font-bold">{fmt(tu)}</div><div className="text-xs text-[#7a86a3]">{(tv / tu).toFixed(1)} views each</div></div>
            <div><div className="text-xs text-[#7a86a3]">Best day</div><div className="text-base font-bold">{bestDay}</div><div className="text-xs text-[#7a86a3]">{views[best]} views</div></div>
            <div><div className="text-xs text-[#7a86a3]">Deadline in</div><div className="text-2xl font-bold">{Math.max(daysLeft(call.deadline), 0)} days</div><div className="text-xs text-[#7a86a3]">{shortDate(call.deadline)}</div></div>
          </div>

          <Chart views={views} unique={unique} />
          <div className="mb-6 mt-2 flex gap-5 text-xs text-[#55627f]"><span><i className="mr-1.5 inline-block h-0.5 w-4 bg-[#6d4fe0] align-middle" />Views</span><span><i className="mr-1.5 inline-block h-0.5 w-4 border-t-2 border-dashed border-[#e0a21f] align-middle" />Unique visitors</span></div>

          <h3 className="mb-3 mt-6 text-sm font-bold">What visitors did</h3>
          <div className="grid gap-3 sm:grid-cols-4">
            {[["Viewed the call", tv, 100], ["Opened the website", website, (website / tv) * 100], ["Saved the call", saved, (saved / tv) * 100], ["Clicked Submit", submit, (submit / tv) * 100]].map(([l, n, p]) => (
              <div key={l as string} className="rounded-xl bg-[#f8f9fe] p-4"><div className="text-xs text-[#7a86a3]">{l as string}</div><div className="text-xl font-bold">{fmt(n as number)}</div><div className="text-xs font-semibold text-[#6d4fe0]">{(p as number).toFixed(p === 100 ? 0 : 1)}% of views</div></div>
            ))}
          </div>
        </section>
      </main>
    </>
  );
}
