"use client";
import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { CATEGORIES, MODULES, MODULE_BY_ID, ROLE_LABEL, STATUS_LABEL, type CategoryId, type ModuleStatus } from "./data";
import { JOURNEYS } from "./data/core";
import { G } from "./glossary";
import { TourIcon } from "./icons";
import { StatusChip } from "./module-parts";
import type { RoleId } from "./data/types";
import { useReveal } from "./use-reveal";

const STATUSES: ModuleStatus[] = ["live", "partial", "preview", "off", "soon"];

export function Explorer({ role, onRole, onOpen, recent, onClearRecent }: { role: RoleId | null; onRole: (r: RoleId | null) => void; onOpen: (id: string) => void; recent: string[]; onClearRecent: () => void }) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<CategoryId | "all">("all");
  const [status, setStatus] = useState<ModuleStatus | "all">("all");
  const [start, setStart] = useState(false);
  const [ref, seen] = useReveal<HTMLDivElement>(0.05);
  const startIds = useMemo(() => new Set(role ? (JOURNEYS.find((j) => j.role === role)?.steps.map((s) => s.module).filter(Boolean) as string[]) : []), [role]);
  const base = useMemo(() => MODULES.filter((m) => (!role || m.roles.includes(role)) && (status === "all" || m.status === status) && (!start || startIds.has(m.id))), [role, status, start, startIds]);
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return base.filter((m) => (cat === "all" || m.category === cat) && (!t || `${m.name} ${m.summary} ${m.features.join(" ")}`.toLowerCase().includes(t)));
  }, [q, cat, base]);
  const statusCount = (st: ModuleStatus) => MODULES.filter((m) => (!role || m.roles.includes(role)) && m.status === st).length;
  const roleTotal = MODULES.filter((m) => !role || m.roles.includes(role)).length;
  const countOf = (c: CategoryId) => base.filter((m) => m.category === c).length;
  const dirty = Boolean(role) || status !== "all" || cat !== "all" || q !== "" || start;
  const clear = () => { onRole(null); setStatus("all"); setCat("all"); setQ(""); setStart(false); };
  return (
    <div ref={ref}>
      {recent.length > 0 && (
        <div className="recent"><span className="flabel">Recently viewed</span>
          {recent.map((id) => MODULE_BY_ID[id] && <button key={id} onClick={() => onOpen(id)}>{MODULE_BY_ID[id].name}</button>)}
          <button className="clearf" onClick={onClearRecent}>Clear</button>
        </div>
      )}
      <div className="ex-bar">
        <label className="search"><Search size={18} aria-hidden="true" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${MODULES.length} modules`} aria-label="Search modules" /></label>
      </div>
      <div className="fgroup"><span className="flabel">For</span>
        <div className="tabs" role="group" aria-label="Filter by role">
          <button className={`tab ${!role ? "on" : ""}`} aria-pressed={!role} onClick={() => onRole(null)}>Everyone</button>
          {JOURNEYS.map((j) => <button key={j.role} className={`tab ${role === j.role ? "on" : ""}`} aria-pressed={role === j.role} onClick={() => onRole(j.role)}>{ROLE_LABEL[j.role]}</button>)}
        </div>
      </div>
      <div className="fgroup"><span className="flabel">Status</span>
        <div className="tabs" role="group" aria-label="Filter by status">
          <button className={`tab sm ${status === "all" ? "on" : ""}`} aria-pressed={status === "all"} onClick={() => setStatus("all")}>Any ({roleTotal})</button>
          {STATUSES.map((s) => <button key={s} className={`tab sm ${status === s ? "on" : ""}`} aria-pressed={status === s} onClick={() => setStatus(s)}>{STATUS_LABEL[s]} ({statusCount(s)})</button>)}
        </div>
      </div>
      <div className="fgroup"><span className="flabel">Area</span>
        <div className="tabs" role="tablist" aria-label="Module categories">
          <button role="tab" aria-selected={cat === "all"} className={`tab sm ${cat === "all" ? "on" : ""}`} onClick={() => setCat("all")}>All ({base.length})</button>
          {CATEGORIES.filter((c) => countOf(c.id) > 0).map((c) => <button key={c.id} role="tab" aria-selected={cat === c.id} className={`tab sm ${cat === c.id ? "on" : ""}`} onClick={() => setCat(c.id)}>{c.label} ({countOf(c.id)})</button>)}
        </div>
      </div>
      <div className="ex-meta">
        <span aria-live="polite">Showing <b>{list.length}</b> of {MODULES.length} modules{role ? ` for ${ROLE_LABEL[role]}` : ""}</span>
        {role && startIds.size > 0 && <label className="startchk"><input type="checkbox" checked={start} onChange={(e) => setStart(e.target.checked)} /> Start here only ({startIds.size})</label>}
        {dirty && <button className="clearf" onClick={clear}>Clear filters</button>}
      </div>
      {list.length === 0 ? <div className="none">No module matches these filters. <button className="clearf" onClick={clear}>Clear filters</button></div> : (
        <div className="mods" key={`${role}|${status}|${cat}|${q}|${start}`}>
          {list.map((m, i) => (
            <button key={m.id} className={`mod glow ${seen ? "rise" : "pre"}`} style={{ "--i": Math.min(i, 12), "--cat": CATEGORIES.find((c) => c.id === m.category)?.color } as React.CSSProperties} onClick={() => onOpen(m.id)}>
                            <span className="mod-top"><span className="ico"><TourIcon name={m.icon} size={20} /></span><h3>{m.name}</h3></span>
              <p><G focus={false}>{m.summary}</G></p>
              <span className="mod-foot">
                {startIds.has(m.id) && <span className="startbadge">Start here</span>}
                <StatusChip status={m.status} />
                {m.roles.slice(0, 3).map((r) => <span key={r} className="chip grey">{ROLE_LABEL[r]}</span>)}
                {m.roles.length > 3 && <span className="chip grey">+{m.roles.length - 3}</span>}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
