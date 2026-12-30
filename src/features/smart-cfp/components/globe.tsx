"use client";

import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "./motion";

/* The landing globe, ported from the design file: a light (Pearl) sphere of land dots, glowing arcs between the cities, pins that
   pulse. It turns by itself, drags with the mouse / finger, rotates to the city named in the headline, shows a tag on hover and
   opens the search on click. Drawn on a canvas, so it only needs its box to be square. */

export interface GlobeNode { key: string; acronym: string; city: string; country: string; daysLeft: number; lat: number; lon: number }

export const CITY_COORDS: Record<string, [number, number]> = {
  Bengaluru: [12.97, 77.59], Pune: [18.52, 73.86], "New York": [40.71, -74.0], Paris: [48.86, 2.35], Berlin: [52.52, 13.4], Dubai: [25.2, 55.27], London: [51.5, -0.12],
  Singapore: [1.35, 103.82], Tokyo: [35.68, 139.69],
};

const rad = (d: number) => (d * Math.PI) / 180;
const vec = (la: number, lo: number): [number, number, number] => [Math.cos(rad(la)) * Math.sin(rad(lo)), Math.sin(rad(la)), Math.cos(rad(la)) * Math.cos(rad(lo))];
const LAND = [[50, -100, 24, 42], [22, -98, 10, 14], [-14, -60, 28, 17], [52, 15, 13, 32], [6, 20, 32, 26], [50, 90, 22, 62], [22, 78, 10, 10], [10, 105, 12, 12], [-25, 135, 12, 20], [36, 138, 6, 5], [64, -45, 8, 18], [-2, 115, 8, 18]];
const isLand = (la: number, lo: number) => LAND.some(([a, b, c, d]) => ((la - a) / c) ** 2 + ((lo - b) / d) ** 2 < 1);
const DOTS: [number, number, number][] = (() => {
  const out: [number, number, number][] = [];
  for (let i = 0; i < 5200; i++) {
    const y = 1 - (2 * (i + 0.5)) / 5200, r = Math.sqrt(1 - y * y), p = i * 2.39996, v: [number, number, number] = [Math.cos(p) * r, y, Math.sin(p) * r];
    const la = (Math.asin(y) * 180) / Math.PI, lo = (Math.atan2(v[0], v[2]) * 180) / Math.PI;
    if (isLand(la, lo)) out.push(v);
  }
  return out;
})();
/* Pearl theme colours of the design */
const GC = { dot: "79,57,214", rim: "91,63,232", halo: "124,92,255", sh: "70,40,200", g1: "#ECE8FF", g2: "#C9BEF6", node: "#5B3FE8" };

interface Arc { a: number[]; b: number[]; t: number; h: number }

export function Globe({ nodes, focus, onPick }: { nodes: GlobeNode[]; focus: number; onPick: (n: GlobeNode) => void }) {
  const reduce = useReducedMotion();
  const wrap = useRef<HTMLDivElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  const tagRef = useRef<HTMLDivElement>(null);
  const st = useRef({ rot: -rad(77.59), tilt: 0.38, drag: false, lx: 0, ly: 0, hover: -1, focus: 0, W: 0, H: 0, tr: null as number | null, sc: [] as [number, number, number][], vis: true });
  const arcs = useRef<Arc[]>([]);
  const [tag, setTag] = useState<{ x: number; y: number; node: GlobeNode } | null>(null);
  const nodesRef = useRef(nodes);
  const onPickRef = useRef(onPick);
  const reduceRef = useRef(reduce);
  useEffect(() => { nodesRef.current = nodes; onPickRef.current = onPick; reduceRef.current = reduce; });

  // The city named in the headline: turn the globe to it.
  useEffect(() => {
    const n = nodes[focus];
    if (!n) return;
    st.current.focus = focus;
    st.current.tr = -rad(n.lon);
  }, [focus, nodes]);

  useEffect(() => {
    const canvas = cv.current, box = wrap.current;
    if (!canvas || !box) return undefined;
    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;
    const G = st.current;
    const vecs = () => nodesRef.current.map((n) => vec(n.lat, n.lon));
    const addArc = () => {
      const v = vecs();
      if (v.length < 2) return;
      const a = Math.floor(Math.random() * v.length);
      let b = a;
      while (b === a) b = Math.floor(Math.random() * v.length);
      arcs.current.push({ a: v[a], b: v[b], t: 0, h: 0 });
    };
    arcs.current = [];
    for (let i = 0; i < 5; i++) addArc();
    const proj = (v: number[]): [number, number, number] => {
      const c = Math.cos(G.rot), s = Math.sin(G.rot), ct = Math.cos(G.tilt), st2 = Math.sin(G.tilt);
      const x = v[0] * c + v[2] * s, z0 = v[2] * c - v[0] * s;
      return [x, v[1] * ct - z0 * st2, v[1] * st2 + z0 * ct];
    };
    const size = () => {
      const r = canvas.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 1.75);
      if (!r.width) return;
      canvas.width = r.width * d; canvas.height = r.height * d;
      ctx.setTransform(d, 0, 0, d, 0, 0);
      G.W = r.width; G.H = r.height;
    };
    const draw = () => {
      if (!G.W) return;
      const W = G.W, H = G.H, R = Math.min(W, H) * 0.38, x0 = W / 2 + W * 0.04, y0 = H / 2 - H * 0.02;
      ctx.clearRect(0, 0, W, H);
      const sh = ctx.createRadialGradient(x0, y0 + R * 1.15, R * 0.1, x0, y0 + R * 1.15, R * 0.9);
      sh.addColorStop(0, `rgba(${GC.sh},.28)`); sh.addColorStop(1, `rgba(${GC.sh},0)`);
      ctx.fillStyle = sh; ctx.beginPath(); ctx.ellipse(x0, y0 + R * 1.12, R * 0.95, R * 0.16, 0, 0, 7); ctx.fill();
      const halo = ctx.createRadialGradient(x0, y0, R * 0.95, x0, y0, R * 1.35);
      halo.addColorStop(0, `rgba(${GC.halo},.28)`); halo.addColorStop(1, `rgba(${GC.halo},0)`);
      ctx.fillStyle = halo; ctx.fillRect(0, 0, W, H);
      const bd = ctx.createRadialGradient(x0 - R * 0.4, y0 - R * 0.45, R * 0.05, x0, y0, R);
      bd.addColorStop(0, "#FFFFFF"); bd.addColorStop(0.55, GC.g1); bd.addColorStop(1, GC.g2);
      ctx.beginPath(); ctx.arc(x0, y0, R, 0, 7); ctx.fillStyle = bd; ctx.fill();
      for (const d of DOTS) {
        const [x, y, z] = proj(d);
        if (z <= 0) continue;
        ctx.fillStyle = `rgba(${GC.dot},${0.25 + z * 0.75})`;
        ctx.beginPath(); ctx.arc(x0 + x * R, y0 - y * R, 1.7 + z * 0.9, 0, 7); ctx.fill();
      }
      const rim = ctx.createRadialGradient(x0, y0, R * 0.78, x0, y0, R);
      rim.addColorStop(0, "rgba(255,255,255,0)"); rim.addColorStop(1, `rgba(${GC.rim},.25)`);
      ctx.beginPath(); ctx.arc(x0, y0, R, 0, 7); ctx.fillStyle = rim; ctx.fill();
      ctx.strokeStyle = `rgba(${GC.rim},.35)`; ctx.lineWidth = 1.2; ctx.stroke();
      for (const a of arcs.current) {
        ctx.beginPath();
        let started = false;
        const hd = Math.min(1, a.t), tl = Math.max(0, a.t - 0.6);
        for (let s = 0; s <= 40; s++) {
          const t = s / 40;
          if (t < tl || t > hd) continue;
          const p = a.a.map((v, i) => v * (1 - t) + a.b[i] * t), l = Math.hypot(p[0], p[1], p[2]) || 1, lf = 1 + 0.32 * Math.sin(Math.PI * t);
          const [x, y, z] = proj(p.map((v) => (v / l) * lf));
          if (z < -0.05) { started = false; continue; }
          if (started) ctx.lineTo(x0 + x * R, y0 - y * R); else ctx.moveTo(x0 + x * R, y0 - y * R);
          started = true;
        }
        ctx.strokeStyle = "#E9A23B"; ctx.lineWidth = 2.4; ctx.shadowColor = "#E9A23B"; ctx.shadowBlur = 8; ctx.stroke(); ctx.shadowBlur = 0;
      }
      G.sc = [];
      vecs().forEach((n, i) => {
        const [x, y, z] = proj(n);
        if (z <= 0.02) return;
        const X = x0 + x * R, Y = y0 - y * R, on = G.hover === i || G.focus === i;
        G.sc.push([i, X, Y]);
        ctx.beginPath(); ctx.arc(X, Y, on ? 9 : 6, 0, 7); ctx.fillStyle = GC.node; ctx.shadowColor = GC.node; ctx.shadowBlur = on ? 22 : 12; ctx.fill(); ctx.shadowBlur = 0;
        ctx.lineWidth = 2.5; ctx.strokeStyle = "#fff"; ctx.stroke();
        ctx.beginPath(); ctx.arc(X, Y, (on ? 17 : 11) + (reduceRef.current ? 0 : 3 * Math.sin(performance.now() / 400 + i)), 0, 7);
        ctx.strokeStyle = "rgba(91,63,232,.35)"; ctx.lineWidth = 1.5; ctx.stroke();
      });
    };
    let raf = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      if (!G.vis || document.hidden) return;
      if (!reduceRef.current) {
        if (G.tr != null && !G.drag) {
          let d = G.tr - G.rot;
          d = Math.atan2(Math.sin(d), Math.cos(d));
          G.rot += d * 0.06;
          if (Math.abs(d) < 0.004) G.tr = null;
        } else if (!G.drag && G.hover < 0) G.rot += 0.0022;
        for (const a of [...arcs.current]) {
          if (a.t < 1.6) a.t += 0.011;
          else if (++a.h > 25) { arcs.current.splice(arcs.current.indexOf(a), 1); addArc(); }
        }
      }
      draw();
    };
    const ro = new ResizeObserver(() => { size(); draw(); });
    ro.observe(box);
    const io = new IntersectionObserver((e) => { G.vis = e[0].isIntersecting; });
    io.observe(box);
    size();
    raf = requestAnimationFrame(loop);

    const down = (e: PointerEvent) => { G.drag = true; G.lx = e.clientX; G.ly = e.clientY; G.tr = null; canvas.setPointerCapture(e.pointerId); };
    const move = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
      if (G.drag) {
        G.rot += (e.clientX - G.lx) * 0.008;
        G.tilt = Math.max(-0.9, Math.min(0.9, G.tilt + (e.clientY - G.ly) * 0.005));
        G.lx = e.clientX; G.ly = e.clientY; setTag(null);
        return;
      }
      let b = -1, bd = 20;
      for (const [i, X, Y] of G.sc) { const d = Math.hypot(X - mx, Y - my); if (d < bd) { bd = d; b = i; } }
      G.hover = b;
      const node = nodesRef.current[b], s = G.sc.find((q) => q[0] === b);
      setTag(b >= 0 && node && s ? { x: s[1], y: s[2], node } : null);
    };
    const up = () => { G.drag = false; };
    const leave = () => { G.hover = -1; setTag(null); };
    const click = () => { if (G.hover >= 0 && nodesRef.current[G.hover]) onPickRef.current(nodesRef.current[G.hover]); };
    canvas.addEventListener("pointerdown", down); canvas.addEventListener("pointermove", move); canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointerleave", leave); canvas.addEventListener("click", click);
    return () => {
      cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
      canvas.removeEventListener("pointerdown", down); canvas.removeEventListener("pointermove", move); canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointerleave", leave); canvas.removeEventListener("click", click);
    };
  }, []);

  return (
    <div ref={wrap} className="lp-globe">
      <canvas ref={cv} role="img" aria-label="Interactive 3D globe of conference cities. Drag to rotate." />
      <div ref={tagRef} className={`lp-globe-tag${tag ? " on" : ""}`} style={tag ? { left: tag.x, top: tag.y } : undefined}>
        {tag && (<><b>{tag.node.acronym}</b><br />{tag.node.city}, {tag.node.country} · {tag.node.daysLeft} days left</>)}
      </div>
    </div>
  );
}
