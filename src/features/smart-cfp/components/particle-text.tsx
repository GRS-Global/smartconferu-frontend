"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";

/* Particle text: the words are made of a few thousand dots. They fly in from everywhere when the heading scrolls into view, settle
   into the letters and flee from the mouse. The real words stay in the page (transparent, so size, wrapping, copy and screen
   readers work as before). Used on desktop with a mouse only; elsewhere the plain words are shown by the caller. */

const PAD = 48, STEP = 3, COLORS = ["#c4b5fd", "#f0abfc", "#fdba74", "#67e8f9"];
type P = { x: number; y: number; tx: number; ty: number; vx: number; vy: number; c: string; r: number };

const OK_QUERY = "(min-width: 960px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)";
const subscribe = (cb: () => void) => { const m = window.matchMedia(OK_QUERY); m.addEventListener("change", cb); return () => m.removeEventListener("change", cb); };
export function useParticleOk() {
  return useSyncExternalStore(subscribe, () => window.matchMedia(OK_QUERY).matches, () => false);
}

export function ParticleText({ text }: { text: string }) {
  const sizer = useRef<HTMLSpanElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  const [live, setLive] = useState(false);

  useEffect(() => {
    const el = sizer.current, canvas = cv.current;
    if (!el || !canvas) return undefined;
    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;
    let parts: P[] = [], raf = 0, visible = false, started = false, w = 0, h = 0;
    const mouse = { x: -999, y: -999 };

    const build = () => {
      const r = el.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
      w = Math.ceil(r.width) + PAD * 2; h = Math.ceil(r.height) + PAD * 2;
      canvas.width = w * dpr; canvas.height = h * dpr; canvas.style.width = `${w}px`; canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const cs = getComputedStyle(el);
      const off = document.createElement("canvas"); off.width = w; off.height = h;
      const o = off.getContext("2d"); if (!o) return;
      o.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      o.textBaseline = "middle"; o.textAlign = "center"; o.fillStyle = "#000";
      o.fillText(text, w / 2, h / 2 + parseFloat(cs.fontSize) * 0.04);
      const data = o.getImageData(0, 0, w, h).data, next: P[] = [];
      for (let y = 0; y < h; y += STEP) for (let x = 0; x < w; x += STEP) {
        if (data[(y * w + x) * 4 + 3] < 140) continue;
        const old = parts[next.length];
        const a = Math.random() * Math.PI * 2, d = 200 + Math.random() * 500;
        next.push({ x: old ? old.x : w / 2 + Math.cos(a) * d, y: old ? old.y : h / 2 + Math.sin(a) * d * 0.6, tx: x, ty: y, vx: 0, vy: 0, c: COLORS[Math.min(3, Math.floor((x / w) * 4))], r: 1 + Math.random() * 0.9 });
      }
      parts = next;
    };

    const frame = () => {
      raf = 0;
      if (!visible) return;
      ctx.clearRect(0, 0, w, h);
      const k = started ? 0.055 : 0, rad = 85, push = 9;
      for (const p of parts) {
        let ax = (p.tx - p.x) * k, ay = (p.ty - p.y) * k;
        const dx = p.x - mouse.x, dy = p.y - mouse.y, d2 = dx * dx + dy * dy;
        if (d2 < rad * rad) { const d = Math.sqrt(d2) || 1, f = (1 - d / rad) * push; ax += (dx / d) * f; ay += (dy / d) * f; }
        p.vx = (p.vx + ax) * 0.84; p.vy = (p.vy + ay) * 0.84;
        p.x += p.vx; p.y += p.vy;
        ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.2832); ctx.fill();
      }
      raf = requestAnimationFrame(frame);
    };
    const wake = () => { if (visible && !raf) raf = requestAnimationFrame(frame); };

    build(); setLive(true);
    const ro = new ResizeObserver(() => { build(); wake(); });
    ro.observe(el);
    void document.fonts?.ready.then(() => { build(); wake(); });
    const io = new IntersectionObserver((es) => {
      visible = es[0].isIntersecting;
      if (visible) { started = true; wake(); }
    }, { threshold: 0.25 });
    io.observe(canvas);
    const move = (e: PointerEvent) => { const r = canvas.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; };
    window.addEventListener("pointermove", move, { passive: true });
    return () => { ro.disconnect(); io.disconnect(); window.removeEventListener("pointermove", move); cancelAnimationFrame(raf); };
  }, [text]);

  return (
    <span className="pt" data-live={live ? "1" : undefined}>
      <span ref={sizer} className="pt-text">{text}</span>
      <canvas ref={cv} className="pt-cv" aria-hidden="true" />
    </span>
  );
}
