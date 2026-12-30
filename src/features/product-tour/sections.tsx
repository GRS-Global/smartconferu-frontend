"use client";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { ARCHITECTURE, MODULE_BY_ID, ROLE_LABEL } from "./data";
import { JOURNEYS, LIFECYCLE } from "./data/core";
import { TourIcon } from "./icons";
import type { IconName, RoleId } from "./data/types";
import { G } from "./glossary";
import { StepMock } from "./step-mocks";
import { useReveal } from "./use-reveal";
import { Words } from "./words";

function Reveal({ children, i = 0, className = "" }: { children: React.ReactNode; i?: number; className?: string }) {
  const [ref, seen] = useReveal<HTMLDivElement>();
  return <div ref={ref} className={`rv ${seen ? "in" : ""} ${className}`} style={{ "--i": i } as React.CSSProperties}>{children}</div>;
}

export function SectionHead({ eyebrow, title, lead }: { eyebrow: string; title: string; lead: string }) {
  return <Reveal className="sec-head"><span className="eyebrow">{eyebrow}</span><h2 className="h2"><Words text={title} /></h2><p className="lead">{lead}</p></Reveal>;
}

function Flow() {
  const [ref, seen] = useReveal<HTMLDivElement>(0.4);
  const items = ["Call for papers", "Submit", "Screening", "Peer review", "Decision", "Registration"];
  return <div ref={ref} className={`flowline ${seen ? "in" : ""}`} aria-label="Main path of a paper">{items.map((n, i) => <span key={n} style={{ display: "contents" }}><span className="node" style={{ "--k": i * 2 } as React.CSSProperties}>{n}</span>{i < items.length - 1 && <span className="arrow" style={{ "--k": i * 2 } as React.CSSProperties}>→</span>}</span>)}</div>;
}

export function Overview() {
  const cards: { icon: IconName; t: string; p: string }[] = [
    { icon: "building", t: "What it is", p: "A conference management platform. Chairs set up a conference and publish a call for papers; authors submit; reviewers review; chairs decide; accepted authors register." },
    { icon: "clipboard", t: "The problem it solves", p: "Papers, reviewers, deadlines and emails usually live in spreadsheets and inboxes. Here every step has its own screen, status and automatic reminder." },
    { icon: "sparkles", t: "Where AI helps", p: "Smart Fill reads a PDF and completes the form. Smart Assist rewords a review or an email. The people still make every decision." },
  ];
  return (
    <section id="overview" className="sec"><div className="wrap">
      <SectionHead eyebrow="Platform overview" title="One place from call for papers to registration" lead="Several kinds of people use the platform, each with their own screens. Their work meets in the paper." />
      <div className="grid3">{cards.map((c, i) => <Reveal key={c.t} i={i}><div className="card hv glow" style={{ height: "100%" }}><div className="ico"><TourIcon name={c.icon} /></div><h3>{c.t}</h3><p>{c.p}</p></div></Reveal>)}</div>
      <Flow />
    </div></section>
  );
}

export function Journeys({ role, onRole, onOpen }: { role: RoleId; onRole: (r: RoleId) => void; onOpen: (id: string) => void }) {
  const j = JOURNEYS.find((x) => x.role === role) ?? JOURNEYS[0];
  return (
    <section id="journeys" className="sec tint"><div className="wrap">
      <SectionHead eyebrow="Role-based journeys" title="Pick a role, follow their day" lead="Roles are checked against the code. Author is not a stored role: it comes from the papers a person is attached to." />
      <div className="tabs" role="tablist" aria-label="Roles">{JOURNEYS.map((x) => <button key={x.role} role="tab" aria-selected={role === x.role} className={`tab ${role === x.role ? "on" : ""}`} onClick={() => onRole(x.role)}>{x.title}</button>)}</div>
      <div className="jr" key={role} style={{ animation: "pt-in .5s both" }}>
        <div className="jr-side">
          <span className="eyebrow">{ROLE_LABEL[j.role]}</span>
          <h3>{j.title}</h3>
          <p><G>{j.who}</G></p>
          <p style={{ marginTop: ".9rem" }}><b style={{ color: "#fff" }}>After sign-in: </b><G>{j.landing}</G></p>
          <ul>{j.responsibilities.map((r, k) => <li key={r} style={{ "--i": k } as React.CSSProperties}><span><G>{r}</G></span></li>)}</ul>
        </div>
        <div className="rail">{j.steps.map((s, i) => (
          <div key={s.title} className="rs" data-n={i + 1} style={{ "--i": i } as React.CSSProperties}><b>{s.title}</b><span><G>{s.text}</G></span>{s.module && MODULE_BY_ID[s.module] && <div><button onClick={() => onOpen(s.module!)}>Open “{MODULE_BY_ID[s.module].name}” →</button></div>}</div>
        ))}</div>
      </div>
    </div></section>
  );
}

export function Workflow({ step: i, onStep: setI, onOpen }: { step: number; onStep: (n: number) => void; onOpen: (id: string) => void }) {
  const [play, setPlay] = useState(false);
  const [back, setBack] = useState(false);
  const go = (n: number) => { setBack(n < i); setI(n); };
  const s = LIFECYCLE[i];
  useEffect(() => {
    if (!play) return;
    const t = setTimeout(() => { if (i >= LIFECYCLE.length - 1) setPlay(false); else { setBack(false); setI(i + 1); } }, 3400);
    return () => clearTimeout(t);
  }, [play, i, setI]);
  return (
    <section id="workflow" className="sec"><div className="wrap">
      <SectionHead eyebrow="End-to-end workflow" title="The real path of a paper" lead="Nine steps, taken from what the code actually does. Click a step, or press play." />
      <Reveal>
        <div className="wf">
          <div className="wf-track" role="tablist" aria-label="Paper workflow" onKeyDown={(e) => { if (e.key === "ArrowRight" && i < LIFECYCLE.length - 1) { e.preventDefault(); go(i + 1); setPlay(false); } if (e.key === "ArrowLeft" && i > 0) { e.preventDefault(); go(i - 1); setPlay(false); } }}>
            {LIFECYCLE.map((n, k) => (
              <button key={n.id} role="tab" aria-selected={k === i} className={`wf-node ${k < i ? "done" : ""} ${k === i ? "on" : ""}`} onClick={() => { go(k); setPlay(false); }}>
                <span className="wf-dot"><TourIcon name={n.icon} size={20} /></span>
                <b>{n.title}</b><small>{n.actor}</small>
              </button>
            ))}
          </div>
          <div className={`wf-detail ${back ? "back" : ""}`} key={s.id}>
            <div className="wf-left">
              <span className="eyebrow">Step {i + 1} of {LIFECYCLE.length} · {s.actor}</span>
              <h3>{s.title}</h3>
              <p><G>{s.text}</G></p>
              <h4 style={{ marginTop: "1.1rem" }}>What happens here</h4>
              <ul>{s.happens.map((h, k) => <li key={h} style={{ "--i": k } as React.CSSProperties}><span><G>{h}</G></span></li>)}</ul>
              <p style={{ marginTop: "1rem", fontSize: ".875rem" }}><b style={{ color: "#fff" }}>Status words: </b>{s.tag}</p>
              <p style={{ marginTop: ".7rem", fontSize: ".9rem" }}><b style={{ color: "#fff" }}>After it: </b><G>{s.after}</G></p>
              {MODULE_BY_ID[s.module] && <button className="btn ghost" style={{ marginTop: "1.1rem", height: "2.5rem" }} onClick={() => onOpen(s.module)}>Open the module <ArrowRight size={16} /></button>}
            </div>
            <div className="wf-right"><StepMock id={s.id} /></div>
          </div>
          <div className="wf-prog" aria-hidden="true"><i style={{ width: `${((i + 1) / LIFECYCLE.length) * 100}%` }} /></div>
          <div className="wf-ctl">
            <button className="btn ghost" disabled={i === 0} onClick={() => { go(i - 1); setPlay(false); }}><ArrowLeft size={16} /> Back</button>
            <button className="btn pri" style={{ height: "2.5rem" }} onClick={() => { if (i >= LIFECYCLE.length - 1) go(0); setPlay((p) => !p); }}>{play ? "Pause" : "Play the story"}</button>
            <button className="btn ghost" disabled={i === LIFECYCLE.length - 1} onClick={() => { go(i + 1); setPlay(false); }}>Next <ArrowRight size={16} /></button>
            <span className="count">{i + 1} / {LIFECYCLE.length}</span>
          </div>
        </div>
      </Reveal>
    </div></section>
  );
}

/** Modules sit in a cluster per category; picking one draws its links. */
export function Architecture() {
  return (
    <section id="architecture" className="sec"><div className="wrap">
      <SectionHead eyebrow="Architecture" title="What runs underneath" lead="In plain words, how sign-in, email, background work, files and live updates fit together." />
      <div className="arch">{ARCHITECTURE.map((a, i) => <Reveal key={a.title} i={i % 2}><div className="card" style={{ height: "100%" }}><h3>{a.title}</h3><p>{a.text}</p></div></Reveal>)}</div>
    </div></section>
  );
}
