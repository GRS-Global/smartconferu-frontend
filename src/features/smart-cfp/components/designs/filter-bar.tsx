"use client";

import { Bookmark, ChevronDown, Search, X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { CountryFlag } from "@/components/ui/country-flag";
import { CountryName } from "@/features/smart-cfp/components/place-name";
import { countryCodeOf } from "@/lib/country-codes";
import { EVENT_TYPES, INDEXES, SUBJECTS, monthLabel, type SmartCall } from "../../sample-data";
import { MODES, WINDOWS, countBy, toggle, type Listing } from "../use-listing";

/* The filters of designs 2–5: five menus in a row. Each design sets the colours of the closed buttons with CSS variables:
   --fb-ink, --fb-line, --fb-on (background of a button in use), --fb-on-ink and --fb-radius. The open menu is always white. */

const LEGEND = "px-2 pb-1 pt-2 text-[0.8125rem] font-semibold text-[#475569]";

/** Closes an open menu on Escape (back to its button) or a press outside it. */
export function useDismiss(open: boolean, onOpen: (o: boolean) => void, root: RefObject<HTMLElement | null>, button: RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!open) return undefined;
    const away = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) onOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { onOpen(false); button.current?.focus(); } };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", key); };
  }, [open, onOpen, root, button]);
}

function Menu({ label, active, open, onOpen, children, wide }: { label: string; active: number; open: boolean; onOpen: (o: boolean) => void; children: ReactNode; wide?: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const [right, setRight] = useState(false);
  useDismiss(open, onOpen, root, button);
  const press = () => {
    const r = button.current?.getBoundingClientRect();
    // Opens toward the side with room, so it never runs off a phone screen.
    if (r) setRight(r.left + (wide ? 320 : 280) > document.documentElement.clientWidth - 12);
    onOpen(!open);
  };
  return (
    <div ref={root} className="sm:relative">
      <button
        ref={button} type="button" aria-expanded={open} onClick={press}
        className="inline-flex h-11 cursor-pointer items-center gap-1.5 border px-4 text-[0.9375rem] font-semibold transition-colors"
        style={{ borderRadius: "var(--fb-radius, 10px)", borderColor: active || open ? "var(--fb-on)" : "var(--fb-line)", background: active || open ? "var(--fb-on)" : "transparent", color: active || open ? "var(--fb-on-ink)" : "var(--fb-ink)" }}
      >
        {label}{active > 0 && <span className="tabular-nums">({active})</span>}<ChevronDown size="1rem" aria-hidden="true" className={`transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div role="group" aria-label={label} className={`absolute z-30 mt-2 max-h-[min(440px,60vh)] overflow-y-auto rounded-[14px] border border-[#dbe1ea] bg-white p-2 text-left font-sans text-[0.9375rem] text-[#1e293b] shadow-[0_24px_60px_-20px_rgba(11,16,32,.45)] max-sm:left-4 max-sm:right-4 ${wide ? "sm:w-[20rem]" : "sm:w-[17.5rem]"} ${right ? "sm:right-0" : "sm:left-0"}`}>{children}</div>
      )}
    </div>
  );
}

export function Option({ on, onPick, radio, name, count, children }: { on: boolean; onPick: () => void; radio?: boolean; name?: string; count?: number; children: ReactNode }) {
  return (
    <label className="flex min-h-10 cursor-pointer items-center gap-2.5 rounded-lg px-2 hover:bg-[#f1f5f9]">
      <input type={radio ? "radio" : "checkbox"} name={name} checked={on} onChange={onPick} className="h-[1.125rem] w-[1.125rem] shrink-0 accent-[#0b1020]" />
      <span className="flex min-w-0 flex-1 items-center gap-2">{children}</span>
      {count !== undefined && <span className="text-[0.8125rem] tabular-nums text-[#526077]">{count}</span>}
    </label>
  );
}

/** The search box, for the designs without one of their own. */
export function SearchField({ listing: l, className = "" }: { listing: Listing; className?: string }) {
  return (
    <label className={`flex h-12 shrink-0 items-center gap-3 border bg-white px-4 focus-within:outline-2 focus-within:outline-[var(--fb-ink)] ${className}`} style={{ borderRadius: "var(--fb-radius, 10px)", borderColor: "var(--fb-line)", color: "var(--fb-ink)" }}>
      <Search size="1.25rem" aria-hidden="true" className="shrink-0" /><span className="sr-only">Search the calls</span>
      <input value={l.query} onChange={(e) => l.setQuery(e.target.value)} placeholder="Topic, conference, city or country" className="h-full w-full min-w-0 border-0 bg-transparent text-[1.0625rem] !outline-none placeholder:text-[#5f5870]" />
      {l.query && <button type="button" aria-label="Clear the search" onClick={() => l.setQuery("")} className="-mr-2 flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full"><X size="1.125rem" aria-hidden="true" /></button>}
    </label>
  );
}

/** The filters in use, each with its own way out. */
export function ActiveFilters({ listing: l }: { listing: Listing }) {
  if (l.chips.length === 0) return null;
  return (
    <div className="flex basis-full flex-wrap items-center gap-2 pt-1 text-sm">
      {l.chips.map((c) => (
        <button key={c.label} type="button" onClick={c.clear} aria-label={`Remove filter ${c.label}`} className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 border px-3 font-semibold" style={{ borderRadius: "var(--fb-radius, 10px)", borderColor: "var(--fb-line)", color: "var(--fb-ink)" }}>
          <span>{"country" in c ? <CountryName country={c.label} /> : c.label}</span><X size="0.875rem" aria-hidden="true" />
        </button>
      ))}
      <button type="button" onClick={l.clearAll} className="min-h-9 cursor-pointer px-2 font-semibold underline underline-offset-4" style={{ color: "var(--fb-ink)" }}>Clear all</button>
    </div>
  );
}

export function FilterBar({ listing: l, className = "" }: { listing: Listing; className?: string }) {
  const [open, setOpen] = useState<string | null>(null);
  const [find, setFind] = useState("");
  const menu = (id: string) => ({ open: open === id, onOpen: (o: boolean) => setOpen(o ? id : null) });
  const topics = l.topicCounts.filter(([t]) => t.toLowerCase().includes(find.trim().toLowerCase()));
  const cities = l.country ? countBy(l.open.filter((c) => c.country === l.country), (c) => [c.city]) : l.cities;
  return (
    <div className={`relative flex flex-wrap items-center gap-2 ${className}`} role="group" aria-label="Filters">
      <Menu label="Topic" active={l.topics.length} {...menu("topic")}>
        <input value={find} onChange={(e) => setFind(e.target.value)} aria-label="Find a topic" placeholder="Find a topic" className="mb-1 h-11 w-full rounded-lg border border-[#cbd5e1] px-3 outline-none placeholder:text-[#5f6f86] focus:border-[#0b1020]" />
        {topics.map(([t, n]) => <Option key={t} on={l.topics.includes(t)} onPick={() => l.setTopics(toggle(l.topics, t))} count={n}>{t}</Option>)}
        {topics.length === 0 && <p className="m-0 px-2 py-3 text-[#475569]">No topic has “{find}” in it.</p>}
      </Menu>
      <Menu label="Field" active={l.subjects.length} wide {...menu("field")}>
        {SUBJECTS.map((s) => <Option key={s} on={l.subjects.includes(s)} onPick={() => l.setSubjects(toggle(l.subjects, s))} count={l.subjectCounts[s] ?? 0}>{s}</Option>)}
      </Menu>
      <Menu label="Where" active={(l.mode !== "All" ? 1 : 0) + (l.country ? 1 : 0) + (l.city ? 1 : 0)} {...menu("where")}>
        <div className={LEGEND}>Attendance</div>
        {MODES.map((m) => <Option key={m} radio name="fb-mode" on={l.mode === m} onPick={() => l.setMode(m)}>{m === "All" ? "Any" : m}</Option>)}
        <div className={LEGEND}>Country</div>
        <Option radio name="fb-country" on={!l.country} onPick={() => { l.setCountry(""); l.setCity(""); }}>Any country</Option>
        {l.countryOptions.names.map((c) => <Option key={c} radio name="fb-country" on={l.country === c} onPick={() => { l.setCountry(c); l.setCity(""); }} count={Number(l.countryOptions.counts[c])}><CountryFlag code={countryCodeOf(c)} outline />{c}</Option>)}
        <div className={LEGEND}>City</div>
        <Option radio name="fb-city" on={!l.city} onPick={() => l.setCity("")}>Any city</Option>
        {cities.map(([c, n]) => <Option key={c} radio name="fb-city" on={l.city === c} onPick={() => l.setCity(c)} count={n}>{c}</Option>)}
      </Menu>
      <Menu label="When" active={l.months.length + (l.windowDays ? 1 : 0)} {...menu("when")}>
        <div className={LEGEND}>Paper deadline</div>
        {WINDOWS.map((w) => <Option key={w.label} radio name="fb-window" on={l.windowDays === w.days} onPick={() => l.setWindowDays(w.days)}>{w.label}</Option>)}
        <div className={LEGEND}>Conference month</div>
        {l.monthCounts.map(([m, n]) => <Option key={m} on={l.months.includes(m)} onPick={() => l.setMonths(toggle(l.months, m))} count={n}>{monthLabel(m)}</Option>)}
      </Menu>
      <Menu label="More" active={l.types.length + l.indexes.length} {...menu("more")}>
        <div className={LEGEND}>Event type</div>
        {EVENT_TYPES.map((t) => <Option key={t} on={l.types.includes(t)} onPick={() => l.setTypes(toggle(l.types, t))}>{t}</Option>)}
        <div className={LEGEND}>Indexed in</div>
        {INDEXES.map((i) => <Option key={i} on={l.indexes.includes(i)} onPick={() => l.setIndexes(toggle(l.indexes, i))}>{i}</Option>)}
      </Menu>
      <ActiveFilters listing={l} />
    </div>
  );
}

export function SaveButton({ call, listing: l, className = "" }: { call: SmartCall; listing: Listing; className?: string }) {
  const on = l.saved.includes(call.slug);
  return (
    <button type="button" aria-pressed={on} aria-label={on ? `Remove ${call.acronym} from saved` : `Save ${call.acronym}`} onClick={() => l.setSaved(toggle(l.saved, call.slug))} className={`relative z-[1] flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors ${className}`}>
      <Bookmark size="1.1875rem" fill={on ? "currentColor" : "none"} aria-hidden="true" />
    </button>
  );
}

/** When the search and filters leave nothing. */
export function NoCalls({ listing: l, className = "" }: { listing: Listing; className?: string }) {
  return (
    <div className={`flex flex-col items-start gap-3 py-14 ${className}`}>
      <p className="m-0 text-xl font-bold">No open call fits all of that.</p>
      <button type="button" onClick={l.resetAll} className="min-h-11 cursor-pointer font-semibold underline underline-offset-4">Clear the search and filters</button>
    </div>
  );
}
