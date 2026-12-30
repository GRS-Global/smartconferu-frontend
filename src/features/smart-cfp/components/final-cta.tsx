"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { useReducedMotion } from "./motion";
import { FollowText } from "./follow-text";
import { ParticleText, useParticleOk } from "./particle-text";

/* The last band of the landing, from the design file: "Your conference. Their next stage." in a soft card with the button that
   leads organizers to the post-a-call studio. The headline rises word by word, the card fades up, the button follows the mouse
   a little and has a moving shine. Also here: the thin progress line along the top of the window while the page is scrolled. */

export function FinalCta() {
  const reduce = useReducedMotion();
  const particles = useParticleOk();
  const card = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = card.current;
    if (!el) return undefined;
    const io = new IntersectionObserver((es) => {
      const r = es[0].intersectionRatio;
      if (r >= 0.2) setShown(true);
      if (r >= 0.35) { setSeen(true); io.disconnect(); }
    }, { threshold: [0.2, 0.35] });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const pull = (e: RPointerEvent<HTMLAnchorElement>) => {
    if (reduce) return;
    const b = e.currentTarget, r = b.getBoundingClientRect();
    b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.25}px,${(e.clientY - r.top - r.height / 2) * 0.35}px)`;
  };
  const words = (list: string[], from: number) => list.map((w, i) => <span key={w}><span className="wr"><span style={{ ["--i" as string]: from + i }}><FollowText text={w} /></span></span>{" "}</span>);
  return (
    <section className="fin">
      <div className="fin-wrap">
        <i className="fin-ring" aria-hidden="true" />
        <div ref={card} className={`fin-card${shown ? "" : " pre"}`}>
          <h2 className={`fin-h${seen ? " in" : ""}`}>
            {words(["Your", "conference."], 0)}
            <em className={particles ? "fin-em-pt" : undefined}>{particles ? <ParticleText text="Their next stage." /> : ["Their", "next", "stage."].map((w, i) => <span key={w}><span className="wr"><span style={{ ["--i" as string]: i + 2 }}>{w}</span></span>{i < 2 ? " " : ""}</span>)}</em>
          </h2>
          <p>Paste your website. AI drafts the rest.</p>
          <Link href="/smart-cfp/post" className="fin-btn" onPointerMove={pull} onPointerLeave={(e) => { e.currentTarget.style.transform = ""; }}>Post a call for papers →</Link>
        </div>
      </div>
    </section>
  );
}

export function ScrollLine() {
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const h = document.documentElement.scrollHeight - window.innerHeight;
      if (bar.current) bar.current.style.width = `${h > 0 ? Math.min(100, (window.scrollY / h) * 100) : 0}%`;
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", on, { passive: true });
    return () => { window.removeEventListener("scroll", on); if (raf) cancelAnimationFrame(raf); };
  }, []);
  return <div ref={bar} className="fin-line" aria-hidden="true" />;
}
