"use client";

import { useEffect, useRef } from "react";

/** Text the app may cut with "…": titles (.cut in globals.css) and anything on one or a few lines (Tailwind's truncate / line-clamp). */
const CUTTABLE = ".cut, .truncate, [class*='line-clamp-']";
const isCut = (el: HTMLElement) => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 2;

/** Rest the mouse on (or tab to) text that is cut with "…" and the full text shows in a small box; text that fits shows nothing. One box for the whole
 *  app, in the browser's top layer, so a table's scrolling or a dialog never hides it. Used once, in the root layout. On touch screens, where there is no
 *  hover, `.cut` text wraps instead of being cut. */
export function FullText() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = ref.current;
    if (!box?.showPopover) return;
    let on: HTMLElement | null = null;
    let own: { el: Element; title: string } | null = null; // a browser tooltip with the same text, put aside while ours shows
    let timer: ReturnType<typeof setTimeout> | undefined;
    const hide = () => {
      clearTimeout(timer); on = null;
      if (own) { if (!own.el.hasAttribute("title")) own.el.setAttribute("title", own.title); own = null; }
      if (box.matches(":popover-open")) box.hidePopover();
    };
    const show = (el: HTMLElement, text: string) => {
      if (!el.isConnected) { hide(); return; }
      box.textContent = text;
      box.showPopover();
      const r = el.getBoundingClientRect(); const b = box.getBoundingClientRect();
      box.style.left = `${Math.max(8, Math.min(r.left, window.innerWidth - b.width - 8))}px`;
      box.style.top = `${r.bottom + 6 + b.height > window.innerHeight - 8 ? Math.max(8, r.top - b.height - 6) : r.bottom + 6}px`;
    };
    const enter = (target: EventTarget | null, focus: boolean) => {
      const t = target instanceof Element ? target : null;
      const el = t?.closest<HTMLElement>(CUTTABLE) ?? (focus ? t?.querySelector<HTMLElement>(CUTTABLE) ?? null : null);
      if (el === on) return;
      hide();
      if (!el || el.closest("select, [contenteditable=true]") || !isCut(el)) return;
      const text = (el.innerText || el.textContent || "").trim();
      const titled = el.closest("[title]"); const title = titled?.getAttribute("title") ?? "";
      if (!text || (title && title.trim() !== text)) return; // it has a tooltip of its own that says something else
      on = el;
      if (titled) { own = { el: titled, title }; titled.removeAttribute("title"); }
      timer = setTimeout(() => show(el, text), 200);
    };
    const over = (e: PointerEvent) => { if (e.pointerType === "mouse") enter(e.target, false); };
    const focusin = (e: FocusEvent) => { if (e.target instanceof Element && e.target.matches("a:focus-visible, button:focus-visible")) enter(e.target, true); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") hide(); };
    document.addEventListener("pointerover", over); document.documentElement.addEventListener("pointerleave", hide);
    document.addEventListener("focusin", focusin); document.addEventListener("focusout", hide);
    document.addEventListener("pointerdown", hide, true); window.addEventListener("scroll", hide, true); window.addEventListener("keydown", key, true);
    return () => {
      hide();
      document.removeEventListener("pointerover", over); document.documentElement.removeEventListener("pointerleave", hide);
      document.removeEventListener("focusin", focusin); document.removeEventListener("focusout", hide);
      document.removeEventListener("pointerdown", hide, true); window.removeEventListener("scroll", hide, true); window.removeEventListener("keydown", key, true);
    };
  }, []);
  // The text is already in the page for screen readers, so the box is only for the eye.
  return <div ref={ref} popover="manual" aria-hidden="true" className="full-text" />;
}
