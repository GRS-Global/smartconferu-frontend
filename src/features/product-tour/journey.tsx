"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Pause, Play } from "lucide-react";
import { LIFECYCLE } from "./data/core";
import { MODULE_BY_ID } from "./data";
import type { IconName } from "./data/types";
import { G } from "./glossary";
import { TourIcon } from "./icons";
import { SectionHead } from "./sections";
import { useReveal } from "./use-reveal";

/** Who does each step: 0 Author, 1 Chair, 2 Reviewer (the bottom row, 3, is Smartconferu itself). */
const LANE_OF = [0, 1, 1, 1, 2, 2, 1, 0, 1];
/** What Smartconferu does by itself at the step, as an icon (words are in the step's "after" line). */
const SYSTEM: IconName[] = ["mail", "mail", "mail", "bell", "refresh", "bell", "mail", "refresh", "tag"];
/** Who is involved at each step: first = does it, the others are told or affected (from each step's "after" text). */
const INVOLVED: number[][] = [[0, 1], [1, 0], [1, 0], [1, 2], [2, 1], [2, 1], [1, 0, 2], [0, 1, 2], [1, 0]];
type Loop = { from: [number, number]; to: [number, number]; label: string; at: [number, number] };
/** Return trips drawn while a step is chosen. Coordinates are [column, lane]. */
const LOOPS: Record<string, Loop[]> = {
  initial: [{ from: [1, 1], to: [1, 1], label: "Needs a fix? The author sends a new version (V2), then it is checked again", at: [1, 0] }],
  plag: [{ from: [2, 1], to: [1, 1], label: "Revision? The author sends V2 and it is screened again from the Initial Check", at: [1.5, 0] }],
  decide: [{ from: [6, 1], to: [7, 0], label: "Revision? The author uploads a new version", at: [6.5, 0] }],
  revise: [
    { from: [7, 0], to: [1, 1], label: "The new version is screened again", at: [4, 0] },
    { from: [7, 0], to: [5, 2], label: "Then the reviewers get a fresh form: Round 2", at: [6.3, 2] },
  ],
};
const LANES: { name: string; sub: string; color: string; icon: IconName }[] = [
  { name: "Author", sub: "writes and submits", color: "#12B79B", icon: "user" },
  { name: "Chair", sub: "checks, assigns, decides", color: "var(--c-8B5CF6)", icon: "users" },
  { name: "Reviewer", sub: "reads and scores", color: "#FF8A4C", icon: "star" },
  { name: "Smartconferu", sub: "does this by itself", color: "#E0A81C", icon: "sparkles" },
];
const N = LIFECYCLE.length;
const X = (k: number) => (k + 0.5) * (900 / N);
const Y = (lane: number) => (lane + 0.5) * 90;
const loopPath = (l: Loop) => {
  const [ca, la] = l.from, [cb, lb] = l.to, xa = X(ca), ya = Y(la), xb = X(cb), yb = Y(lb);
  if (ca === cb && la === lb) return `M${xa},${ya} C${xa - 90},${Y(0) - 22} ${xa + 90},${Y(0) - 22} ${xa},${ya}`;
  if (la === lb) return `M${xa},${ya} C${xa},${Y(0) - 22} ${xb},${Y(0) - 22} ${xb},${yb}`;
  const m = (xa + xb) / 2;
  return `M${xa},${ya} C${m},${ya} ${m},${yb} ${xb},${yb}`;
};
const fpct = (k: number) => `${((k + 0.5) / N) * 100}%`;
const pct = (k: number) => `${((k + 0.5) / N) * 100}%`;
const lpct = (lane: number) => `${((lane + 0.5) / 4) * 100}%`;
const smooth = () => (window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");

/** "How the parts connect" as a story: a paper travels between the people, and Smartconferu does its part by itself. */
export function Relations({ onOpen }: { onOpen: (id: string) => void }) {
  const [i, setI] = useState(0);
  const [play, setPlay] = useState(false);
  const [focus, setFocus] = useState<number | null>(null);
  const [ref, seen] = useReveal<HTMLDivElement>(0.35);
  const scroller = useRef<HTMLDivElement>(null);
  const s = LIFECYCLE[i];
  const lane = LANE_OF[i];
  const idxs = LIFECYCLE.map((_, k) => k).filter((k) => focus === null || INVOLVED[k].includes(focus));
  const nextOf = (k: number) => idxs.find((x) => x > k);
  const prevOf = (k: number) => [...idxs].reverse().find((x) => x < k);
  const loops = LOOPS[s.id] ?? [];

  useEffect(() => {
    if (!seen || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = requestAnimationFrame(() => setPlay(true));
    return () => cancelAnimationFrame(id);
  }, [seen]);
  useEffect(() => {
    if (!play) return;
    const t = setTimeout(() => setI((n) => nextOf(n) ?? idxs[0] ?? 0), 5200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [play, i, focus]);
  useEffect(() => {
    const el = scroller.current;
    if (!el || el.scrollWidth <= el.clientWidth) return;
    const x = ((i + 0.5) / N) * (el.scrollWidth - 0) - el.clientWidth / 2;
    el.scrollTo({ left: Math.max(0, x), behavior: smooth() });
  }, [i]);

  const go = (n: number) => { setPlay(false); setI(Math.min(N - 1, Math.max(0, n))); };
  const pickFocus = (f: number | null) => { setFocus(f); if (f !== null && !INVOLVED[i].includes(f)) { const first = LIFECYCLE.findIndex((_, k) => INVOLVED[k].includes(f)); setI(first); } };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight") { e.preventDefault(); const n = nextOf(i); if (n !== undefined) go(n); }
    if (e.key === "ArrowLeft") { e.preventDefault(); const n = prevOf(i); if (n !== undefined) go(n); }
  };
  const seg = (k: number) => {
    const x1 = X(k), y1 = Y(LANE_OF[k]), x2 = X(k + 1), y2 = Y(LANE_OF[k + 1]), m = (x1 + x2) / 2;
    return y1 === y2 ? `M${x1},${y1} L${x2},${y2}` : `M${x1},${y1} C${m},${y1} ${m},${y2} ${x2},${y2}`;
  };
  const mod = MODULE_BY_ID[s.module];

  return (
    <section id="relations" className="sec tint"><div className="wrap">
      <SectionHead eyebrow="How the parts connect" title="Watch a paper pass from person to person" lead="Each coloured row is a person. The paper travels along the line, and the bottom row shows what Smartconferu does by itself. Press play, or click any step." />
      <div className="jt-focus" role="group" aria-label="Follow one role"><span className="flabel" style={{ width: "auto" }}>Follow</span>
        <button className={`tab sm ${focus === null ? "on" : ""}`} aria-pressed={focus === null} onClick={() => pickFocus(null)}>Everyone</button>
        {LANES.slice(0, 3).map((l, k) => <button key={l.name} className={`tab sm ${focus === k ? "on" : ""}`} aria-pressed={focus === k} onClick={() => pickFocus(k)}><i className="jt-dot" style={{ background: l.color }} />{l.name}</button>)}
        {focus !== null && <span className="jt-focus-note">Steps where the {LANES[focus].name.toLowerCase()} does something or is told. Others are faded.</span>}
      </div>
      <div ref={ref} className="jt-wrap">
        <div className="jt-scroll" ref={scroller} onKeyDown={onKey}>
          <div className="jt">
            {LANES.map((l, k) => (
              <div key={l.name} className={`jt-lane ${k === lane ? "now" : ""} ${k === 3 ? "sys" : ""}`} style={{ "--c": l.color } as React.CSSProperties}>
                <div className="jt-lh"><span className="jt-av"><TourIcon name={l.icon} size={18} /></span><span><b>{l.name}</b><small>{l.sub}</small></span></div>
              </div>
            ))}
            <div className="jt-plot">
              <svg viewBox="0 0 900 360" preserveAspectRatio="none" aria-hidden="true">
                {LIFECYCLE.slice(0, -1).map((x, k) => <path key={x.id} d={seg(k)} className={k < i ? "jt-seg done" : "jt-seg"} />)}
                {loops.map((l, k) => <path key={`${s.id}-${k}`} d={loopPath(l)} className="jt-back" />)}
                <path d={`M${X(i)},${Y(lane) + 24} L${X(i)},${Y(3) - 22}`} className="jt-sysline" />
              </svg>
              {LIFECYCLE.map((x, k) => (
                <span key={`sys-${x.id}`} className={`jt-sys ${k === i ? "on" : ""} ${focus !== null && !INVOLVED[k].includes(focus) ? "dim" : ""}`} style={{ left: pct(k), top: lpct(3) }}><TourIcon name={SYSTEM[k]} size={15} /></span>
              ))}
              {loops.map((l, k) => <span key={`t-${s.id}-${k}`} className="jt-backtag" style={{ left: fpct(l.at[0]), top: lpct(l.at[1]) }}>{l.label}</span>)}
              {LIFECYCLE.map((x, k) => (
                <button key={x.id} className={`jt-node ${k === i ? "on" : ""} ${k < i ? "done" : ""} ${focus === null || INVOLVED[k][0] === focus ? "" : INVOLVED[k].includes(focus) ? "touch" : "dim"}`} style={{ left: pct(k), top: lpct(LANE_OF[k]), "--c": LANES[LANE_OF[k]].color } as React.CSSProperties} onClick={() => go(k)} aria-label={`Step ${k + 1}: ${x.title}`} aria-current={k === i ? "step" : undefined}>
                  <span className="jt-num">{k + 1}</span>
                  <span className="jt-lbl">{x.title}</span>
                </button>
              ))}
              <span className="jt-token" style={{ left: pct(i), top: lpct(lane) }} aria-hidden="true"><TourIcon name="file" size={18} /></span>
            </div>
          </div>
        </div>
        <div className="jt-cap" key={s.id}>
          <div className="jt-cap-main">
            <span className="jt-who" style={{ "--c": LANES[lane].color } as React.CSSProperties}>Step {i + 1} of {N} · {s.actor}</span>
            <h3>{s.title}</h3>
            <p className="jt-text"><G>{s.text}</G></p>
            {focus !== null && <p className="jt-role" style={{ "--c": LANES[focus].color } as React.CSSProperties}><i />{INVOLVED[i][0] === focus ? `The ${LANES[focus].name.toLowerCase()} does this step.` : `The ${LANES[focus].name.toLowerCase()} is told or affected here (see the line below).`}</p>}
            <div className="jt-then"><span className="jt-then-i"><TourIcon name={SYSTEM[i]} size={16} /></span><p><b>Then Smartconferu: </b><G>{s.after}</G></p></div>
          </div>
          <div className="jt-ctl">
            <div className="jt-btns">
              <button className="jt-b" onClick={() => { const n = prevOf(i); if (n !== undefined) go(n); }} disabled={prevOf(i) === undefined} aria-label="Previous step"><ArrowLeft size={18} /></button>
              <button className="jt-b play" onClick={() => setPlay((p) => !p)} aria-pressed={play}>{play ? <><Pause size={18} /> Pause</> : <><Play size={18} /> {nextOf(i) === undefined ? "Replay" : "Play"}</>}</button>
              <button className="jt-b" onClick={() => { const n = nextOf(i); if (n !== undefined) go(n); }} disabled={nextOf(i) === undefined} aria-label="Next step"><ArrowRight size={18} /></button>
            </div>
            {mod && <button className="jt-open" onClick={() => onOpen(mod.id)}>See how “{mod.name}” works <ArrowRight size={15} /></button>}
          </div>
          <div className="jt-prog" aria-hidden="true"><i key={`${i}-${play}`} className={play ? "run" : ""} style={{ width: play ? undefined : `${((i + 1) / N) * 100}%` }} /></div>
        </div>
      </div>
    </div></section>
  );
}
