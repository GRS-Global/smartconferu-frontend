"use client";

import { Pointer } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import "./smart-cursor.css";

/* Smartconferu's animated cursor: a dot that sits on the pointer and a ring that glides after it.
   Over something clickable, the dot turns into a small violet hand (so "this is clickable" is as clear as the normal hand cursor) and:
   - on buttons, links and other small targets the ring leaves the pointer and locks onto the element as a frame with corner brackets,
     leaning a little toward the pointer like a magnet; a click sends a ripple out of the frame;
   - on large targets (cards, board rows) the ring opens into a soft violet tint instead.
   Anything marked data-cursor="Word" also shows that word in a small pill ("View", "Open", …); data-cursor-lock="off" turns the frame
   off for an element. In text fields both step aside for the normal text cursor.
   Mouse only (touch screens and pens keep their own cursor); with "reduce motion" nothing glides or leans.
   Shown on the public pages listed below; add a path prefix to show it on more screens. */

const ON_PATHS = ["/smart-cfp"];
const ON_EXACT = ["/", "/login", "/register"];

const TEXT = 'input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="submit"]):not([type="button"]):not([type="color"]):not([type="file"]), textarea, [contenteditable="true"]';
const HOVER = 'a[href], button:not(:disabled), [role="button"], [role="radio"], label, select, summary, [data-cursor]';
/** Targets up to this size get the frame; bigger ones get the tint. */
const LOCK_MAX_W = 460;
const LOCK_MAX_H = 140;
const PAD = 6;

export function SmartCursor() {
  const path = usePathname();
  const on = ON_EXACT.includes(path) || ON_PATHS.some((p) => path === p || path.startsWith(`${p}/`));
  const box = useRef<HTMLDivElement>(null);
  const dot = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const frameEl = useRef<HTMLDivElement>(null);
  const word = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = box.current, d = dot.current, r = ring.current, f = frameEl.current, w = word.current;
    if (!on || !el || !d || !r || !f || !w) return undefined;
    if (!window.matchMedia("(pointer: fine)").matches) return undefined;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const html = document.documentElement;
    html.classList.add("has-smart-cursor");

    let x = -100, y = -100, rx = -100, ry = -100, shown = false, frame = 0;
    let locked: Element | null = null;

    const loop = () => {
      const k = still.matches ? 1 : 0.2;
      rx += (x - rx) * k;
      ry += (y - ry) * k;
      r.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
      frame = Math.abs(x - rx) + Math.abs(y - ry) > 0.1 ? requestAnimationFrame(loop) : 0;
    };
    const kick = () => { if (!frame) frame = requestAnimationFrame(loop); };

    /** Puts the frame around the locked element (leaning toward the pointer). */
    const place = () => {
      if (!locked) return;
      const b = locked.getBoundingClientRect();
      if (!b.width || !b.height) return;
      const lean = still.matches ? 0 : 1;
      const mx = (x - (b.left + b.width / 2)) * 0.08 * lean;
      const my = (y - (b.top + b.height / 2)) * 0.14 * lean;
      const radius = parseFloat(getComputedStyle(locked).borderTopLeftRadius) || 0;
      f.style.transform = `translate3d(${b.left - PAD + mx}px, ${b.top - PAD + my}px, 0)`;
      f.style.width = `${b.width + PAD * 2}px`;
      f.style.height = `${b.height + PAD * 2}px`;
      f.style.borderRadius = `${Math.min(radius > 0 ? radius + PAD : 10, (b.height + PAD * 2) / 2)}px`;
    };

    const lockTo = (t: Element | null) => {
      if (t === locked) return;
      // Coming from nowhere, start the frame on the element without sliding in from its last place.
      if (!locked && t) f.dataset.jump = "true";
      locked = t;
      el.dataset.lock = t ? "true" : "false";
      if (t) {
        place();
        requestAnimationFrame(() => { f.dataset.jump = "false"; });
      }
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") { el.dataset.show = "false"; return; }
      x = e.clientX; y = e.clientY;
      if (!shown) { shown = true; rx = x; ry = y; }
      el.dataset.show = "true";
      d.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      kick();
      const t = e.target instanceof Element ? e.target : null;
      if (t?.closest(TEXT)) { el.dataset.mode = "text"; lockTo(null); return; }
      const target = t?.closest(HOVER) ?? null;
      const label = target?.getAttribute("data-cursor")?.trim();
      if (label) { el.dataset.mode = "label"; w.textContent = label; }
      else el.dataset.mode = target ? "hover" : "default";
      let lockable = false;
      if (target && target.getAttribute("data-cursor-lock") !== "off") {
        const b = target.getBoundingClientRect();
        lockable = b.width > 0 && b.width <= LOCK_MAX_W && b.height <= LOCK_MAX_H;
      }
      lockTo(lockable ? target : null);
      if (lockable) place();
    };
    const onScroll = () => { if (locked) place(); };
    const onDown = () => {
      el.dataset.down = "true";
      if (locked) { f.dataset.ripple = "false"; void f.offsetWidth; f.dataset.ripple = "true"; }
    };
    const onUp = () => { el.dataset.down = "false"; };
    const hide = () => { el.dataset.show = "false"; shown = false; lockTo(null); };
    const onOut = (e: MouseEvent) => { if (!e.relatedTarget) hide(); };

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    window.addEventListener("pointerup", onUp, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true, capture: true });
    document.addEventListener("mouseout", onOut);
    window.addEventListener("blur", hide);
    return () => {
      cancelAnimationFrame(frame);
      html.classList.remove("has-smart-cursor");
      el.dataset.show = "false";
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("scroll", onScroll, { capture: true });
      document.removeEventListener("mouseout", onOut);
      window.removeEventListener("blur", hide);
    };
  }, [on]);

  return (
    <div ref={box} className="smart-cursor" data-show="false" data-mode="default" data-down="false" data-lock="false" aria-hidden="true">
      <div ref={frameEl} className="smart-cursor-frame" data-jump="true" data-ripple="false"><i /><i /><i /><i /></div>
      <div ref={ring} className="smart-cursor-ring"><span className="smart-cursor-lens" /><span ref={word} className="smart-cursor-word" /></div>
      <div ref={dot} className="smart-cursor-dot"><Pointer className="smart-cursor-hand" size="1.375rem" strokeWidth={1.8} /></div>
    </div>
  );
}
