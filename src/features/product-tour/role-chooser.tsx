"use client";
import { MODULES, ROLE_LABEL } from "./data";
import { JOURNEYS } from "./data/core";
import { TourIcon } from "./icons";
import type { IconName, RoleId } from "./data/types";
import { useReveal } from "./use-reveal";

const ICON: Record<RoleId, IconName> = { visitor: "eye", author: "file", reviewer: "star", chair: "clipboard", cfp_manager: "globe", super_admin: "shield" };
const LINE: Record<RoleId, string> = {
  visitor: "I only want to look around",
  author: "I submit a paper",
  reviewer: "I review papers",
  chair: "I run a conference",
  cfp_manager: "I manage the call for papers",
  super_admin: "I run the platform",
};

/** First thing after the hero: pick who you are and the rest of the page follows. */
export function RoleChooser({ role, onPick, onClear }: { role: RoleId | null; onPick: (r: RoleId) => void; onClear: () => void }) {
  const [ref, seen] = useReveal<HTMLDivElement>(0.2);
  return (
    <section id="start" className="start"><div className="wrap" ref={ref}>
      <div className="start-head">
        <span className="eyebrow">Start here</span>
        <h2 className="h2" style={{ fontSize: "clamp(1.6rem,3vw,2.3rem)" }}>Who are you today?</h2>
        <p className="lead" style={{ fontSize: "1rem" }}>Pick one and the tour shows what matters to you first.</p>
      </div>
      <div className="roles">
        {JOURNEYS.map((j, i) => {
          const n = MODULES.filter((m) => m.roles.includes(j.role)).length;
          return (
            <button key={j.role} className={`role rv glow ${seen ? "in" : ""} ${role === j.role ? "on" : ""}`} style={{ "--i": i } as React.CSSProperties} aria-pressed={role === j.role} onClick={() => onPick(j.role)}>
              <span className="ico"><TourIcon name={ICON[j.role]} size={22} /></span>
              <b>{ROLE_LABEL[j.role]}</b>
              <span className="r-line">{LINE[j.role]}</span>
              <span className="r-n">{n} modules</span>
            </button>
          );
        })}
      </div>
      {role && <div className="viewing">Showing the tour for <b>{ROLE_LABEL[role]}</b>. <button onClick={onClear}>Show everyone</button></div>}
    </div></section>
  );
}
