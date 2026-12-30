"use client";
import { useEffect, useState } from "react";
import { ArrowUp } from "lucide-react";
import { SECTIONS } from "./nav";

const smooth = () => (window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");

/** "You are here" dots on the right edge (wide screens) and a back-to-top button. */
export function SideDots() {
  const [active, setActive] = useState("overview");
  const [top, setTop] = useState(false);
  useEffect(() => {
    const on = () => {
      let cur = "";
      for (const s of SECTIONS) { const el = document.getElementById(s.id); if (el && el.getBoundingClientRect().top < window.innerHeight * 0.4) cur = s.id; }
      setActive(cur); setTop(window.scrollY > 700);
    };
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <>
      <nav className={`dots ${active ? "show" : ""}`} aria-label="Sections">
        {SECTIONS.map((s) => (
          <a key={s.id} href={`#${s.id}`} className={active === s.id ? "on" : ""} aria-label={s.label} aria-current={active === s.id ? "true" : undefined}
            onClick={(e) => { e.preventDefault(); document.getElementById(s.id)?.scrollIntoView({ behavior: smooth() }); }}><span>{s.label}</span></a>
        ))}
      </nav>
      <button className={`totop ${top ? "show" : ""}`} aria-label="Back to the top" tabIndex={top ? 0 : -1} onClick={() => window.scrollTo({ top: 0, behavior: smooth() })}><ArrowUp size={20} /></button>
    </>
  );
}
