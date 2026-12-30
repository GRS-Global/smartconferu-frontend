"use client";
import { Fragment, useEffect, useState } from "react";

/** Plain-words meanings of the hard terms. Each one is what the application really does (see docs/product-tour inventories). */
const TERMS: Record<string, string> = {
  "iThenticate": "A paid plagiarism-checking service. The chair runs the paper through it and adds the report here. Smartconferu does not run it for you.",
  "Initial Check": "The chair's first look at a submitted paper: is the PDF editable, in English, in the right layout and the right length? A paper that fails goes back to the author to fix.",
  "Plagiarism Check": "The second screening step. The chair adds a similarity report and an AI-writing report and compares them with the conference limit (20% by default).",
  "Smart Fill": "Reads the uploaded PDF and fills in the submission form (title, abstract, keywords, authors). The author checks it before submitting.",
  "Smart Assist": "The built-in AI helper. In a review it rewords the reviewer's text in English. The reviewer decides what to keep.",
  "conflict of interest": "A reason a reviewer should not judge a paper, for example working at the same institution as an author. A reviewer confirms there is none when accepting.",
  "Auto-assign": "Suggests reviewers for papers: lightest workload first, and never someone with a conflict. The chair sees the plan before it is applied.",
  "camera-ready": "The final, corrected version of an accepted paper, ready to be printed in the proceedings.",
  "Track chair": "A chair for one track (topic area) of a conference. Has chair powers for that track.",
  "two-step verification": "A second proof at sign-in: a code from an authenticator app (or sent by email). Super Admin access needs it.",
  "ORCID": "A free, permanent ID for researchers. Members can sign in with it and add it to their profile.",
  "Peer Review": "Experts in the field read a paper and score it. The chair decides from their reviews.",
  "CFP": "Call for Papers: the public page that invites authors to submit to a conference.",
};
const KEYS = Object.keys(TERMS).sort((a, b) => b.length - a.length);
const LOWER = Object.fromEntries(KEYS.map((k) => [k.toLowerCase(), TERMS[k]]));
const RE = new RegExp(`(\\b(?:${KEYS.map((k) => k.replace(/[.*+?^${}()|[\]\\-]/g, "\\$&")).join("|")})\\b)`, "gi");

/** Wraps known hard words in `children` with a hover / focus / tap explanation. `focus=false` inside buttons (hover only). */
export function G({ children, focus = true }: { children: React.ReactNode; focus?: boolean }) {
  if (typeof children !== "string") return <>{children}</>;
  const parts = children.split(RE);
  if (parts.length === 1) return <>{children}</>;
  return (
    <>{parts.map((p, i) => {
      const tip = i % 2 ? LOWER[p.toLowerCase()] : undefined;
      return tip ? <span key={i} className="gl" data-tip={tip} tabIndex={focus ? 0 : undefined}>{p}</span> : <Fragment key={i}>{p}</Fragment>;
    })}</>
  );
}

/** One shared tooltip for every `.gl` word (fixed position, so it is never clipped by a panel). */
export function GlossaryLayer() {
  const [tip, setTip] = useState<{ text: string; x: number; y: number; up: boolean } | null>(null);
  useEffect(() => {
    let pinned: HTMLElement | null = null;
    const show = (el: HTMLElement) => {
      const r = el.getBoundingClientRect();
      const up = r.bottom + 150 > window.innerHeight;
      setTip({ text: el.dataset.tip ?? "", x: Math.min(Math.max(r.left + r.width / 2, 160), window.innerWidth - 160), y: up ? r.top - 8 : r.bottom + 8, up });
    };
    const gl = (t: EventTarget | null) => (t instanceof Element ? t.closest<HTMLElement>(".gl") : null);
    const over = (e: Event) => { const el = gl(e.target); if (el) show(el); };
    const out = (e: Event) => { if (gl(e.target) && !pinned) setTip(null); };
    const click = (e: MouseEvent) => {
      const el = gl(e.target);
      if (el) { pinned = pinned === el ? null : el; if (pinned) show(el); else setTip(null); } else if (pinned) { pinned = null; setTip(null); }
    };
    const hide = () => { pinned = null; setTip(null); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") hide(); };
    document.addEventListener("pointerover", over); document.addEventListener("pointerout", out);
    document.addEventListener("focusin", over); document.addEventListener("focusout", out);
    document.addEventListener("click", click); document.addEventListener("keydown", key);
    window.addEventListener("scroll", hide, { passive: true });
    return () => {
      document.removeEventListener("pointerover", over); document.removeEventListener("pointerout", out);
      document.removeEventListener("focusin", over); document.removeEventListener("focusout", out);
      document.removeEventListener("click", click); document.removeEventListener("keydown", key);
      window.removeEventListener("scroll", hide);
    };
  }, []);
  if (!tip) return null;
  return <div className={`gl-tip ${tip.up ? "up" : ""}`} role="tooltip" style={{ left: tip.x, top: tip.y }}>{tip.text}</div>;
}
