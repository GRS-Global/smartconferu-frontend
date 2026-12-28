"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useReducedMotion } from "./motion";

/* "Publish once. Watch it fill up.": the organizer's live call dashboard (sample data). Three tabs rotate by themselves while the
   section is on screen (hover / click stops them): papers arriving, deadline ring + "extend", reach map. Everything is rem-sized. */

const TABS = [
  { icon: "📥", title: "Papers arrive, checked" },
  { icon: "⏱", title: "Deadlines run themselves" },
  { icon: "🌍", title: "See your reach" },
] as const;
const KPIS = [[128, "Submissions"], [31, "Countries"], [87, "Passed AI check"], [9, "Need you"]] as const;
const BARS = [["Submitted", 100, "#a78bfa", 128], ["AI checked", 88, "#8b7cf6", 112], ["Initial check passed", 68, "#67E8F9", 87], ["In peer review", 50, "#34d399", 64], ["Accepted", 32, "#FBBF24", 41]] as const;
const PINS = [["India", 78, 21], ["Germany", 10, 51], ["UK", -2, 53], ["Nigeria", 8, 9], ["Japan", 138, 36], ["Brazil", -48, -15], ["UAE", 54, 24], ["China", 104, 35], ["USA", -98, 39], ["Australia", 134, -25]] as const;
const TOP = [["India", 100, 34], ["Germany", 56, 19], ["UK", 44, 15], ["Nigeria", 30, 10]] as const;
const LAND = [[-100, 45, 32, 20], [-60, -15, 13, 26], [15, 50, 18, 10], [20, 5, 19, 26], [85, 38, 42, 22], [78, 20, 8, 8], [134, -25, 14, 9], [-45, 72, 12, 8]];
const C = 326.7;
const TAB_MS = 6000;

export function LiveDashboard() {
  const reduce = useReducedMotion();
  const root = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  const [shown, setShown] = useState(false);
  const [tab, setTab] = useState(0);
  const [auto, setAuto] = useState(true);
  const [kpi, setKpi] = useState<number[]>([0, 0, 0, 0]);
  const [days, setDays] = useState(22);
  const [ext, setExt] = useState(0);
  const [fullDate, setFullDate] = useState(new Date(2027, 0, 15));
  const [toast, setToast] = useState<{ text: string; hot: boolean }>({ text: "Try it: authors are emailed automatically.", hot: false });
  const [ringOn, setRingOn] = useState(false);

  const stop = useCallback(() => setAuto(false), []);

  // Start everything the first time the section is 35 % on screen.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver((es) => { const r = es[0].intersectionRatio; if (r >= 0.2) setShown(true); if (r >= 0.35) { setSeen(true); io.disconnect(); } }, { threshold: [0.2, 0.35] });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // KPI count-up (1.6 s, ease-out cubic).
  useEffect(() => {
    if (!seen) return;
    if (reduce) { const t = setTimeout(() => setKpi(KPIS.map((k) => k[0])), 0); return () => clearTimeout(t); }
    let raf = 0; const t0 = performance.now();
    const step = (n: number) => {
      const u = Math.min(1, (n - t0) / 1600);
      setKpi(KPIS.map((k) => Math.round(k[0] * (1 - (1 - u) ** 3))));
      if (u < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [seen, reduce]);

  // Tabs rotate every 6 s until the visitor touches them.
  useEffect(() => {
    if (!seen || !auto || reduce) return;
    const iv = setInterval(() => setTab((t) => (t + 1) % 3), TAB_MS);
    return () => clearInterval(iv);
  }, [seen, auto, reduce]);

  // The ring fills each time its tab opens (starts empty, then animates to the value).
  useEffect(() => {
    if (tab !== 1) { const t = setTimeout(() => setRingOn(false), 0); return () => clearTimeout(t); }
    const t0 = setTimeout(() => setRingOn(false), 0);
    const t1 = setTimeout(() => setRingOn(true), 60);
    return () => { clearTimeout(t0); clearTimeout(t1); };
  }, [tab]);

  const dots = useMemo(() => {
    const out: { x: string; y: string }[] = [];
    for (let lo = -170; lo <= 178; lo += 4.2) for (let la = 80; la >= -56; la -= 4.2) {
      if (LAND.some((e) => ((lo - e[0]) / e[2]) ** 2 + ((la - e[1]) / e[3]) ** 2 < 1)) out.push({ x: (((lo + 180) / 360) * 100).toFixed(1), y: (((90 - la) / 180) * 50).toFixed(1) });
    }
    return out;
  }, []);

  const extend = () => {
    if (ext >= 3) { setToast({ text: "Three extensions is plenty. Authors are still reminded.", hot: false }); return; }
    const d = new Date(fullDate); d.setDate(d.getDate() + 7);
    setExt(ext + 1); setDays(days + 7); setFullDate(d);
    setToast({ text: "✓ Deadline moved. 412 authors emailed.", hot: true });
    stop();
  };

  const dateText = fullDate.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  const fullPaperNote = ext === 0 ? "15 Jan 2027 · authors reminded" : `${dateText} · authors notified`;

  return (
    <section ref={root} className="lp-dv" aria-label="Call dashboard">
      <div className={`lp-dv-grid${shown ? "" : " pre"}`}>
        <div>
          <h2 className={`lp-dv-h${seen ? " in" : ""}`}>
            {["Publish", "once."].map((w, i) => <span key={w}><span className="wr"><span style={{ ["--i" as string]: i }}>{w}</span></span>{" "}</span>)}
            <em>{["Watch", "it", "fill", "up."].map((w, i) => <span key={w}><span className="wr"><span style={{ ["--i" as string]: i + 2 }}>{w}</span></span>{i < 3 ? " " : ""}</span>)}</em>
          </h2>
          <div className={`lp-dv-tabs${auto ? "" : " still"}`} role="tablist">
            {TABS.map((t, i) => (
              <button key={t.title} type="button" role="tab" aria-selected={tab === i} className={`lp-dv-tab${tab === i ? " on" : ""}`}
                onClick={() => { stop(); setTab(i); }}>
                <span className="lp-dv-ico" aria-hidden="true">{t.icon}</span>
                <div><b>{t.title}</b></div>
                <u key={tab === i ? `on${tab}` : "off"} />
              </button>
            ))}
          </div>
        </div>

        <div className="lp-dv-card">
          <div className="lp-dv-head">
            <div><small>ICAIDS 2027 · SAMPLE DATA</small><h3>Call dashboard</h3></div>
            <span className="lp-dv-open"><i />Call open</span>
          </div>
          <div className="lp-dv-kpis">
            {KPIS.map((k, i) => (<div key={k[1]}><b>{kpi[i]}</b><span>{k[1]}</span></div>))}
          </div>

          <div className="lp-dv-stage">
            <div className={`lp-dv-pane${tab === 0 ? " on" : ""}`}>
              <div className="lp-dv-bars">
                {BARS.map((r) => (
                  <div key={r[0]} className="lp-dv-bar" style={{ ["--w" as string]: `${r[1]}%`, ["--c" as string]: r[2] }}>
                    <em>{r[0]}</em><s><i /></s><b>{r[3]}</b>
                  </div>
                ))}
              </div>
            </div>

            <div className={`lp-dv-pane${tab === 1 ? " on" : ""}`}>
              <div className="lp-dv-dl">
                <div className="lp-dv-ring">
                  <svg viewBox="0 0 120 120" aria-hidden="true">
                    <defs><linearGradient id="lp-dv-rg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#67E8F9" /><stop offset="1" stopColor="#a78bfa" /></linearGradient></defs>
                    <circle cx="60" cy="60" r="52" fill="none" stroke="#ffffff14" strokeWidth="9" />
                    <circle cx="60" cy="60" r="52" fill="none" stroke="url(#lp-dv-rg)" strokeWidth="9" strokeLinecap="round" strokeDasharray={C}
                      strokeDashoffset={ringOn ? C * (1 - Math.min(1, days / 60)) : C} transform="rotate(-90 60 60)" style={{ transition: "stroke-dashoffset 1.4s" }} />
                  </svg>
                  <div className="lp-dv-rc"><b>{days}</b><span>DAYS LEFT</span></div>
                </div>
                <ol className="lp-dv-tl">
                  <li className="done"><i>✓</i><div><b>Abstract</b><small>15 Dec · closed</small></div></li>
                  <li className="now"><i /><div><b>Full paper</b><small>{fullPaperNote}</small></div></li>
                  <li><i /><div><b>Notification</b><small>28 Feb 2027</small></div></li>
                  <li><i /><div><b>Camera-ready</b><small>31 Mar 2027</small></div></li>
                </ol>
              </div>
              <div className="lp-dv-x">
                <button type="button" onClick={extend}>＋ Extend deadline by 7 days</button>
                <span className={toast.hot ? "hot" : ""} aria-live="polite">{toast.text}</span>
              </div>
            </div>

            <div className={`lp-dv-pane${tab === 2 ? " on" : ""}`}>
              <div className="lp-dv-map">
                <svg viewBox="0 0 100 50" aria-hidden="true">
                  {dots.map((d, i) => <circle key={i} className="d" cx={d.x} cy={d.y} r=".55" />)}
                  {PINS.map((q, i) => {
                    const x = (((q[1] + 180) / 360) * 100).toFixed(1), y = (((90 - q[2]) / 180) * 50).toFixed(1);
                    return (<g key={q[0]}><circle className="pin" cx={x} cy={y} r=".9" /><circle className="pul" cx={x} cy={y} r=".9" style={{ animationDelay: `${i * 0.35}s` }} /></g>);
                  })}
                </svg>
              </div>
              <div className="lp-dv-top">
                {TOP.map((r) => (<div key={r[0]}><em>{r[0]}</em><s><i style={{ ["--w" as string]: `${r[1]}%` }} /></s><b>{r[2]}</b></div>))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
