"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "../motion";
import { DOTS, LAND } from "./land-dots";

/* A globe of dots, drawn on a canvas: drag to turn it, and it turns by itself to the place in `focus`. The places are real buttons laid
   over it, so they work with the keyboard and screen readers. */

export interface Place { id: string; label: string; lat: number; lng: number; count: number }

const RAD = Math.PI / 180;
/** Land points as unit vectors (x east at 0°, y north, z toward 0° longitude). */
function landPoints(): Float32Array {
  const bits = atob(LAND);
  const out: number[] = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < DOTS; i++) {
    if (!(bits.charCodeAt(i >> 3) & (1 << (i & 7)))) continue;
    const y = 1 - (2 * (i + 0.5)) / DOTS;
    const r = Math.sqrt(1 - y * y);
    out.push(r * Math.sin(i * golden), y, r * Math.cos(i * golden));
  }
  return Float32Array.from(out);
}

export function Globe({ places, focus, onFocus, onPick }: { places: Place[]; focus: string | null; onFocus: (id: string | null) => void; onPick: (id: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const pins = useRef(new Map<string, HTMLButtonElement>());
  const reduce = useReducedMotion();
  // Where the globe looks (degrees), and where it is going.
  const view = useRef({ lng: 62, lat: 22, toLng: 62, toLat: 22, drag: null as null | { x: number; y: number; lng: number; lat: number }, rest: 0 });
  const live = useRef({ places, focus });

  useEffect(() => {
    live.current = { places, focus };
    const p = places.find((x) => x.id === focus);
    if (!p) return;
    const v = view.current;
    // The short way round.
    v.toLng = v.lng + ((((p.lng - v.lng) % 360) + 540) % 360) - 180;
    v.toLat = Math.max(-50, Math.min(50, p.lat - 4));
  }, [places, focus]);

  useEffect(() => {
    const cv = canvas.current, bx = box.current, ctx = cv?.getContext("2d");
    if (!cv || !bx || !ctx) return undefined;
    const pts = landPoints();
    let size = 0, frame = 0, seen = true;
    const fit = () => {
      size = bx.clientWidth;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = size * dpr; cv.height = size * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const draw = () => {
      const v = view.current, R = size * 0.47, mid = size / 2;
      const l = v.lng * RAD, f = v.lat * RAD, sl = Math.sin(l), cl = Math.cos(l), sf = Math.sin(f), cf = Math.cos(f);
      ctx.clearRect(0, 0, size, size);
      const sea = ctx.createRadialGradient(mid - R * 0.35, mid - R * 0.4, R * 0.1, mid, mid, R);
      sea.addColorStop(0, "#ffffff"); sea.addColorStop(1, "#c5e0e2");
      ctx.fillStyle = sea; ctx.beginPath(); ctx.arc(mid, mid, R, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#0f5c63";
      const dot = Math.max(1.1, size / 330);
      for (let i = 0; i < pts.length; i += 3) {
        const x = pts[i] * cl - pts[i + 2] * sl, z0 = pts[i] * sl + pts[i + 2] * cl, y0 = pts[i + 1];
        const z = y0 * sf + z0 * cf;
        if (z <= 0.02) continue;
        ctx.globalAlpha = 0.25 + 0.75 * z;
        const s = dot * (0.55 + 0.55 * z);
        ctx.fillRect(mid + x * R - s / 2, mid - (y0 * cf - z0 * sf) * R - s / 2, s, s);
      }
      ctx.globalAlpha = 1;
      for (const p of live.current.places) {
        const el = pins.current.get(p.id);
        if (!el) continue;
        const a = p.lng * RAD - l, b = p.lat * RAD;
        const x = Math.cos(b) * Math.sin(a), y = cf * Math.sin(b) - sf * Math.cos(b) * Math.cos(a), z = sf * Math.sin(b) + cf * Math.cos(b) * Math.cos(a);
        el.style.transform = `translate(${mid + x * R}px, ${mid - y * R}px) translate(-50%, -50%)`;
        el.style.visibility = z > 0.08 ? "visible" : "hidden";
      }
    };
    const loop = () => {
      const v = view.current;
      if (!v.drag) {
        // Drifts slowly while nothing is chosen or just touched.
        if (!live.current.focus && !reduce && performance.now() > v.rest) v.toLng += 0.035;
        const k = reduce ? 1 : 0.07;
        v.lng += (v.toLng - v.lng) * k; v.lat += (v.toLat - v.lat) * k;
      }
      draw();
      frame = seen ? requestAnimationFrame(loop) : 0;
    };
    const ro = new ResizeObserver(fit);
    const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen && !frame) frame = requestAnimationFrame(loop); });
    fit(); ro.observe(bx); io.observe(bx);
    frame = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(frame); ro.disconnect(); io.disconnect(); };
  }, [reduce]);

  return (
    <div ref={box} className="relative aspect-square w-full select-none">
      <canvas
        ref={canvas} aria-hidden="true" className="absolute inset-0 h-full w-full cursor-grab active:cursor-grabbing" style={{ touchAction: "pan-y" }}
        onPointerDown={(e) => { const v = view.current; e.currentTarget.setPointerCapture(e.pointerId); v.drag = { x: e.clientX, y: e.clientY, lng: v.lng, lat: v.lat }; }}
        onPointerMove={(e) => {
          const v = view.current, d = v.drag;
          if (!d) return;
          const k = 130 / e.currentTarget.clientWidth;
          v.lng = v.toLng = d.lng - (e.clientX - d.x) * k;
          v.lat = v.toLat = Math.max(-60, Math.min(60, d.lat + (e.clientY - d.y) * k));
        }}
        onPointerUp={() => { view.current.drag = null; view.current.rest = performance.now() + 5000; }}
        onPointerCancel={() => { view.current.drag = null; }}
      />
      {places.map((p) => {
        const on = p.id === focus;
        return (
          <button
            key={p.id} type="button" ref={(el) => { if (el) pins.current.set(p.id, el); else pins.current.delete(p.id); }}
            onPointerEnter={(e) => { if (e.pointerType === "mouse") onFocus(p.id); }} onFocus={() => onFocus(p.id)} onClick={() => onPick(p.id)}
            aria-label={`${p.label}: ${p.count} open ${p.count === 1 ? "call" : "calls"}`} aria-pressed={on}
            className={`absolute left-0 top-0 flex h-8 w-8 cursor-pointer items-center justify-center ${on ? "z-[2]" : "z-[1]"}`} style={{ visibility: "hidden" }}
          >
            <span className={`rounded-full border-2 border-white bg-[#e5391f] shadow-[0_3px_8px_rgba(6,48,54,.45)] transition-[width,height] ${on ? "h-6 w-6" : "h-4 w-4"}`} />
            <span className={`pointer-events-none absolute left-7 whitespace-nowrap rounded-md px-1.5 py-0.5 text-[0.8125rem] font-bold ${on ? "bg-[#062f35] text-white" : "text-[#062f35] max-sm:hidden"}`}>{p.label}</span>
          </button>
        );
      })}
    </div>
  );
}
