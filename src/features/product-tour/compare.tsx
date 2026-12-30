"use client";
import { useMemo, useState } from "react";
import { ArrowLeftRight } from "lucide-react";
import { CATEGORIES, MODULES, ROLE_LABEL } from "./data";
import { JOURNEYS } from "./data/core";
import type { RoleId, TourModule } from "./data/types";
import { SectionHead } from "./sections";

const ROLES = JOURNEYS.map((j) => j.role);

function Group({ list, onOpen }: { list: TourModule[]; onOpen: (id: string) => void }) {
  if (list.length === 0) return <p className="cmp-none">Nothing here.</p>;
  return (
    <>{CATEGORIES.map((c) => {
      const l = list.filter((m) => m.category === c.id);
      if (!l.length) return null;
      return (
        <div key={c.id} className="cmp-grp">
          <h5 style={{ "--cat": c.color } as React.CSSProperties}>{c.label}</h5>
          <div className="cmp-list">{l.map((m) => (
            <button key={m.id} onClick={() => onOpen(m.id)}>{m.name}{m.status !== "live" && <i title={m.statusNote ?? m.status}>{m.status === "off" || m.status === "soon" ? "off" : m.status}</i>}</button>
          ))}</div>
        </div>
      );
    })}</>
  );
}

/** Two roles side by side: what only the first can use, what both use, what only the second can use. Taken from each module's own role list. */
export function Compare({ onOpen }: { onOpen: (id: string) => void }) {
  const [a, setA] = useState<RoleId>("chair");
  const [b, setB] = useState<RoleId>("author");
  const { onlyA, both, onlyB } = useMemo(() => ({
    onlyA: MODULES.filter((m) => m.roles.includes(a) && !m.roles.includes(b)),
    both: MODULES.filter((m) => m.roles.includes(a) && m.roles.includes(b)),
    onlyB: MODULES.filter((m) => !m.roles.includes(a) && m.roles.includes(b)),
  }), [a, b]);
  const pickA = (e: React.ChangeEvent<HTMLSelectElement>) => { const r = e.target.value as RoleId; if (r === b) setB(a); setA(r); };
  const pickB = (e: React.ChangeEvent<HTMLSelectElement>) => { const r = e.target.value as RoleId; if (r === a) setA(b); setB(r); };
  return (
    <section id="compare" className="sec"><div className="wrap">
      <SectionHead eyebrow="Compare roles" title="What one role can do that another cannot" lead="Choose any two roles. The lists come from who each module is built for. Open a module to see exactly what it does." />
      <div className="cmp-pick">
        <label>Role 1<select value={a} onChange={pickA}>{ROLES.map((r) => <option key={r} value={r} disabled={r === b}>{ROLE_LABEL[r]}</option>)}</select></label>
        <button className="cmp-swap" onClick={() => { setA(b); setB(a); }} aria-label="Swap the two roles"><ArrowLeftRight size={16} /></button>
        <label>Role 2<select value={b} onChange={pickB}>{ROLES.map((r) => <option key={r} value={r} disabled={r === a}>{ROLE_LABEL[r]}</option>)}</select></label>
      </div>
      <p className="cmp-sum" aria-live="polite"><b>{ROLE_LABEL[a]}</b> has <b>{onlyA.length}</b> module{onlyA.length === 1 ? "" : "s"} that {ROLE_LABEL[b]} does not. They share <b>{both.length}</b>. {ROLE_LABEL[b]} has <b>{onlyB.length}</b> that {ROLE_LABEL[a]} does not.</p>
      <div className="cmp" key={`${a}-${b}`}>
        <div className="cmp-col a"><h4>Only {ROLE_LABEL[a]} <span>{onlyA.length}</span></h4><Group list={onlyA} onOpen={onOpen} /></div>
        <div className="cmp-col"><h4>Both <span>{both.length}</span></h4><Group list={both} onOpen={onOpen} /></div>
        <div className="cmp-col b"><h4>Only {ROLE_LABEL[b]} <span>{onlyB.length}</span></h4><Group list={onlyB} onOpen={onOpen} /></div>
      </div>
      <p className="cmp-foot">Author is not a stored role: it comes from the papers a person is attached to. Chair includes track chairs. Small tags show modules that are partly available, a preview or switched off.</p>
    </div></section>
  );
}
