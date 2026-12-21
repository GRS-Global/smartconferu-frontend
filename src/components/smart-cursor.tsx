"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import "./smart-cursor.css";

/* Smartconferu's animated cursor: a dot that sits on the pointer and a ring that glides after it. Over links and buttons the ring
   opens into a soft see-through violet tint; over anything marked data-cursor="Word" a small violet pill next to it says that
   word ("View", "Open", …); in text fields both step aside for the normal text cursor; a click squeezes the ring.
   Mouse only (touch screens and pens keep their own cursor), and with "reduce motion" the ring follows without gliding.
   Shown on the public pages listed below; add a path prefix to show it on more screens. */

const ON_PATHS = ["/smart-cfp"];
const ON_EXACT = ["/", "/login", "/register"];

const TEXT = 'input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="submit"]):not([type="button"]):not([type="color"]):not([type="file"]), textarea, [contenteditable="true"]';
const HOVER = 'a[href], button:not(:disabled), [role="button"], label, select, summary, [data-cursor]';

export function SmartCursor() {
  const path = usePathname();
  const on = ON_EXACT.includes(path) || ON_PATHS.some((p) => path === p || path.startsWith(`${p}/`));
  const box = useRef<HTMLDivElement>(null);
  const dot = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const word = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = box.current, d = dot.current, r = ring.current, w = word.current;
    if (!on || !el || !d || !r || !w) return undefined;
    if (!window.matchMedia("(pointer: fine)").matches) return undefined;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const html = document.documentElement;
    html.classList.add("has-smart-cursor");

    let x = -100, y = -100, rx = -100, ry = -100, shown = false, frame = 0;
    const loop = () => {
      const k = still.matches ? 1 : 0.2;
      rx += (x - rx) * k;
      ry += (y - ry) * k;
      r.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
      frame = Math.abs(x - rx) + Math.abs(y - ry) > 0.1 ? requestAnimationFrame(loop) : 0;
    };
    const kick = () => { if (!frame) frame = requestAnimationFrame(loop); };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") { el.dataset.show = "false"; return; }
      x = e.clientX; y = e.clientY;
      if (!shown) { shown = true; rx = x; ry = y; }
      el.dataset.show = "true";
      d.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      kick();
      const t = e.target instanceof Element ? e.target : null;
      if (t?.closest(TEXT)) { el.dataset.mode = "text"; return; }
      const target = t?.closest(HOVER);
      const label = target?.getAttribute("data-cursor")?.trim();
      if (label) { el.dataset.mode = "label"; w.textContent = label; }
      else el.dataset.mode = target ? "hover" : "default";
    };
    const onDown = () => { el.dataset.down = "true"; };
    const onUp = () => { el.dataset.down = "false"; };
    const onOut = (e: MouseEvent) => { if (!e.relatedTarget) { el.dataset.show = "false"; shown = false; } };
    const onBlur = () => { el.dataset.show = "false"; shown = false; };

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    window.addEventListener("pointerup", onUp, { passive: true });
    document.addEventListener("mouseout", onOut);
    window.addEventListener("blur", onBlur);
    return () => {
      cancelAnimationFrame(frame);
      html.classList.remove("has-smart-cursor");
      el.dataset.show = "false";
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      document.removeEventListener("mouseout", onOut);
      window.removeEventListener("blur", onBlur);
    };
  }, [on]);

  return (
    <div ref={box} className="smart-cursor" data-show="false" data-mode="default" data-down="false" aria-hidden="true">
      <div ref={ring} className="smart-cursor-ring"><span className="smart-cursor-lens" /><span ref={word} className="smart-cursor-word" /></div>
      <div ref={dot} className="smart-cursor-dot" />
    </div>
  );
}
