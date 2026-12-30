"use client";

import { useEffect, useRef } from "react";
import "./follow-text.css";

/* Headline letters that lean toward the mouse. Each letter of the text is its own box; while the pointer is within ~11rem of a
   headline, nearby letters shift up to 6px toward it, tilt up to 8 degrees and ease back when it leaves. One shared pointer listener
   and one animation loop serve every headline. Screen readers read the text once (the wrapper is one labelled image; the letters stay real, selectable text). Mouse only: touch,
   reduced motion and hidden tabs show the headline exactly as plain text (the letters just sit still). Only for plain-coloured
   headlines: a letter that moves cannot be part of gradient-clipped text, so do not wrap gradient words. */

const RADIUS = 176, SHIFT = 6, TILT = 8, EASE = 0.16;
type Letter = { el: HTMLElement; x: number; y: number; cx: number; cy: number; tx: number; ty: number; r: number };
type Head = { root: HTMLElement; letters: Letter[]; dirty: boolean };

const heads = new Set<Head>();
let px = -1e5, py = -1e5, raf = 0, attached = false;

function measure(h: Head) {
  for (const l of h.letters) { l.el.style.transform = ""; l.x = l.y = l.r = 0; }
  for (const l of h.letters) { const b = l.el.getBoundingClientRect(); l.cx = b.left + b.width / 2 + window.scrollX; l.cy = b.top + b.height / 2 + window.scrollY; }
  h.dirty = false;
}

function frame() {
  raf = 0;
  let moving = false;
  for (const h of heads) {
    const b = h.root.getBoundingClientRect();
    const near = px > b.left - RADIUS && px < b.right + RADIUS && py > b.top - RADIUS && py < b.bottom + RADIUS;
    const active = near && b.bottom > 0 && b.top < window.innerHeight;
    if (active && h.dirty) measure(h);
    for (const l of h.letters) {
      let tx = 0, ty = 0, tr = 0;
      if (active) {
        const dx = px - (l.cx - window.scrollX), dy = py - (l.cy - window.scrollY), d = Math.hypot(dx, dy);
        if (d < RADIUS && d > 0.5) { const k = (1 - d / RADIUS) ** 2; tx = (dx / d) * SHIFT * k; ty = (dy / d) * SHIFT * k; tr = Math.max(-1, Math.min(1, dx / RADIUS)) * TILT * k; }
      }
      l.x += (tx - l.x) * EASE; l.y += (ty - l.y) * EASE; l.r += (tr - l.r) * EASE;
      const rest = Math.abs(l.x) < 0.02 && Math.abs(l.y) < 0.02 && Math.abs(l.r) < 0.02;
      if (rest && !active) { if (l.tx || l.ty) { l.el.style.transform = ""; l.tx = l.ty = 0; } continue; }
      l.tx = l.x; l.ty = l.y; moving = true;
      l.el.style.transform = `translate3d(${l.x.toFixed(2)}px,${l.y.toFixed(2)}px,0) rotate(${l.r.toFixed(2)}deg)`;
    }
  }
  if (moving) raf = requestAnimationFrame(frame);
}
const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
const onMove = (e: PointerEvent) => { if (e.pointerType !== "mouse") return; px = e.clientX; py = e.clientY; kick(); };
const onLeave = () => { px = py = -1e5; kick(); };
const onResize = () => { heads.forEach((h) => { h.dirty = true; }); kick(); };

function attach() {
  if (attached) return;
  attached = true;
  window.addEventListener("pointermove", onMove, { passive: true });
  document.documentElement.addEventListener("pointerleave", onLeave);
  window.addEventListener("resize", onResize);
}
function detach() {
  if (heads.size) return;
  attached = false;
  window.removeEventListener("pointermove", onMove); document.documentElement.removeEventListener("pointerleave", onLeave); window.removeEventListener("resize", onResize);
}

export function FollowText({ text }: { text: string }) {
  const root = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = root.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches || window.matchMedia("(hover: none)").matches) return undefined;
    const head: Head = { root: el, dirty: true, letters: [...el.querySelectorAll<HTMLElement>(".ft-ch")].map((c) => ({ el: c, x: 0, y: 0, cx: 0, cy: 0, tx: 0, ty: 0, r: 0 })) };
    heads.add(head); attach();
    const ro = new ResizeObserver(() => { head.dirty = true; });
    ro.observe(el);
    const fonts = document.fonts?.ready.then(() => { head.dirty = true; });
    void fonts;
    return () => { ro.disconnect(); heads.delete(head); head.letters.forEach((l) => { l.el.style.transform = ""; }); detach(); };
  }, []);
  const words = text.split(" ");
  return (
    <span ref={root} className="ft" role="img" aria-label={text}>
      {words.map((w, wi) => (
        <span key={wi}><span className="ft-w">{[...w].map((c, i) => <span key={i} className="ft-ch">{c}</span>)}</span>{wi < words.length - 1 ? " " : ""}</span>
      ))}
    </span>
  );
}
