"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "./motion";

/* "Start with a link": the four-step film from the design file, drawn on a canvas (paste a link, the AI reads it, the call page is
   built, authors start submitting). It plays by itself while on screen, follows the mouse a little, and the four buttons jump to a
   step. The canvas drawing below is the design file's own code; only the page wiring is React. */

const LEN = 13;
const STEPS = [0.02, 0.3, 0.58, 0.8];
const LABELS = ["Paste link", "AI reads", "Page built", "Authors"];
const CAPTIONS = [["Start with", "a link."], ["AI reads", "everything."], ["Your page,", "built."], ["Authors", "find you."]];

export function PublishFilm() {
  const reduce = useReducedMotion();
  const reduceRef = useRef(reduce);
  useEffect(() => { reduceRef.current = reduce; }, [reduce]);
  const sec = useRef<HTMLElement>(null);
  const cvs = useRef<HTMLCanvasElement>(null);
  const api = useRef<{ jump: (i: number) => void }>({ jump: () => undefined });

  useEffect(() => {
    const section = sec.current, canvas = cvs.current;
    const ctx = canvas?.getContext("2d");
    if (!section || !canvas || !ctx) return undefined;
    const c = ctx;
    const FAM = getComputedStyle(document.body).fontFamily || "system-ui, sans-serif";
    let W = 0, H = 0, mx = 0, my = 0, sx = 0, sy = 0, vis = false, pp = -1, clock = 0, want: number | null = null, last = 0, raf = 0;
    const hold = false;
    const size = () => {
      const r = canvas.getBoundingClientRect();
      if (!r.width) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.6);
      canvas.width = r.width * dpr; canvas.height = r.height * dpr; c.setTransform(dpr, 0, 0, dpr, 0, 0); W = r.width; H = r.height;
    };
    const ro = new ResizeObserver(size); ro.observe(canvas);
    const io = new IntersectionObserver((e) => { vis = e[0].isIntersecting; }); io.observe(section);
    const onMove = (e: PointerEvent) => { mx = e.clientX / window.innerWidth - 0.5; my = e.clientY / window.innerHeight - 0.5; };
    section.addEventListener("pointermove", onMove);
    api.current.jump = (i) => { want = STEPS[i] * LEN; if (reduceRef.current) clock = want; };

    const cl = (x: number) => Math.min(1, Math.max(0, x));
    const sm = (a: number, b: number, x: number) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
    const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
    const R = (i: number) => { const x = Math.sin(i * 127.1 + 1.7) * 43758.5453; return x - Math.floor(x); };
    const BOK = Array.from({ length: 44 }, (_, i) => [R(i), R(i + 50), 0.4 + R(i + 99) * 1.3, R(i + 7)]);
    const STAR = Array.from({ length: 70 }, (_, i) => [R(i + 200), R(i + 300), R(i + 400)]);
    const URL_ = "icaids2027.org/call-for-papers";
    const CH: [string, string][] = [["Title", "#C4B5FD"], ["Dates", "#67E8F9"], ["Deadline", "#FBBF24"], ["Venue", "#F0ABFC"], ["Topics", "#34d399"], ["Fees", "#FCA5A5"], ["Tracks", "#93C5FD"]];
    const LOOKS: [string, string[], string][] = [["Boarding Pass", ["#5B3FE8", "#1B1458", "#f472b6"], "#FBBF24"], ["Spotlight", ["#0d9488", "#0b2e3a", "#67E8F9"], "#67E8F9"], ["Classic", ["#be123c", "#3b0a1c", "#fb923c"], "#FDE68A"]];
    const AUTH = [["Dr. A. Rao", "India"], ["L. Meyer", "Germany"], ["S. Okafor", "Nigeria"], ["Y. Tanaka", "Japan"], ["M. Silva", "Brazil"], ["H. Ali", "UAE"], ["J. Smith", "UK"], ["C. Wang", "China"], ["E. Rossi", "Italy"], ["P. Nair", "India"], ["K. Lee", "Korea"], ["N. Haddad", "Egypt"]];
    const TAGS: [string, string][] = [["AI", "#7c3aed"], ["Data", "#0891b2"], ["Health", "#059669"], ["IoT", "#d97706"]];
    const rr = (x: number, y: number, w: number, h: number, r: number) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
    const ab = (x: number, y: number, r: number, col: string) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = g; c.fillRect(0, 0, W, H); };
    const txt = (s: string, x: number, y: number, sz: number, col: string, wt?: number, al?: CanvasTextAlign) => { c.font = `${wt || 700} ${sz}px ${FAM}`; c.fillStyle = col; c.textAlign = al || "left"; c.fillText(s, x, y); c.textAlign = "left"; };
    const spark = (x: number, y: number, s: number, col: string, a: number) => {
      c.save(); c.globalAlpha = a; c.fillStyle = col; c.translate(x, y); c.beginPath();
      for (let i = 0; i < 8; i++) { const r = i % 2 ? s * 0.28 : s; c.lineTo(Math.cos((i * Math.PI) / 4) * r, Math.sin((i * Math.PI) / 4) * r); }
      c.closePath(); c.fill(); c.restore();
    };
    const skyline = (x0: number, yb: number, w: number, h: number, seedo: number, col: string, par: number, lit: boolean) => {
      const n = 11; let x = x0 - par;
      for (let i = 0; i < n; i++) {
        const bw = (w / n) * (0.8 + R(i + seedo) * 0.7), bh = h * (0.25 + R(i + seedo + 20) * 0.75);
        c.fillStyle = col; c.fillRect(x, yb - bh, bw, bh);
        if (lit) { c.fillStyle = "rgba(253,230,138,.85)"; for (let k = 0; k < 5; k++) { if (R(i * 9 + k + seedo) > 0.45) c.fillRect(x + bw * 0.18 + (k % 2) * bw * 0.4, yb - bh + 6 + Math.floor(k / 2) * 9, 3, 4); } }
        x += bw * 0.92;
      }
    };
    const q = <T extends Element>(s: string) => Array.from(section.querySelectorAll<T>(s));

    function frame(t: number) {
      raf = requestAnimationFrame(frame);
      if (!vis || !W) return;
      const reduceNow = reduceRef.current;
      const dtm = Math.min(0.05, (t - (last || t)) / 1000); last = t;
      if (want !== null) { clock += (want - clock) * 0.14; if (Math.abs(want - clock) < 0.03) { clock = want; want = null; } }
      else if (!hold) { clock += dtm; if (clock > LEN + 3) clock = 0; }
      const p = cl(clock / LEN);
      sx += (mx - sx) * 0.07; sy += (my - sy) * 0.07;
      c.clearRect(0, 0, W, H);
      const bg = c.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, "#0b0522"); bg.addColorStop(0.6, "#1d0e55"); bg.addColorStop(1, "#2a0f6b"); c.fillStyle = bg; c.fillRect(0, 0, W, H);
      ab(W * (0.25 + 0.12 * Math.sin(t / 4300)), H * (0.3 + 0.1 * Math.cos(t / 3700)), W * 0.5, "rgba(124,58,237,.5)");
      ab(W * (0.78 + 0.1 * Math.cos(t / 5100)), H * (0.65 + 0.1 * Math.sin(t / 4100)), W * 0.45, "rgba(37,99,235,.4)");
      ab(W * 0.66, H * 0.5, W * 0.3, "rgba(236,72,153," + (0.12 + 0.12 * sm(0.44, 0.6, p)) + ")");
      /* perspective floor grid */
      c.save(); c.globalAlpha = 0.22; c.strokeStyle = "#8b7cf6"; c.lineWidth = 1;
      const hy = H * 0.78;
      for (let i = 0; i < 14; i++) { const f = (i + ((t / 1400) % 1)) / 14, y = hy + (H - hy) * f * f; c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
      for (let i = -12; i <= 12; i++) { c.beginPath(); c.moveTo(W * 0.5 + i * W * 0.02, hy); c.lineTo(W * 0.5 + i * W * 0.14, H); c.stroke(); }
      c.restore();
      BOK.forEach((b) => { const y = (((b[1] - t * 0.000012 * b[2]) % 1) + 1) % 1; c.globalAlpha = 0.07 + 0.1 * b[3]; c.fillStyle = b[3] > 0.5 ? "#C4B5FD" : "#67E8F9"; c.beginPath(); c.arc(b[0] * W, y * H, 6 + b[2] * 16, 0, 7); c.fill(); });
      c.globalAlpha = 1;
      /* card geometry */
      const cw = Math.min(W * 0.33, H * 0.52, 460), ch = cw * 1.1, cx = W * 0.67 + sx * 34, cy = H * 0.5 + sy * 22 + Math.sin(t / 900) * 6, x0 = cx - cw / 2, y0 = cy - ch / 2;
      const pop = sm(0, 0.05, p), mess = 1 - sm(0.42, 0.54, p), pol = sm(0.44, 0.58, p), li = Math.min(2, Math.floor(sm(0.6, 0.74, p) * 2.999)), L = LOOKS[li];
      /* floor glow */
      { const g = c.createRadialGradient(cx, y0 + ch + 26, 0, cx, y0 + ch + 26, cw * 0.7); g.addColorStop(0, "rgba(167,139,250,.55)"); g.addColorStop(1, "rgba(167,139,250,0)"); c.save(); c.globalAlpha = pop; c.fillStyle = g; c.beginPath(); c.ellipse(cx, y0 + ch + 26, cw * 0.7, 28, 0, 0, 7); c.fill(); c.restore(); }
      c.save(); c.translate(cx, cy); c.rotate(-0.04 * (1 - pol) + sx * 0.035); c.transform(1, sy * 0.05, -sx * 0.07, 1, 0, 0); c.scale(0.85 + 0.15 * pop, 0.85 + 0.15 * pop); c.translate(-cx, -cy); c.globalAlpha = pop;
      c.shadowColor = pol > 0.5 ? L[1][0] : "#a78bfa"; c.shadowBlur = 60; rr(x0, y0, cw, ch, 20); c.fillStyle = "#f6f3ff"; c.fill(); c.shadowBlur = 0; c.save(); rr(x0, y0, cw, ch, 20); c.clip();
      c.fillStyle = "#e6e0fa"; c.fillRect(x0, y0, cw, 36);
      ["#fb7185", "#fbbf24", "#34d399"].forEach((k, i) => { c.fillStyle = k; c.beginPath(); c.arc(x0 + 18 + i * 15, y0 + 18, 4.5, 0, 7); c.fill(); });
      rr(x0 + 70, y0 + 9, cw - 88, 19, 9.5); c.fillStyle = "#fff"; c.fill();
      const n = Math.floor(URL_.length * sm(0, 0.16, p));
      txt(URL_.slice(0, n) + (p < 0.2 && Math.floor(t / 400) % 2 ? "|" : ""), x0 + 82, y0 + 23, Math.max(10, cw * 0.03), "#5b4b9a", 600);
      if (mess > 0.01) {
        c.globalAlpha = pop * mess; const bw = cw - 40, jx = Math.sin(t / 230) * 0.8;
        for (let i = 0; i < 13; i++) { const w = bw * (0.35 + R(i + 3) * 0.65); c.fillStyle = i % 5 === 2 ? "#d9d4ee" : "#c9c2e4"; c.fillRect(x0 + 20 + jx * (i % 2 ? 1 : -1), y0 + 56 + (i * (ch - 130)) / 13, w, 6 + R(i) * 5); }
        c.fillStyle = "#fecaca"; rr(x0 + cw * 0.5, y0 + ch * 0.18, cw * 0.4, ch * 0.13, 8); c.fill(); txt("POPUP!", x0 + cw * 0.7, y0 + ch * 0.255, cw * 0.04, "#b91c1c", 800, "center");
        c.fillStyle = "#fde68a"; rr(x0 + 20, y0 + ch * 0.62, cw * 0.32, ch * 0.2, 8); c.fill(); txt("PDF", x0 + 20 + cw * 0.16, y0 + ch * 0.74, cw * 0.08, "#92400e", 800, "center");
        c.fillStyle = "#ddd6fe"; rr(x0 + cw * 0.55, y0 + ch * 0.62, cw * 0.35, ch * 0.2, 8); c.fill(); c.fillStyle = "#b9aee6"; for (let i = 0; i < 4; i++) c.fillRect(x0 + cw * 0.58, y0 + ch * 0.65 + i * ch * 0.04, cw * (0.1 + R(i + 9) * 0.2), 5);
        txt("Old site · 3 pages · 1 PDF", x0 + 20, y0 + ch - 16, cw * 0.035, "#8d82b8", 700);
      }
      if (pol > 0.01) {
        c.globalAlpha = pop * pol; const hh = ch * 0.44, hy0 = y0 + 36, g = c.createLinearGradient(x0, hy0, x0 + cw * 0.3, hy0 + hh); g.addColorStop(0, L[1][0]); g.addColorStop(0.55, L[1][1]); g.addColorStop(1, L[1][1]); c.fillStyle = g; c.fillRect(x0, hy0, cw, hh);
        const sg = c.createRadialGradient(x0 + cw * 0.78, hy0 + hh * 0.42, 0, x0 + cw * 0.78, hy0 + hh * 0.42, hh * 0.7); sg.addColorStop(0, L[1][2] + "dd"); sg.addColorStop(0.35, L[1][2] + "55"); sg.addColorStop(1, L[1][2] + "00"); c.fillStyle = sg; c.fillRect(x0, hy0, cw, hh);
        STAR.forEach((s, i) => { if (s[1] > 0.5) return; c.globalAlpha = pop * pol * (0.3 + 0.6 * Math.abs(Math.sin(t / 700 + i))); c.fillStyle = "#fff"; c.fillRect(x0 + s[0] * cw, hy0 + s[1] * hh * 1.2, 1.8, 1.8); });
        c.globalAlpha = pop * pol;
        const par = sx * 14; skyline(x0 - 10, hy0 + hh, cw + 20, hh * 0.55, 3, "rgba(10,5,40,.35)", par * 0.5, false);
        c.fillStyle = "rgba(10,5,40,.55)"; c.beginPath(); c.moveTo(x0 + cw * 0.46 - par, hy0 + hh); c.lineTo(x0 + cw * 0.46 - par, hy0 + hh * 0.62); c.arc(x0 + cw * 0.55 - par, hy0 + hh * 0.62, cw * 0.09, Math.PI, 0); c.lineTo(x0 + cw * 0.64 - par, hy0 + hh); c.fill(); c.fillRect(x0 + cw * 0.545 - par, hy0 + hh * 0.38, cw * 0.012, hh * 0.14);
        skyline(x0 - 20, hy0 + hh, cw + 40, hh * 0.42, 11, "rgba(10,5,40,.85)", par, true);
        txt("ICAIDS 2027", x0 + cw * 0.07, hy0 + hh * 0.38, cw * 0.098, "#fff", 800); txt("Bengaluru · 15–17 Jun 2027", x0 + cw * 0.07, hy0 + hh * 0.55, cw * 0.043, "#ffffffdd", 600);
        const pw = cw * 0.5, ph = hh * 0.15, px = x0 + cw * 0.07, py = hy0 + hh * 0.64; rr(px, py, pw, ph, ph / 2); c.fillStyle = L[2]; c.fill(); c.fillStyle = "#e11d48"; c.beginPath(); c.arc(px + ph * 0.5, py + ph / 2, 3.5 + 1.5 * Math.sin(t / 300), 0, 7); c.fill();
        txt("Full paper · 15 Jan", px + ph * 0.9 + (pw - ph * 0.9) / 2, py + ph * 0.65, cw * 0.037, "#1b1458", 800, "center");
        const ty = hy0 + hh + ch * 0.075;
        ["Overview", "Dates", "Tracks", "Fees", "Submit"].forEach((s, i) => { txt(s, x0 + cw * 0.07 + i * cw * 0.18, ty, cw * 0.034, i === 0 ? L[1][0] : "#8d82b8", 700); if (i === 0) { c.fillStyle = L[1][0]; c.fillRect(x0 + cw * 0.07, ty + 6, cw * 0.12, 3); } });
        [["DATES", "15–17 Jun"], ["DEADLINE", "15 Jan"], ["FEE FROM", "$199"]].forEach((k, i) => { const u = sm(0.5 + i * 0.03, 0.6 + i * 0.03, p), tw = (cw * 0.86 - 16) / 3, X = x0 + cw * 0.07 + i * (tw + 8), Y = ty + ch * 0.04 + (1 - u) * 14; c.globalAlpha = pop * u; rr(X, Y, tw, ch * 0.1, 12); c.fillStyle = "#efeaff"; c.fill(); c.strokeStyle = "#ddd5ff"; c.lineWidth = 1; c.stroke(); txt(k[0], X + 10, Y + ch * 0.035, cw * 0.026, "#8d82b8", 800); txt(k[1], X + 10, Y + ch * 0.077, cw * 0.047, "#1b1458", 800); });
        TAGS.forEach((k, i) => { const u = sm(0.56 + i * 0.02, 0.64 + i * 0.02, p), tx = x0 + cw * 0.07 + i * cw * 0.2, Y = ty + ch * 0.17 + (1 - u) * 10; c.globalAlpha = pop * u; rr(tx, Y, cw * 0.17, ch * 0.05, ch * 0.025); c.fillStyle = k[1] + "22"; c.fill(); txt(k[0], tx + cw * 0.085, Y + ch * 0.034, cw * 0.03, k[1], 800, "center"); });
        c.globalAlpha = pop * pol;
        const bx = x0 + cw * 0.07, by = y0 + ch - ch * 0.135, bwid = cw * 0.86, bh = ch * 0.088; rr(bx, by, bwid, bh, 14); const bt = c.createLinearGradient(bx, 0, bx + bwid, 0); bt.addColorStop(0, L[1][0]); bt.addColorStop(1, L[1][2]); c.fillStyle = bt; c.fill();
        c.save(); rr(bx, by, bwid, bh, 14); c.clip(); const shx = ((t / 1600) % 1.6 - 0.3) * bwid; c.fillStyle = "rgba(255,255,255,.35)"; c.beginPath(); c.moveTo(bx + shx, by); c.lineTo(bx + shx + 30, by); c.lineTo(bx + shx + 10, by + bh); c.lineTo(bx + shx - 20, by + bh); c.fill(); c.restore();
        txt("Submit your paper →", bx + bwid / 2, by + bh * 0.62, cw * 0.043, "#fff", 800, "center");
        const wp = sm(0.45, 0.58, p);
        if (wp > 0 && wp < 1) { c.globalAlpha = Math.sin(wp * Math.PI) * 0.6; const wx = x0 - cw * 0.3 + wp * cw * 1.6, gw = c.createLinearGradient(wx - 80, 0, wx + 80, 0); gw.addColorStop(0, "rgba(255,255,255,0)"); gw.addColorStop(0.5, "rgba(255,255,255,.9)"); gw.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = gw; c.fillRect(x0, y0, cw, ch); }
      }
      c.restore();
      /* scan beam */
      const sc = sm(0.22, 0.4, p);
      if (p > 0.21 && p < 0.46) {
        const by = y0 + 36 + (ch - 36) * sc, a = 1 - sm(0.4, 0.46, p); c.globalAlpha = a;
        const gg = c.createLinearGradient(0, by - 50, 0, by + 4); gg.addColorStop(0, "rgba(103,232,249,0)"); gg.addColorStop(1, "rgba(103,232,249,.55)"); c.fillStyle = gg; c.fillRect(x0, by - 50, cw, 54);
        c.fillStyle = "#67E8F9"; c.shadowColor = "#67E8F9"; c.shadowBlur = 20; c.fillRect(x0, by, cw, 3); c.shadowBlur = 0;
        for (let i = 0; i < 10; i++) spark(x0 + R(i + ((t / 600) | 0)) * cw, by - R(i + 9) * 30, 4, "#fff", 0.8);
      }
      c.restore(); c.globalAlpha = 1;
      /* orbiting chips with beams */
      CH.forEach((k, i) => {
        const s = 0.26 + i * 0.022, u = sm(s, s + 0.06, p);
        if (u <= 0) return;
        const a = (i * Math.PI * 2) / 7 + t / 2600, ex = cx + Math.cos(a) * cw * 0.78, ey = cy + Math.sin(a) * ch * 0.58, tx = x0 + cw * (0.12 + (i % 3) * 0.3), ty2 = y0 + ch * (0.16 + (i % 4) * 0.12), qq = sm(0.5, 0.62, p);
        const X = lerp(lerp(cx, ex, u), tx, qq), Y = lerp(lerp(y0 + ch * 0.3, ey, u), ty2, qq), al = Math.min(1, u * 1.5) * (1 - qq * 0.95);
        if (al < 0.02) return;
        c.save(); c.globalAlpha = al * 0.55; c.strokeStyle = k[1]; c.lineWidth = 1.2; c.setLineDash([4, 5]); c.lineDashOffset = -t / 60; c.beginPath(); c.moveTo(cx, cy); c.lineTo(X, Y); c.stroke(); c.setLineDash([]); c.globalAlpha = al;
        c.font = `800 15px ${FAM}`; const w = c.measureText(k[0]).width + 40; c.shadowColor = k[1]; c.shadowBlur = 22; rr(X - w / 2, Y - 18, w, 36, 18); c.fillStyle = "rgba(18,8,52,.9)"; c.fill(); c.shadowBlur = 0; c.strokeStyle = k[1]; c.lineWidth = 1.8; c.stroke(); c.fillStyle = k[1]; c.beginPath(); c.arc(X - w / 2 + 17, Y, 5, 0, 7); c.fill(); c.fillStyle = "#fff"; c.fillText(k[0], X - w / 2 + 29, Y + 5.5); c.restore();
        if (qq > 0.5 && qq < 1) spark(X + Math.sin(i) * 14, Y - 12, 6, k[1], (1 - qq) * 2);
      });
      /* look swatches */
      if (p > 0.58 && p < 0.78) {
        const a = sm(0.58, 0.62, p) * (1 - sm(0.74, 0.78, p)); c.globalAlpha = a;
        LOOKS.forEach((Lk, i) => { const X = cx + (i - 1) * cw * 0.34, Y = y0 + ch + 46, on = i === li; const g = c.createLinearGradient(X - 16, Y - 16, X + 16, Y + 16); g.addColorStop(0, Lk[1][0]); g.addColorStop(1, Lk[1][2]); c.fillStyle = g; c.beginPath(); c.arc(X, Y, on ? 17 : 11, 0, 7); c.fill(); if (on) { c.strokeStyle = "#fff"; c.lineWidth = 2.5; c.stroke(); } txt(Lk[0], X, Y + 34, 12.5, on ? "#fff" : "#ffffff88", 700, "center"); });
        c.globalAlpha = 1;
      }
      /* authors arriving */
      const ap = sm(0.76, 0.97, p); let landed = 0;
      if (p > 0.74) {
        AUTH.forEach((a, i) => {
          const s = 0.76 + i * 0.017, u = cl((p - s) / 0.05);
          if (u >= 1) landed++;
          if (u <= 0 || u >= 1) return;
          const side = i % 2 ? 1 : -1, sx0 = cx + side * (W * 0.46), sy0 = H * (0.15 + R(i + 5) * 0.7), e = u * u * (3 - 2 * u), X = lerp(sx0, cx, e), Y = lerp(sy0, cy + ch * 0.1, e), w = cw * 0.66;
          c.save();
          for (let k = 1; k < 7; k++) { const e2 = Math.max(0, u - k * 0.025), e3 = e2 * e2 * (3 - 2 * e2); c.globalAlpha = (1 - k / 7) * 0.35 * Math.min(1, u * 4); c.fillStyle = "#c4b5fd"; c.beginPath(); c.arc(lerp(sx0, cx, e3), lerp(sy0, cy + ch * 0.1, e3), 6 - k * 0.7, 0, 7); c.fill(); }
          c.globalAlpha = Math.min(1, u * 4) * (1 - sm(0.82, 1, u)); rr(X - w / 2, Y - 20, w, 40, 20); c.fillStyle = "rgba(255,255,255,.97)"; c.shadowColor = "#a78bfa"; c.shadowBlur = 22; c.fill(); c.shadowBlur = 0;
          c.fillStyle = "hsl(" + i * 47 + ",70%,55%)"; c.beginPath(); c.arc(X - w / 2 + 22, Y, 13, 0, 7); c.fill();
          txt(a[1].slice(0, 2).toUpperCase(), X - w / 2 + 22, Y + 4, 10.5, "#fff", 800, "center"); txt(a[0], X - w / 2 + 42, Y - 2, 12.5, "#1b1458", 800); txt(a[1] + " · full paper", X - w / 2 + 42, Y + 13, 10, "#6b5fa8", 600); txt("✓", X + w / 2 - 18, Y + 5, 15, "#10b981", 800);
          c.restore();
        });
        if (landed) {
          const pu = cl(1 - (p - (0.76 + (landed - 1) * 0.017 + 0.05)) / 0.05);
          if (pu > 0) { c.globalAlpha = pu * 0.6; c.strokeStyle = "#34d399"; c.lineWidth = 3; rr(x0 - 6 - (1 - pu) * 18, y0 - 6 - (1 - pu) * 18, cw + 12 + (1 - pu) * 36, ch + 12 + (1 - pu) * 36, 24); c.stroke(); c.globalAlpha = pu; txt("+1", cx + cw * 0.3, y0 - 10 - (1 - pu) * 28, 20, "#34d399", 800, "center"); c.globalAlpha = 1; }
        }
      }
      if (p > 0.95 && !reduceNow) {
        const k = sm(0.95, 0.99, p);
        for (let i = 0; i < 110; i++) { const yy = (((t * 0.0004 * (0.5 + R(i + 3)) + R(i)) % 1) * (H + 30)) - 15, xx = R(i + 60) * W + Math.sin(t / 500 + i) * 20; c.save(); c.translate(xx, yy); c.rotate(t / 260 + i); c.globalAlpha = k; c.fillStyle = ["#FBBF24", "#F0ABFC", "#67E8F9", "#34d399", "#fff"][i % 5]; c.fillRect(-4, -2, 8, 4); c.restore(); }
      }
      /* DOM */
      if (Math.abs(p - pp) > 0.0005) {
        pp = p; const s = p < 0.2 ? 0 : p < 0.44 ? 1 : p < 0.74 ? 2 : 3;
        q(".lf-cap").forEach((e, i) => e.classList.toggle("on", i === s));
        q("#lf-cnt").forEach((e) => e.classList.toggle("on", p > 0.76 && p < 0.985));
        const on = p > 0.975, st = q<HTMLElement>("#lf-stamp")[0], stick = q<HTMLElement>(".lf-stick")[0];
        if (st && stick) { if (on && !st.classList.contains("on")) { stick.classList.remove("hit"); void stick.offsetWidth; stick.classList.add("hit"); } st.classList.toggle("on", on); }
        q(".lf-steps button").forEach((b, i) => b.classList.toggle("on", i === s));
        const bar = q<HTMLElement>("#lf-bar")[0]; if (bar) bar.style.width = p * 100 + "%";
        const num = q("#lf-cnt b")[0]; if (num) num.textContent = String(Math.round(128 * ap));
      }
    }
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); section.removeEventListener("pointermove", onMove); };
  }, []);

  return (
    <section ref={sec} className="lf" id="film">
      <div className="lf-stick">
        <canvas ref={cvs} aria-label="Film: paste a link, AI reads it, your call page is built, authors start submitting" />
        <div className="lf-vig" aria-hidden="true" />
        <div className="lf-capbox">
          {CAPTIONS.map(([a, b], i) => (
            <div key={a} className={`lf-cap${i === 0 ? " on" : ""}`}><h2>{a}<br /><em>{b}</em></h2></div>
          ))}
        </div>
        <div className="lf-cnt" id="lf-cnt"><b>22</b><span>SUBMISSIONS</span></div>
        <div className="lf-stamp" id="lf-stamp">CALL IS LIVE ✓</div>
        <div className="lf-barw"><i id="lf-bar" /></div>
        <div className="lf-steps">
          {LABELS.map((l, i) => (<button key={l} type="button" onClick={() => api.current.jump(i)}><i>{i + 1}</i>{l}</button>))}
        </div>
      </div>
    </section>
  );
}
