"use client";
import { useEffect, useRef, useState } from "react";
import { Palette, Check } from "lucide-react";

export const THEMES = [
  { id: "aurora", name: "Aurora", sw: ["#06121F", "#22D3EE", "#8B5CF6", "#F472B6"] },
  { id: "plum", name: "Plum", sw: ["#170A2A", "#2DD4BF", "#B05CFF", "#FF8A4C"] },
  { id: "emerald", name: "Emerald & Gold", sw: ["#06201A", "#F2C94C", "#22C58B", "#E8A33D"] },
  { id: "sunset", name: "Sunset", sw: ["#2A0A1C", "#FF8A3D", "#E8408F", "#FFC857"] },
] as const;
export type ThemeId = (typeof THEMES)[number]["id"];

export function ThemeSwitcher({ theme, onTheme }: { theme: ThemeId; onTheme: (t: ThemeId) => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", away); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", esc); };
  }, [open]);
  return (
    <div className="thm" ref={box}>
      {open && (
        <div className="thm-pop" role="radiogroup" aria-label="Colour theme">
          {THEMES.map((t) => (
            <button key={t.id} role="radio" aria-checked={theme === t.id} className={`thm-opt ${theme === t.id ? "on" : ""}`} onClick={() => { onTheme(t.id); setOpen(false); }}>
              <span className="thm-sw">{t.sw.map((c) => <i key={c} style={{ background: c }} />)}</span>
              <span className="thm-name">{t.name}</span>
              {theme === t.id && <Check size={16} />}
            </button>
          ))}
        </div>
      )}
      <button className="thm-btn" aria-expanded={open} aria-label="Change colours" onClick={() => setOpen((o) => !o)}><Palette size={18} /><span>Colours</span></button>
    </div>
  );
}
