"use client";
import { useEffect, useState } from "react";
import { Menu, Search, X } from "lucide-react";
import { ROLE_LABEL } from "./data";
import type { RoleId } from "./data/types";

export const SECTIONS = [
  { id: "overview", label: "Overview" },
  { id: "journeys", label: "Roles" },
  { id: "compare", label: "Compare" },
  { id: "workflow", label: "Workflow" },
  { id: "modules", label: "Modules" },
  { id: "relations", label: "Connections" },
  { id: "architecture", label: "Architecture" },
];

export function TourNav({ role, onClearRole, onSearch }: { role: RoleId | null; onClearRole: () => void; onSearch: () => void }) {
  const [active, setActive] = useState("overview");
  const [p, setP] = useState(0);
  const [menu, setMenu] = useState(false);
  useEffect(() => {
    const onScroll = () => {
      const h = document.documentElement;
      setP(Math.min(100, (h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight)) * 100));
      let cur = "";
      for (const s of SECTIONS) { const el = document.getElementById(s.id); if (el && el.getBoundingClientRect().top < window.innerHeight * 0.35) cur = s.id; }
      setActive(cur);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => { if (!menu) return; const k = (e: KeyboardEvent) => { if (e.key === "Escape") setMenu(false); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [menu]);
  const go = (id: string) => (e: React.MouseEvent) => { e.preventDefault(); setMenu(false); document.getElementById(id)?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); };
  const isMac = typeof navigator !== "undefined" && /Mac/i.test(navigator.platform);
  return (
    <header className="nav">
      <div className="wrap">
        <a href="#top" className="brand" onClick={(e) => { e.preventDefault(); setMenu(false); window.scrollTo({ top: 0, behavior: "smooth" }); }}><i /><span>Smartconferu · Product tour</span></a>
        <nav className="navlinks" aria-label="Sections">
          {SECTIONS.map((s) => <a key={s.id} href={`#${s.id}`} className={active === s.id ? "on" : ""} aria-current={active === s.id ? "true" : undefined} onClick={go(s.id)}>{s.label}</a>)}
        </nav>
        {role && <button className="viewas" onClick={onClearRole} title="Show everyone">As {ROLE_LABEL[role]} <X size={12} aria-hidden="true" /></button>}
        <button className="navsearch" onClick={() => { setMenu(false); onSearch(); }} aria-label="Search the tour"><Search size={15} aria-hidden="true" /><span>Search</span><kbd>{isMac ? "⌘K" : "Ctrl K"}</kbd></button>
        <button className="burger" aria-label={menu ? "Close menu" : "Open menu"} aria-expanded={menu} onClick={() => setMenu((m) => !m)}>{menu ? <X size={20} /> : <Menu size={20} />}</button>
      </div>
      {menu && (
        <div className="mpanel" role="menu">
          {SECTIONS.map((s, i) => <a key={s.id} role="menuitem" href={`#${s.id}`} className={active === s.id ? "on" : ""} style={{ "--i": i } as React.CSSProperties} onClick={go(s.id)}>{s.label}</a>)}
          <button className="mpanel-search" onClick={() => { setMenu(false); onSearch(); }}><Search size={16} aria-hidden="true" /> Search the tour</button>
        </div>
      )}
      <div className="navbar" style={{ "--p": `${p}%` } as React.CSSProperties} />
    </header>
  );
}
