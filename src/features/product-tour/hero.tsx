"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import { CATEGORIES } from "./data";
import { useCount, useReveal } from "./use-reveal";
import { Words } from "./words";

const STAGES: { n: number; t: string }[] = [
  { n: 14, t: "Initial check" }, { n: 9, t: "Plagiarism check" }, { n: 31, t: "Review" }, { n: 12, t: "Rejected / Revision" }, { n: 22, t: "Registration" },
];
const ROWS: { id: string; t: string; chip: string; c: string }[][] = [
  [{ id: "#41", t: "Federated learning for rural clinics", chip: "Due", c: "amber" }, { id: "#40", t: "A survey of edge caching", chip: "Check Cleared", c: "ok" }, { id: "#38", t: "Graph methods for fraud signals", chip: "With author", c: "coral" }],
  [{ id: "#36", t: "Low-resource speech models", chip: "Ready to send", c: "teal" }, { id: "#35", t: "Energy-aware scheduling", chip: "Report added", c: "ok" }, { id: "#33", t: "Citation networks at scale", chip: "In iThenticate", c: "amber" }],
  [{ id: "#29", t: "Explainable triage for ERs", chip: "2 of 3 reviews in", c: "teal" }, { id: "#27", t: "Quantum error budgets", chip: "Needs reviewers", c: "amber" }, { id: "#25", t: "Bias audits in hiring models", chip: "Ready to decide", c: "ok" }],
  [{ id: "#22", t: "Sparse attention, revisited", chip: "Changes requested", c: "amber" }, { id: "#20", t: "Blockchain for land records", chip: "Rejected", c: "coral" }, { id: "#18", t: "Smart grids and demand", chip: "Changes requested", c: "amber" }],
  [{ id: "#12", t: "Crop disease detection", chip: "Registered", c: "ok" }, { id: "#11", t: "Open data in cities", chip: "Registration pending", c: "amber" }, { id: "#9", t: "Teaching with simulations", chip: "Registered", c: "ok" }],
];

const SPARKS: number[][] = [[6,18,5,0],[14,62,6.5,1.5],[22,34,4.5,3],[31,78,7,2],[44,12,5.5,4],[52,52,6,.5],[61,24,4.8,2.5],[69,70,6.8,1],[77,14,5.2,3.5],[84,46,7.2,2],[91,28,4.6,.8],[95,74,6.2,4.2]];

export function Hero({ moduleCount, roleCount, stepCount, onExplore }: { moduleCount: number; roleCount: number; stepCount: number; onExplore: () => void }) {
  const [on, setOn] = useState(0);
  const [ref, seen] = useReveal<HTMLDivElement>(0.2);
  const mockRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setOn((i) => (i + 1) % STAGES.length), 2600);
    return () => clearInterval(t);
  }, []);
  const tilt = (e: React.PointerEvent) => {
    const el = mockRef.current; if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--ry", `${(((e.clientX - r.left) / r.width) - 0.5) * 14}deg`);
    el.style.setProperty("--rx", `${-(((e.clientY - r.top) / r.height) - 0.5) * 10}deg`);
  };
  const untilt = () => { mockRef.current?.style.removeProperty("--ry"); mockRef.current?.style.removeProperty("--rx"); };
  const a = useCount(moduleCount, seen), b = useCount(roleCount, seen), c = useCount(stepCount, seen);
  const cats = [...CATEGORIES, ...CATEGORIES];
  return (
    <section className="hero" id="top">
      <i className="blob b1" /><i className="blob b2" /><i className="blob b3" />
      {SPARKS.map((p, i) => <i key={i} className="spark" aria-hidden="true" style={{ "--x": p[0] + "%", "--y": p[1] + "%", "--t": p[2] + "s", "--dl": -p[3] + "s" } as React.CSSProperties} />)}
      <div className="wrap" ref={ref}>
        <div>
          <span className="eyebrow fade-up">Interactive product walkthrough</span>
          <h1 style={{ marginTop: ".9rem" }}>
            <Words text="Every paper, every reviewer," /> <Words text="one calm workflow." gradient italic delay={4} />
          </h1>
          <p className="lead fade-up" style={{ "--d": "500ms" } as React.CSSProperties}>Smartconferu runs a conference from the call for papers to the final registration. Explore what each part does, who uses it, and how the parts connect. Everything here is taken from the real application.</p>
          <div className="cta fade-up" style={{ "--d": "700ms" } as React.CSSProperties}>
            <a className="btn pri" href="#workflow" onClick={(e) => { e.preventDefault(); document.getElementById("workflow")?.scrollIntoView({ behavior: "smooth" }); }}>Explore the platform <ArrowRight size={18} /></a>
            <a className="btn ghost" href="#modules" onClick={(e) => { e.preventDefault(); onExplore(); }}>Explore all modules</a>
          </div>
          <div className="stats fade-up" style={{ "--d": "900ms" } as React.CSSProperties}>
            <div className="stat"><b>{a}</b><span>Modules explained</span></div>
            <div className="stat"><b>{b}</b><span>User roles</span></div>
            <div className="stat"><b>{c}</b><span>Workflow steps</span></div>
          </div>
        </div>
        <div className="mockwrap fade-up" style={{ "--d": "400ms" } as React.CSSProperties} onPointerMove={tilt} onPointerLeave={untilt} aria-hidden="true">
          <div className="float-chip c1"><i />Check Cleared</div>
          <div className="float-chip c2"><i />3 reviews in</div>
          <div className="mock" ref={mockRef}>
            <div className="mock-bar"><i /><i /><i /><span style={{ marginLeft: ".5rem" }}>Chair · Submissions</span></div>
            <div className="mock-body">
              <div className="mock-title">Submissions</div>
              <div className="mock-sub">Sample data, shown to explain the screen</div>
              <div className="mstages">{STAGES.map((s, i) => <div key={s.t} className={`mst ${i === on ? "on" : ""}`}><b>{s.n}</b><span>{s.t}</span></div>)}</div>
              <div className="mrows" key={on}>{ROWS[on].map((r) => <div key={r.id} className="mrow"><em>{r.id}</em><span>{r.t}</span><span className={`chip ${r.c}`}>{r.chip}</span></div>)}</div>
            </div>
          </div>
        </div>
      </div>
      <div className="marquee" aria-hidden="true"><div className="marquee-track">{cats.map((c, i) => <span key={i}><i style={{ background: c.color }} />{c.label}</span>)}</div></div>
    </section>
  );
}
