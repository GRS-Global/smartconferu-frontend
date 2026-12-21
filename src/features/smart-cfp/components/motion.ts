"use client";

import { useEffect, useRef, useSyncExternalStore, type PointerEvent, type RefObject } from "react";

const QUERY = "(prefers-reduced-motion: reduce)";
function subscribe(cb: () => void) {
  const mq = window.matchMedia(QUERY);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

/** True while the visitor has asked their system for less motion (updates live; false while prerendering). */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches, () => false);
}

/** A card that leans toward the pointer in 3D. Put both handlers on the element; they set --rx / --ry (tilt) and --gx / --gy (where the
 *  glare sits) straight on it, so moving the mouse never re-renders React. Touch and "reduce motion" get no tilt. */
export function useTilt<T extends HTMLElement>(max = 7) {
  const frame = useRef(0);
  const reduce = useReducedMotion();
  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  const onPointerMove = (e: PointerEvent<T>) => {
    const el = e.currentTarget;
    if (reduce || e.pointerType !== "mouse") return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      el.style.setProperty("--ry", `${((x - 0.5) * max * 2).toFixed(2)}deg`);
      el.style.setProperty("--rx", `${((0.5 - y) * max * 2).toFixed(2)}deg`);
      el.style.setProperty("--gx", `${(x * 100).toFixed(1)}%`);
      el.style.setProperty("--gy", `${(y * 100).toFixed(1)}%`);
    });
  };
  const onPointerLeave = (e: PointerEvent<T>) => {
    const el = e.currentTarget;
    cancelAnimationFrame(frame.current);
    el.style.setProperty("--rx", "0deg");
    el.style.setProperty("--ry", "0deg");
  };
  return { onPointerMove, onPointerLeave };
}

/** Elements marked data-rise inside `root` fade up as they scroll into view. Content is only hidden once this has run (class sc-js on the
 *  root), so it never stays invisible. Pass what changes the content as `key` so new elements are watched too. */
export function useRise(root: RefObject<HTMLElement | null>, key: unknown) {
  useEffect(() => {
    const el = root.current;
    if (!el || typeof IntersectionObserver === "undefined") return undefined;
    el.classList.add("sc-js");
    const seen = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) { e.target.classList.add("sc-in"); seen.unobserve(e.target); }
    }, { rootMargin: "0px 0px -6% 0px", threshold: 0.06 });
    el.querySelectorAll("[data-rise]:not(.sc-in)").forEach((n) => seen.observe(n));
    return () => seen.disconnect();
  }, [root, key]);
}
