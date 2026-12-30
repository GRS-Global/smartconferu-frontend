"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import { Palette } from "lucide-react";

/* Colour switcher of the /smart-cfp landing. The page is drawn with variables (themes.css); a theme moves them by data-theme on the
   page root. The choice is kept in this browser. "Violet (before)" is the first look of the page, without any theme. */

export type CfpTheme = "indigo" | "teal" | "navy" | "forest" | "original" | `p${number}`;
export const DEFAULT_THEME: CfpTheme = "indigo";
const KEY = "sc-theme";
const THEMES: { id: CfpTheme; name: string; note: string; sw: string[] }[] = [
  { id: "indigo", name: "Ink & Indigo", note: "Trusted, academic", sw: ["#4F46E5", "#F59E0B", "#0B1020"] },
  { id: "teal", name: "Ocean Teal", note: "Fresh and global", sw: ["#0F766E", "#F97316", "#06222B"] },
  { id: "navy", name: "Royal Navy & Gold", note: "Premium, formal", sw: ["#1E3A8A", "#D4A017", "#0A1A3A"] },
  { id: "forest", name: "Forest & Sand", note: "Calm, natural", sw: ["#166534", "#C2410C", "#0F2A22"] },
  { id: "original", name: "Violet (before)", note: "The first look", sw: ["#7C3AED", "#D946EF", "#06B6D4"] },
  { id: "p01", name: "Midnight Gold", note: "Luxury brands", sw: ["#1C2541", "#C9A227", "#F5F0E1"] },
  { id: "p02", name: "Coral Reef", note: "Summer, posters", sw: ["#FF6B6B", "#FFE66D", "#2EC4B6"] },
  { id: "p03", name: "Forest Calm", note: "Eco, wellness", sw: ["#1B4332", "#2D6A4F", "#95D5B2"] },
  { id: "p04", name: "Royal Purple", note: "Premium tech", sw: ["#3C096C", "#7B2CBF", "#C77DFF"] },
  { id: "p05", name: "Sunset Glow", note: "Travel, food", sw: ["#9D0208", "#F48C06", "#FFBA08"] },
  { id: "p06", name: "Ocean Breeze", note: "Travel, spa", sw: ["#03045E", "#0077B6", "#00B4D8"] },
  { id: "p07", name: "Rose Blush", note: "Beauty, wedding", sw: ["#590D22", "#C9184A", "#FF8FA3"] },
  { id: "p08", name: "Coffee House", note: "Cafe branding", sw: ["#3E2723", "#6F4E37", "#C8A165"] },
  { id: "p09", name: "Neon Night", note: "Gaming, music", sw: ["#00F5D4", "#F15BB5", "#FEE440"] },
  { id: "p10", name: "Pastel Dream", note: "Kids, soft UI", sw: ["#FFC8DD", "#BDE0FE", "#CDB4DB"] },
  { id: "p11", name: "Earthy Terracotta", note: "Home, decor", sw: ["#7F4F24", "#BC6C25", "#DDA15E"] },
  { id: "p12", name: "Mint Fresh", note: "Health, apps", sw: ["#004B23", "#38B000", "#70E000"] },
  { id: "p13", name: "Berry Sorbet", note: "Fashion, beauty", sw: ["#641220", "#BD1F36", "#F7CAD9"] },
  { id: "p14", name: "Slate Minimal", note: "Corporate, SaaS", sw: ["#212529", "#495057", "#ADB5BD"] },
  { id: "p15", name: "Tropical Punch", note: "Events, fun", sw: ["#FF006E", "#FB5607", "#8338EC"] },
  { id: "p16", name: "Vintage Paper", note: "Retro design", sw: ["#606C38", "#283618", "#DDA15E"] },
  { id: "p17", name: "Ice Blue", note: "Finance, trust", sw: ["#023E8A", "#0096C7", "#90E0EF"] },
  { id: "p18", name: "Cherry Noir", note: "Bold editorial", sw: ["#0B090A", "#A4161A", "#E5383B"] },
  { id: "p19", name: "Lavender Fields", note: "Wellness, spa", sw: ["#5A189A", "#9D4EDD", "#E0AAFF"] },
  { id: "p20", name: "Golden Hour", note: "Photography", sw: ["#582F0E", "#7F4F24", "#E9C46A"] },
];

/** Reads the saved choice once the page is in the browser. */
export function useSavedTheme(set: (t: CfpTheme) => void) {
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      try { const v = localStorage.getItem(KEY) as CfpTheme | null; if (v && THEMES.some((t) => t.id === v)) set(v); } catch { /* private mode */ }
    });
    return () => cancelAnimationFrame(id);
  }, [set]);
}

export function ColorSwitcher({ theme, onTheme }: { theme: CfpTheme; onTheme: (t: CfpTheme) => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return undefined;
    const away = (e: PointerEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", away); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", esc); };
  }, [open]);
  const pick = (id: CfpTheme) => { onTheme(id); try { localStorage.setItem(KEY, id); } catch { /* private mode */ } setOpen(false); };
  return (
    <div className="cs" ref={box}>
      {open ? (
        <div className="cs-pop" role="radiogroup" aria-label="Colour theme">
          <p className="cs-h">Our picks</p>
          {THEMES.map((t, i) => (
            <Fragment key={t.id}>
              {i === 5 ? <p className="cs-h">20 best colour combinations</p> : null}
            <button type="button" role="radio" aria-checked={theme === t.id} className={`cs-opt${theme === t.id ? " on" : ""}`} onClick={() => pick(t.id)}>
              <span className="cs-sw">{t.sw.map((c) => <i key={c} style={{ background: c }} />)}</span>
              <span className="cs-tx"><b>{t.name}</b><small>{t.note}</small></span>
            </button>
            </Fragment>
          ))}
        </div>
      ) : null}
      <button type="button" className="cs-btn" aria-expanded={open} aria-label="Change colours" onClick={() => setOpen((o) => !o)}><Palette size={18} aria-hidden="true" /><span>Colours</span></button>
    </div>
  );
}
