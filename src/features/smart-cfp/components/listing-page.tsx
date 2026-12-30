"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { SmartCfpHeader } from "./smart-cfp-header";
import { SmartCfpFooter } from "./smart-cfp-footer";
import { DirectoryPage } from "./directory-page";
import { useListing, type DesignId } from "./use-listing";
import "./smart-cfp.css";
import "./polish.css";
import "./themes.css";
import { ColorSwitcher, DEFAULT_THEME, useSavedTheme, type CfpTheme } from "./color-switcher";

/* The Smart CFP listing in five designs, for the client to choose from (tabs at the bottom; ?design=2 opens one directly, so it can be shared).
   Each design answers a different question, on the same calls, search and filters (use-listing.ts):
   1 Showcase: the marketing page. 2 Explorer: search and filter, as on a booking site. 3 Atlas: where could I go. 4 One by one: skip or save.
   5 Matchmaker: who wants this paper. Designs 2–5 load only when opened. Once one is chosen, the others and the tabs go. */

const Loading = () => <div className="min-h-screen" role="status" aria-label="Loading the design" />;
const ExplorerDesign = dynamic(() => import("./designs/explorer").then((m) => m.ExplorerDesign), { loading: Loading });
const AtlasDesign = dynamic(() => import("./designs/atlas").then((m) => m.AtlasDesign), { loading: Loading });
const OneByOneDesign = dynamic(() => import("./designs/one-by-one").then((m) => m.OneByOneDesign), { loading: Loading });
const MatchDesign = dynamic(() => import("./designs/match").then((m) => m.MatchDesign), { loading: Loading });

const DESIGNS: [DesignId, string][] = [["1", "Showcase"], ["2", "Explorer"], ["3", "Atlas"], ["4", "One by one"], ["5", "Matchmaker"]];

function DesignTabs({ value, onChange }: { value: DesignId; onChange: (d: DesignId) => void }) {
  return (
    <div role="group" aria-label="Design preview: listing page" className="fixed bottom-4 left-1/2 z-40 flex max-w-[calc(100vw-1rem)] -translate-x-1/2 items-center gap-0.5 overflow-x-auto rounded-[18px] sm:gap-1 border border-white/15 bg-[#0b1020] p-1.5 text-white shadow-[0_20px_50px_-12px_rgba(11,16,32,.65)]">
      {DESIGNS.map(([id, name]) => {
        const on = id === value;
        return (
          <button key={id} type="button" aria-pressed={on} onClick={() => onChange(id)} className={`flex min-h-11 shrink-0 cursor-pointer flex-col items-center justify-center rounded-[13px] px-2 leading-tight transition-colors sm:px-4 ${on ? "bg-white text-[#0b1020]" : "text-white hover:bg-white/10"}`}>
            <span className="whitespace-nowrap text-xs font-bold sm:text-sm">Design {id}</span>
            <span className={`hidden whitespace-nowrap text-[0.6875rem] font-medium sm:block ${on ? "text-[#475569]" : "text-slate-300"}`}>{name}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Cards tilt toward the cursor and a light follows it (CSS reads --tx, --ty, --gx, --gy). Mouse only, and not with reduced motion. */
function useCardTilt() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    const SEL = ".lp-ev, .lp-dv-card";
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const el = (e.target as HTMLElement | null)?.closest<HTMLElement>(SEL);
      if (!el) return;
      const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height, k = el.classList.contains("lp-dv-card") ? 7 : 9;
      el.style.setProperty("--tx", `${((x - 0.5) * k).toFixed(2)}deg`); el.style.setProperty("--ty", `${(-(y - 0.5) * k).toFixed(2)}deg`);
      el.style.setProperty("--gx", `${(x * 100).toFixed(1)}%`); el.style.setProperty("--gy", `${(y * 100).toFixed(1)}%`);
    };
    const leave = (e: PointerEvent) => {
      const el = (e.target as HTMLElement | null)?.closest<HTMLElement>(SEL);
      if (el && !el.contains(e.relatedTarget as Node | null)) { el.style.removeProperty("--tx"); el.style.removeProperty("--ty"); }
    };
    document.addEventListener("pointermove", move); document.addEventListener("pointerout", leave);
    return () => { document.removeEventListener("pointermove", move); document.removeEventListener("pointerout", leave); };
  }, []);
}

export function ListingPage({ fontClass }: { fontClass: string }) {
  useCardTilt();
  const [theme, setTheme] = useState<CfpTheme>(DEFAULT_THEME);
  useSavedTheme(setTheme);
  const listing = useListing();
  const { design, ready } = listing;
  return (
    <div className={`${fontClass} sc-polish min-h-screen bg-canvas text-ink`} data-theme={theme === "original" ? undefined : theme}>
      <SmartCfpHeader />
      {/* The address (?design=) is read in the browser: nothing is drawn until then, so design 1 never flashes before another one. */}
      {!ready ? <Loading />
        : design === "2" ? <ExplorerDesign listing={listing} />
        : design === "3" ? <AtlasDesign listing={listing} />
        : design === "4" ? <OneByOneDesign listing={listing} />
        : design === "5" ? <MatchDesign listing={listing} />
        : <DirectoryPage listing={listing} />}
      <div className="bg-white pb-20"><SmartCfpFooter /></div>
      <ColorSwitcher theme={theme} onTheme={setTheme} />
      <DesignTabs value={design} onChange={listing.openDesign} />
    </div>
  );
}
