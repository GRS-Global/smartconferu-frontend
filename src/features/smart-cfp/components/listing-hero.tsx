"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent, type PointerEvent as ReactPointerEvent } from "react";
import { daysLeft, type SmartCall } from "../sample-data";
import { Globe, CITY_COORDS, type GlobeNode } from "./globe";
import { useReducedMotion } from "./motion";
import { FollowText } from "./follow-text";
import { HeroCubes } from "./depth-3d";

/* The landing hero, built from the design file (light "Pearl" colours): soft colour clouds, a faint grid, drifting paper planes,
   the three-line headline whose last word is the city the globe is turned to, the search, three live numbers, and the globe. */

const CYCLE_MS = 4200;
/** The order the headline moves through the cities (New York first). */
const CITY_ORDER = ["New York", "Dubai", "London", "Tokyo", "Paris", "Singapore", "Berlin"];

function CountUp({ to }: { to: number }) {
  const reduce = useReducedMotion();
  const [n, setN] = useState(0);
  useEffect(() => {
    if (reduce) return undefined;
    let raf = 0; const t0 = performance.now();
    const step = (t: number) => { const k = Math.min(1, (t - t0) / 900); setN(Math.round(to * (1 - (1 - k) ** 3))); if (k < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [to, reduce]);
  return <>{reduce ? to : n}</>;
}

const PLANE = (
  <svg viewBox="0 0 64 40" fill="currentColor" aria-hidden="true"><path d="M2 20 62 2 40 38 30 24z" /><path d="M30 24 62 2 34 30z" opacity=".55" /></svg>
);

export function ListingHero({ calls, query, place, onQuery, onPlace, onSearch }: {
  calls: SmartCall[];
  query: string;
  place: string;
  onQuery: (v: string) => void;
  onPlace: (v: string) => void;
  onSearch: () => void;
  popular?: [string, number][];
  onTopic?: (t: string) => void;
}) {
  const reduce = useReducedMotion();
  const glow = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);

  const nodes = useMemo<GlobeNode[]>(() => {
    const out: GlobeNode[] = [];
    for (const city of CITY_ORDER) {
      const cs = calls.filter((c) => c.city === city);
      const c = cs.sort((a, b) => daysLeft(a.deadline) - daysLeft(b.deadline))[0];
      if (c && CITY_COORDS[city]) out.push({ key: city, acronym: c.acronym, city, country: c.country, daysLeft: daysLeft(c.deadline), lat: CITY_COORDS[city][0], lon: CITY_COORDS[city][1] });
    }
    return out;
  }, [calls]);

  const [idx, setIdx] = useState(0);
  useEffect(() => {
    if (reduce || nodes.length < 2) return undefined;
    const t = setInterval(() => setIdx((i) => (i + 1) % nodes.length), CYCLE_MS);
    return () => clearInterval(t);
  }, [reduce, nodes.length]);
  const cityName = nodes[idx]?.city ?? "the world";

  const countries = new Set(calls.map((c) => c.country).filter(Boolean)).size;
  const closing = calls.filter((c) => daysLeft(c.deadline) <= 30).length;

  // Cursor light that follows the mouse across the page.
  useEffect(() => {
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || !glow.current) return;
      glow.current.style.left = `${e.clientX}px`; glow.current.style.top = `${e.clientY}px`;
    };
    window.addEventListener("pointermove", move);
    return () => window.removeEventListener("pointermove", move);
  }, []);

  const tilt = (e: ReactPointerEvent<HTMLDivElement>) => {
    const el = stage.current;
    if (reduce || e.pointerType !== "mouse" || !el) return;
    const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
    el.style.transform = `perspective(1400px) rotateY(${x * 14}deg) rotateX(${-y * 10}deg)`;
  };
  const submit = (e: FormEvent) => { e.preventDefault(); onSearch(); };

  return (
    <section className="lh" id="hero2">
      <div className="lh-glow" ref={glow} aria-hidden="true" />
      <div className="lh-mesh" aria-hidden="true"><i /><i /><i /></div>
      <div className="lh-grain" aria-hidden="true" />
      <HeroCubes />
      <div className="lh-planes" aria-hidden="true">{[1, 2, 3].map((n) => <div key={n} className="lh-plane">{PLANE}</div>)}</div>
      <div className="lh-wrap lh-grid">
        <div>
          <h1 className="lh-kin">
            <span className="lh-ln"><span><FollowText text="Your paper." /></span></span>
            <span className="lh-ln"><span><FollowText text="On stage in" /></span></span>
            <span className="lh-ln"><span><b key={cityName} className={`lh-city${idx ? " flip" : ""}`}>{cityName}.</b></span></span>
          </h1>
          <p className="lh-sub">Find a call for papers and submit in one place.</p>
          <form className="lh-search" role="search" onSubmit={submit}>
            <input aria-label="Keyword" placeholder="Topic, conference or acronym" value={query} onChange={(e) => onQuery(e.target.value)} />
            <input aria-label="City, country or online" placeholder="City, country or online" value={place} onChange={(e) => onPlace(e.target.value)} />
            <button type="submit" className="lh-btn">Find calls →</button>
          </form>
          <div className="lh-stats">
            <div><b><CountUp to={calls.length} /></b><span>Open calls</span></div>
            <div><b><CountUp to={countries} /></b><span>Countries</span></div>
            <div><b><CountUp to={closing} /></b><span>Closing in 30 days</span></div>
          </div>
        </div>
        <div className="lh-stage" ref={stage} onPointerMove={tilt} onPointerLeave={() => { if (stage.current) stage.current.style.transform = ""; }}>
          <Globe nodes={nodes} focus={idx} onPick={(n) => { onQuery(n.acronym); onSearch(); }} />
        </div>
      </div>
    </section>
  );
}
