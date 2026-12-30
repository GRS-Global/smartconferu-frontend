"use client";

import { useEffect, useState, type RefObject } from "react";

/* Scroll + mouse depth for the /smart-cfp landing (no libraries, CSS 3D only).
   - The hero tips back into the screen as you scroll past it, and the directory and the closing band tip forward into view.
   - The mouse moves the hero in layers (--mx / --my from -1 to 1), so the headline, the search, the globe and the cubes sit at different depths.
   Desktop with a mouse only; off with reduced motion, touch and small screens. Transforms are cleared at rest, so nothing stays
   inside a transformed box (sticky sidebars and fixed drawers work as before). */

const QUERY = "(min-width: 960px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)";
const clamp = (n: number) => Math.min(1, Math.max(0, n));

export function useDepth3d(root: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const host = root.current;
    if (!host || !window.matchMedia(QUERY).matches) return undefined;
    const hero = host.querySelector<HTMLElement>(".lh");
    const enters = Array.from(host.querySelectorAll<HTMLElement>(".sh"));
    const fin = host.querySelector<HTMLElement>(".fin"), finCard = fin?.querySelector<HTMLElement>(".fin-card");
    let raf = 0, mx = 0, my = 0, cx = 0, cy = 0;

    const scroll = () => {
      const vh = window.innerHeight;
      if (hero) {
        const r = hero.getBoundingClientRect();
        const p = clamp(-r.top / (r.height * 0.9));
        hero.style.transformOrigin = "50% 100%";
        hero.style.transform = p > 0.002 ? `perspective(1400px) translateZ(${-p * 160}px) rotateX(${p * 9}deg) scale(${1 - p * 0.04})` : "";
        hero.style.opacity = p > 0.002 ? String(1 - p * 0.5) : "";
      }
      for (const el of enters) {
        const r = el.getBoundingClientRect();
        const p = clamp((r.top - vh * 0.28) / (vh * 0.62));
        el.style.transformOrigin = "50% 0";
        el.style.transform = p > 0.002 ? `perspective(1400px) translateZ(${-p * 140}px) rotateX(${-p * 11}deg) scale(${1 - p * 0.05})` : "";
        el.style.opacity = p > 0.002 ? String(1 - p * 0.45) : "";
      }
    };

    /* Portal: the closing card opens as a circle that grows from its centre while it scrolls into view. */
    const portal = () => {
      if (!fin || !finCard) return;
      const r = finCard.getBoundingClientRect(), vh = window.innerHeight;
      const p = clamp((vh * 0.98 - r.top) / (vh * 0.6)), e = 1 - (1 - p) ** 3;
      if (p >= 1) { fin.classList.remove("portal"); return; }
      fin.classList.add("portal");
      fin.style.setProperty("--r", `${(e * Math.hypot(r.width, r.height) * 0.52).toFixed(1)}px`);
      fin.style.setProperty("--rk", (1 - e).toFixed(3));
    };

    const loop = () => {
      cx += (mx - cx) * 0.08; cy += (my - cy) * 0.08;
      if (hero) { hero.style.setProperty("--mx", cx.toFixed(3)); hero.style.setProperty("--my", cy.toFixed(3)); }
      raf = Math.abs(mx - cx) + Math.abs(my - cy) > 0.002 ? requestAnimationFrame(loop) : 0;
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      mx = (e.clientX / window.innerWidth) * 2 - 1; my = (e.clientY / window.innerHeight) * 2 - 1;
      if (!raf) raf = requestAnimationFrame(loop);
    };
    let ticking = false;
    const both = () => { scroll(); portal(); };
    const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { ticking = false; both(); }); } };

    both();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    window.addEventListener("pointermove", move, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      window.removeEventListener("pointermove", move);
      cancelAnimationFrame(raf);
      fin?.classList.remove("portal");
      for (const el of [hero, ...enters]) if (el) { el.style.transform = ""; el.style.opacity = ""; el.style.transformOrigin = ""; }
    };
  }, [root]);
}

const CELLS = (() => {
  // 3 x 2 cells, each cut into two triangles; points are in percent of the cube.
  const out: { clip: string; cx: number; cy: number }[] = [];
  for (let y = 0; y < 2; y++) for (let x = 0; x < 3; x++) {
    const x0 = x * 33.4, x1 = x0 + 33.4, y0 = y * 50, y1 = y0 + 50;
    const a = [[x0, y0], [x1, y0], [x1, y1]], b = [[x0, y0], [x1, y1], [x0, y1]];
    for (const t of [a, b]) out.push({ clip: `polygon(${t.map((p) => `${p[0]}% ${p[1]}%`).join(",")})`, cx: (t[0][0] + t[1][0] + t[2][0]) / 3 - 50, cy: (t[0][1] + t[1][1] + t[2][1]) / 3 - 50 });
  }
  return out;
})();

/** Glass cubes that turn slowly behind and beside the hero. Click one and it shatters into glass shards, then grows back. */
export function HeroCubes() {
  const [broken, setBroken] = useState<Record<number, number>>({});
  const smash = (n: number) => {
    if (broken[n]) return;
    setBroken((b) => ({ ...b, [n]: Date.now() }));
    window.setTimeout(() => setBroken((b) => { const c = { ...b }; delete c[n]; return c; }), 3200);
  };
  return (
    <div className="lh-cubes" aria-hidden="true">
      {[1, 2, 3, 4].map((n) => (
        <div key={n} className={`lh-cube c${n}${broken[n] ? " smashed" : ""}`} onPointerDown={() => smash(n)}>
          <div className="lh-cube-in">{["f", "b", "r", "l", "t", "u"].map((f) => <i key={f} className={f} />)}</div>
          {broken[n] ? <div className="lh-shards">{CELLS.map((c, k) => (
            <i key={k} style={{ clipPath: c.clip, ["--sx" as string]: `${c.cx * 9 + (k % 3 - 1) * 60}px`, ["--sy" as string]: `${c.cy * 7 + (k % 2 ? 90 : -40)}px`, ["--sr" as string]: `${(k % 5 - 2) * 70}deg`, animationDelay: `${(k % 4) * 0.03}s` }} />
          ))}</div> : null}
        </div>
      ))}
    </div>
  );
}
