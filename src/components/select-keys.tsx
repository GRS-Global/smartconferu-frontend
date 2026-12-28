"use client";

import { useEffect } from "react";

/** While a dropdown's list is open (styles/select.css), its keys are its own: Escape closes the list, not the window around it, and the arrows don't move a
 *  tour behind it. The browser's old list kept its keys to itself; the new one passes them on to the page. The list itself still gets them. */
export function SelectKeys() {
  useEffect(() => {
    if (!CSS.supports("appearance", "base-select")) return;
    const own = (e: KeyboardEvent) => { if ((e.target as Element | null)?.closest?.("select:open")) e.stopImmediatePropagation(); };
    window.addEventListener("keydown", own, true);
    return () => window.removeEventListener("keydown", own, true);
  }, []);
  return null;
}
