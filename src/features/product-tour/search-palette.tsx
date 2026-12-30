"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Search } from "lucide-react";
import { MODULES } from "./data";
import { JOURNEYS, LIFECYCLE } from "./data/core";
import { SECTIONS } from "./nav";
import type { RoleId } from "./data/types";

type Hit = { key: string; group: "Modules" | "Roles" | "Workflow steps" | "Sections"; title: string; hint: string; run: () => void };

/** Ctrl+K / "/" search over modules, roles, workflow steps and sections. */
export function SearchPalette({ open, onClose, onModule, onRole, onStep }: { open: boolean; onClose: () => void; onModule: (id: string) => void; onRole: (r: RoleId) => void; onStep: (n: number) => void }) {
  const [q, setQ] = useState("");
  const [at, setAt] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => { if (open) { inputRef.current?.focus(); } }, [open]);
  const scroll = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  const hits = useMemo<Hit[]>(() => {
    const t = q.trim().toLowerCase();
    const score = (name: string, extra: string) => { const n = name.toLowerCase(); if (!t) return 1; if (n.startsWith(t)) return 4; if (n.includes(t)) return 3; return extra.toLowerCase().includes(t) ? 1 : 0; };
    const mods: Hit[] = MODULES.map((m) => ({ m, s: score(m.name, `${m.summary} ${m.features.join(" ")}`) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s).slice(0, t ? 8 : 5).map(({ m }) => ({ key: `m-${m.id}`, group: "Modules", title: m.name, hint: m.summary, run: () => onModule(m.id) }));
    const roles: Hit[] = JOURNEYS.filter((j) => score(j.title, j.who) > 0).map((j) => ({ key: `r-${j.role}`, group: "Roles", title: `${j.title} journey`, hint: j.who, run: () => { onRole(j.role); scroll("journeys"); } }));
    const steps: Hit[] = LIFECYCLE.map((l, i) => ({ l, i, s: score(l.title, `${l.text} ${l.tag}`) })).filter((x) => x.s > 0).slice(0, t ? 6 : 3).map(({ l, i }) => ({ key: `s-${l.id}`, group: "Workflow steps", title: `Step ${i + 1}: ${l.title}`, hint: l.text, run: () => { onStep(i); scroll("workflow"); } }));
    const secs: Hit[] = SECTIONS.filter((x) => score(x.label, "") > 0).map((x) => ({ key: `x-${x.id}`, group: "Sections", title: x.label, hint: "Jump to this section", run: () => scroll(x.id) }));
    return [...mods, ...roles, ...steps, ...secs];
  }, [q, onModule, onRole, onStep]);
  const go = (h?: Hit) => { if (!h) return; onClose(); setTimeout(h.run, 60); };
  const move = (d: number) => setAt((a) => Math.max(0, Math.min(hits.length - 1, a + d)));
  useEffect(() => { document.querySelector(".pal-hit.on")?.scrollIntoView({ block: "nearest" }); }, [at]);
  if (!open) return null;
  let last = "";
  return (
    <>
      <div className="pal-dim" onClick={onClose} />
      <div className="pal" role="dialog" aria-modal="true" aria-label="Search the tour"
        onKeyDown={(e) => { if (e.key === "Escape") onClose(); if (e.key === "ArrowDown") { e.preventDefault(); move(1); } if (e.key === "ArrowUp") { e.preventDefault(); move(-1); } if (e.key === "Enter") { e.preventDefault(); go(hits[at]); } }}>
        <div className="pal-in"><Search size={18} aria-hidden="true" /><input ref={inputRef} value={q} onChange={(e) => { setQ(e.target.value); setAt(0); }} placeholder="Search modules, roles, workflow steps…" aria-label="Search" /><kbd>Esc</kbd></div>
        <div className="pal-list" role="listbox">
          {hits.length === 0 && <div className="pal-none">Nothing matches “{q}”.</div>}
          {hits.map((h, i) => {
            const head = h.group !== last ? (last = h.group, <div key={`g-${h.group}`} className="pal-g">{h.group}</div>) : null;
            return <div key={h.key} style={{ display: "contents" }}>{head}<button role="option" aria-selected={i === at} className={`pal-hit ${i === at ? "on" : ""}`} onMouseMove={() => setAt(i)} onClick={() => go(h)}><b>{h.title}</b><span>{h.hint}</span></button></div>;
          })}
        </div>
        <div className="pal-foot"><span><kbd>↑</kbd><kbd>↓</kbd> move</span><span><kbd>Enter</kbd> open</span><span><kbd>Esc</kbd> close</span></div>
      </div>
    </>
  );
}
