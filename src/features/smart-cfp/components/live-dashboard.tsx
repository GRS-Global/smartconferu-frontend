"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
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

/* Page-turn mode ("the call dashboard as a book"): the section is pinned while the visitor scrolls, and the three tabs become three
   pages that turn as they scroll (scroll position -> --s, 0 to 2, read by the CSS). It is plain page scrolling underneath (position:
   sticky, no scroll hijacking), so wheel, keys, touch and the browser's back button behave as usual. It only runs on wide screens
   with a mouse or trackpad, never with reduced motion, and not on low-powered devices; elsewhere the tabs rotate by themselves as before. */
const BOOK_QUERIES = ["(min-width: 960px)", "(hover: hover) and (pointer: fine)", "(prefers-reduced-motion: reduce)"];
function lowPower(): boolean {
  const n = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  return (n.hardwareConcurrency ?? 8) <= 2 || (n.deviceMemory ?? 8) <= 2 || n.connection?.saveData === true;
}
function subscribeBook(cb: () => void) {
  const list = BOOK_QUERIES.map((q) => window.matchMedia(q));
  list.forEach((m) => m.addEventListener("change", cb));
  return () => list.forEach((m) => m.removeEventListener("change", cb));
}
function bookSnapshot(): boolean {
  const [wide, mouse, reduce] = BOOK_QUERIES.map((q) => window.matchMedia(q).matches);
  return wide && mouse && !reduce && !lowPower();
}
const PAGES = 3;
const FLIP_KEY = "sc-book-off";

export function LiveDashboard() {
  const reduce = useReducedMotion();
  const root = useRef<HTMLElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const pin = useRef<HTMLDivElement>(null);
  const bookable = useSyncExternalStore(subscribeBook, bookSnapshot, () => false);
  const [flat, setFlat] = useState(false);
  const book = bookable && !flat;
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

  // The visitor's choice to turn page-flip off is remembered.
  useEffect(() => {
    const id = requestAnimationFrame(() => { try { if (localStorage.getItem(FLIP_KEY) === "1") setFlat(true); } catch { /* storage blocked: keep the default */ } });
    return () => cancelAnimationFrame(id);
  }, []);
  const toggleFlip = () => { setFlat((f) => { const next = !f; try { localStorage.setItem(FLIP_KEY, next ? "1" : "0"); } catch { /* ignore */ } return next; }); };

  // Book mode: scroll position -> how far each page has turned (--s on the section, 0..2); the tab follows the nearest page.
  useEffect(() => {
    const el = root.current, p = pin.current;
    if (!el || !p || !book) return undefined;
    let raf = 0;
    const update = () => {
      raf = 0;
      const top = parseFloat(getComputedStyle(p).top) || 0;
      const dist = Math.max(1, el.offsetHeight - p.offsetHeight);
      const s = Math.min(PAGES - 1, Math.max(0, ((top - el.getBoundingClientRect().top) / dist) * (PAGES - 1)));
      el.style.setProperty("--s", s.toFixed(3));
      setTab(Math.round(s));
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(update); };
    on();
    window.addEventListener("scroll", on, { passive: true }); window.addEventListener("resize", on);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("scroll", on); window.removeEventListener("resize", on); el.style.removeProperty("--s"); };
  }, [book]);

  // Go to page i: in book mode that scrolls to where the page has just finished turning; otherwise it just opens the tab.
  const goPage = useCallback((i: number) => {
    const el = root.current, p = pin.current;
    if (!book || !el || !p) { setAuto(false); setTab(i); return; }
    const top = parseFloat(getComputedStyle(p).top) || 0;
    const dist = Math.max(1, el.offsetHeight - p.offsetHeight);
    window.scrollTo({ top: window.scrollY + el.getBoundingClientRect().top - top + (i / (PAGES - 1)) * dist + (i === 0 ? 0 : 1), behavior: "smooth" });
  }, [book]);
  const onTabKey = (e: React.KeyboardEvent) => {
    const back = e.key === "ArrowLeft" || e.key === "ArrowUp", fwd = e.key === "ArrowRight" || e.key === "ArrowDown";
    if (!back && !fwd) return;
    e.preventDefault();
    const next = Math.min(PAGES - 1, Math.max(0, tab + (fwd ? 1 : -1)));
    goPage(next);
    (e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>("[role=tab]")[next]?.focus();
  };

  // Start everything the first time the section is 35 % on screen.
  useEffect(() => {
    const el = grid.current;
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
    if (!seen || !auto || reduce || book) return;
    const iv = setInterval(() => setTab((t) => (t + 1) % 3), TAB_MS);
    return () => clearInterval(iv);
  }, [seen, auto, reduce, book]);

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
    <section ref={root} className={`lp-dv${book ? " book-on" : ""}`} aria-label="Call dashboard">
     <div ref={pin} className="lp-dv-pin">
      <div ref={grid} className={`lp-dv-grid${shown ? "" : " pre"}`}>
        <div>
          <h2 className={`lp-dv-h${seen ? " in" : ""}`}>
            {["Publish", "once."].map((w, i) => <span key={w}><span className="wr"><span style={{ ["--i" as string]: i }}>{w}</span></span>{" "}</span>)}
            <em>{["Watch", "it", "fill", "up."].map((w, i) => <span key={w}><span className="wr"><span style={{ ["--i" as string]: i + 2 }}>{w}</span></span>{i < 3 ? " " : ""}</span>)}</em>
          </h2>
          <div className={`lp-dv-tabs${auto && !book ? "" : " still"}`} role="tablist" onKeyDown={onTabKey}>
            {TABS.map((t, i) => (
              <button key={t.title} type="button" role="tab" aria-selected={tab === i} className={`lp-dv-tab${tab === i ? " on" : ""}`}
                onClick={() => { stop(); goPage(i); }}>
                <span className="lp-dv-ico" aria-hidden="true">{t.icon}</span>
                <div><b>{t.title}</b></div>
                <u key={tab === i ? `on${tab}` : "off"} />
              </button>
            ))}
          </div>
          {bookable && (
            <div className="lp-dv-pager">
              {book && (<>
                <button type="button" onClick={() => goPage(tab - 1)} disabled={tab === 0} aria-label="Previous page">← Back</button>
                <span aria-live="polite">Page {tab + 1} of {PAGES}</span>
                <button type="button" onClick={() => goPage(tab + 1)} disabled={tab === PAGES - 1} aria-label="Next page">Next →</button>
              </>)}
              <button type="button" className="lp-dv-flat" onClick={toggleFlip}>{book ? "Turn off page flip" : "Turn on page flip"}</button>
            </div>
          )}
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
            <div className={`lp-dv-pane${tab === 0 ? " on" : ""}`} style={{ ["--i" as string]: 0 }}>
              <div className="lp-dv-front">
              <div className="lp-dv-bars">
                {BARS.map((r) => (
                  <div key={r[0]} className="lp-dv-bar" style={{ ["--w" as string]: `${r[1]}%`, ["--c" as string]: r[2] }}>
                    <em>{r[0]}</em><s><i /></s><b>{r[3]}</b>
                  </div>
                ))}
              </div>
              </div>
              <i className="lp-dv-back" aria-hidden="true" />
            </div>

            <div className={`lp-dv-pane${tab === 1 ? " on" : ""}`} style={{ ["--i" as string]: 1 }}>
              <div className="lp-dv-front">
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
              <i className="lp-dv-back" aria-hidden="true" />
            </div>

            <div className={`lp-dv-pane${tab === 2 ? " on" : ""}`} style={{ ["--i" as string]: 2 }}>
              <div className="lp-dv-front">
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
              <i className="lp-dv-back" aria-hidden="true" />
            </div>
          </div>
        </div>
      </div>
     </div>
    </section>
  );
}
