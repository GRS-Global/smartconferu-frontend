"use client";
import { useEffect, useRef } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { CATEGORIES, MODULES, MODULE_BY_ID, ROLE_LABEL, linksOf } from "./data";
import { G } from "./glossary";
import { TourIcon } from "./icons";
import { StatusChip } from "./module-parts";

export function ModuleDrawer({ id, onOpen, onClose }: { id: string; onOpen: (id: string) => void; onClose: () => void }) {
  const m = MODULE_BY_ID[id];
  const closeRef = useRef<HTMLButtonElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    closeRef.current?.focus();
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", key);
    const prev = document.body.style.overflow; document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", key); document.body.style.overflow = prev; };
  }, [onClose]);
  useEffect(() => { bodyRef.current?.parentElement?.scrollTo({ top: 0 }); }, [id]);
  if (!m) return null;
  const cat = CATEGORIES.find((c) => c.id === m.category);
  const same = MODULES.filter((x) => x.category === m.category);
  const at = same.findIndex((x) => x.id === m.id);
  const prev = same[(at - 1 + same.length) % same.length], next = same[(at + 1) % same.length];
  const rel = linksOf(m.id);
  return (
    <>
      <div className="pt-dim" onClick={onClose} />
      <aside className="pt-drawer" role="dialog" aria-modal="true" aria-label={m.name}>
        <div className="dh">
          <div className="crumbs"><button onClick={onClose}>Modules</button><span>/</span><span>{cat?.label}</span><span>/</span><b>{m.name}</b></div>
          <button ref={closeRef} className="x" onClick={onClose} aria-label="Close">×</button>
        </div>
        <div className="db" ref={bodyRef} key={m.id}>
          <div>
            <div style={{ display: "flex", gap: ".6rem", alignItems: "center", flexWrap: "wrap", marginBottom: ".9rem" }}>
              <span className="hd-ico"><TourIcon name={m.icon} size={22} /></span>
              <StatusChip status={m.status} />
            </div>
            <h2>{m.name}</h2>
            <p className="sub"><G>{m.summary}</G></p>
          </div>
          {m.status !== "live" && m.statusNote && <div className="note"><b>{m.status === "preview" ? "Design preview. " : m.status === "off" ? "Switched off. " : m.status === "soon" ? "Coming soon. " : "Good to know. "}</b><G>{m.statusNote}</G></div>}
          <div className="box"><h4>What is it and why use it</h4><p><G>{m.purpose}</G></p></div>
          <div className="box"><h4>Who can use it</h4><div className="chips">{m.roles.map((r) => <span key={r} className="chip teal">{ROLE_LABEL[r]}</span>)}</div></div>
          <div className="box"><h4>What you can do</h4><ul className="fl">{m.features.map((f) => <li key={f}><span><G>{f}</G></span></li>)}</ul></div>
          <div className="box"><h4>Step by step</h4><ol className="st">{m.steps.map((s, i) => <li key={s} style={{ "--i": i } as React.CSSProperties}><span><G>{s}</G></span></li>)}</ol></div>
          <div className="box"><h4>What happens next</h4><p><G>{m.after}</G></p></div>
          {rel.length > 0 && <div><h4>Connected modules</h4><div className="chips">{rel.map((r) => <button key={r.id} onClick={() => onOpen(r.id)}>{r.name}</button>)}</div></div>}
          {m.routes && m.routes.length > 0 && <div><h4>Where it lives in the app</h4><div className="chips" style={{ gap: ".4rem" }}>{m.routes.map((r) => <code key={r}>{r}</code>)}</div></div>}
          <div className="nav2">
            <button className="btn dark" style={{ height: "2.5rem", borderRadius: ".75rem", padding: "0 1rem", border: 0, display: "inline-flex", alignItems: "center", gap: ".4rem", background: "var(--c-0B1B2B)", color: "#fff", fontWeight: 700, cursor: "pointer" }} onClick={() => onOpen(prev.id)}><ArrowLeft size={16} /> {prev.name}</button>
            <button className="btn dark" style={{ height: "2.5rem", borderRadius: ".75rem", padding: "0 1rem", border: 0, display: "inline-flex", alignItems: "center", gap: ".4rem", background: "var(--c-0B1B2B)", color: "#fff", fontWeight: 700, cursor: "pointer" }} onClick={() => onOpen(next.id)}>{next.name} <ArrowRight size={16} /></button>
          </div>
        </div>
      </aside>
    </>
  );
}
