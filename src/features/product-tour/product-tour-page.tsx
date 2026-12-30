"use client";
import { useCallback, useEffect, useState } from "react";
import { MODULES, MODULE_BY_ID } from "./data";
import { LIFECYCLE, JOURNEYS } from "./data/core";
import type { RoleId } from "./data/types";
import { Compare } from "./compare";
import { Explorer } from "./explorer";
import { GlossaryLayer } from "./glossary";
import { Hero } from "./hero";
import { Relations } from "./journey";
import { ModuleDrawer } from "./module-drawer";
import { TourNav } from "./nav";
import { RoleChooser } from "./role-chooser";
import { SearchPalette } from "./search-palette";
import { SideDots } from "./side-dots";
import { ThemeSwitcher, THEMES, type ThemeId } from "./theme-switcher";
import { SectionHead, Overview, Journeys, Workflow, Architecture } from "./sections";
import "./product-tour.css";

const RECENT_KEY = "pt-recent";
const smooth = () => (window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");

/** Public, read-only product walkthrough. Own data only: nothing here talks to the app's backend or database. */
export function ProductTourPage() {
  const [open, setOpen] = useState<string | null>(null);
  const [role, setRole] = useState<RoleId | null>(null);
  const [step, setStep] = useState(0);
  const [search, setSearch] = useState(false);
  const [recent, setRecent] = useState<string[]>([]);
  const [theme, setTheme] = useState<ThemeId>("aurora");
  useEffect(() => {
    const id = requestAnimationFrame(() => { const t = localStorage.getItem("pt-theme"); if (THEMES.some((x) => x.id === t)) setTheme(t as ThemeId); });
    return () => cancelAnimationFrame(id);
  }, []);
  const pickTheme = useCallback((t: ThemeId) => { setTheme(t); try { localStorage.setItem("pt-theme", t); } catch {} }, []);
  const show = useCallback((id: string) => { if (MODULE_BY_ID[id]) { setOpen(id); history.replaceState(null, "", `#m=${id}`); } }, []);
  const close = useCallback(() => { setOpen(null); history.replaceState(null, "", location.pathname); }, []);
  useEffect(() => {
    const fromHash = () => { const m = /#m=([\w-]+)/.exec(location.hash); setOpen(m && MODULE_BY_ID[m[1]] ? m[1] : null); };
    const id = requestAnimationFrame(fromHash);
    window.addEventListener("hashchange", fromHash);
    return () => { cancelAnimationFrame(id); window.removeEventListener("hashchange", fromHash); };
  }, []);
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      try { const v = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]"); if (Array.isArray(v)) setRecent(v.filter((x) => typeof x === "string" && MODULE_BY_ID[x]).slice(0, 6)); } catch { /* private mode */ }
    });
    return () => cancelAnimationFrame(id);
  }, []);
  useEffect(() => {
    if (!open) return;
    const id = requestAnimationFrame(() => setRecent((r) => {
      const n = [open, ...r.filter((x) => x !== open)].slice(0, 6);
      try { localStorage.setItem(RECENT_KEY, JSON.stringify(n)); } catch { /* private mode */ }
      return n;
    }));
    return () => cancelAnimationFrame(id);
  }, [open]);
  const clearRecent = useCallback(() => { setRecent([]); try { localStorage.removeItem(RECENT_KEY); } catch { /* private mode */ } }, []);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const typing = t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable);
      if ((e.key === "k" || e.key === "K") && (e.ctrlKey || e.metaKey)) { e.preventDefault(); setSearch((s) => !s); }
      else if (e.key === "/" && !typing) { e.preventDefault(); setSearch(true); }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);
  const glow = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>(".glow");
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${e.clientX - r.left}px`);
    el.style.setProperty("--my", `${e.clientY - r.top}px`);
  }, []);
  const pick = useCallback((r: RoleId) => { setRole(r); setTimeout(() => document.getElementById("journeys")?.scrollIntoView({ behavior: smooth() }), 80); }, []);
  const journeyRole = role ?? JOURNEYS[1].role;
  return (
    <div className="pt" data-theme={theme} onPointerMove={glow}>
      <TourNav role={role} onClearRole={() => setRole(null)} onSearch={() => setSearch(true)} />
      <Hero moduleCount={MODULES.length} roleCount={JOURNEYS.length} stepCount={LIFECYCLE.length} onExplore={() => document.getElementById("modules")?.scrollIntoView({ behavior: smooth() })} />
      <RoleChooser role={role} onPick={pick} onClear={() => setRole(null)} />
      <Overview />
      <Journeys role={journeyRole} onRole={setRole} onOpen={show} />
      <Compare onOpen={show} />
      <Workflow step={step} onStep={setStep} onOpen={show} />
      <section id="modules" className="sec"><div className="wrap">
        <SectionHead eyebrow="Complete module explorer" title="Every module, in plain words" lead="Filter by role, status or area, or search. Open a module to see who uses it, how it works step by step and what it connects to." />
        <Explorer role={role} onRole={setRole} onOpen={show} recent={recent} onClearRecent={clearRecent} />
      </div></section>
      <Relations onOpen={show} />
      <Architecture />
      <footer className="foot"><div className="wrap">Smartconferu product tour. Built from the application&apos;s own source. Items marked switched off, preview or coming soon are not live.</div></footer>
      <SearchPalette open={search} onClose={() => setSearch(false)} onModule={show} onRole={pick} onStep={setStep} />
      <SideDots />
      <ThemeSwitcher theme={theme} onTheme={pickTheme} />
      <GlossaryLayer />
      {open && <ModuleDrawer id={open} onOpen={show} onClose={close} />}
    </div>
  );
}
