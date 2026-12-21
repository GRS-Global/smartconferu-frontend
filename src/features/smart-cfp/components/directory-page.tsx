"use client";

import { MapPin, Printer, Search, SlidersHorizontal, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { EVENT_TYPES, INDEXES, REGION_OF, SUBJECTS, daysLeft, loadCalls, monthKey, monthLabel, shortDate, type Attendance, type SmartCall } from "../sample-data";
import { useReducedMotion, useRise } from "./motion";
import { SiteHeader } from "@/components/layout/site-header";
import { SmartCfpFooter } from "./smart-cfp-footer";
import { SplitFlap } from "./split-flap";
import { TicketCard } from "./tickets";
import "./smart-cfp.css";

/* Smart CFP listing — "Departures board". The hero is a split-flap board of the next deadlines (it refreshes itself every few seconds,
   rows open the call); under it a 60-day deadline timeline, month chips, the filters, every open call as a ticket, and "Browse open
   calls" by topic / country (by region) / city / month with counts.
   DESIGN PREVIEW — reads sample data (see ../sample-data.ts); search, filters and saving work on it so the flow can be tried. */

const TABS = ["All open", "Closing soon", "Happening soon", "Newly added", "Featured"] as const;
type Tab = (typeof TABS)[number];
const MODES: ("All" | Attendance)[] = ["All", "In person", "Online", "Hybrid"];
const WINDOWS = [{ label: "Any time", days: 0 }, { label: "Within 7 days", days: 7 }, { label: "Within 30 days", days: 30 }, { label: "Within 90 days", days: 90 }];
const LEGEND = "mb-2.5 text-[12px] font-bold uppercase tracking-[0.08em] text-ink-faint";
const BOARD_ROWS = 5;
const TIMELINE_DAYS = 60;
const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

function boardDate(iso: string) {
  const [, m, d] = iso.split("-").map(Number);
  return `${String(d).padStart(2, "0")} ${MONTHS[m - 1]}`;
}

/** The hero's departures board. Rows roll up one place every 6 s (paused while the pointer or focus is on it, and never with
 *  "reduce motion"), so the tiles keep flipping. */
function DeparturesBoard({ calls }: { calls: SmartCall[] }) {
  const reduce = useReducedMotion();
  const [offset, setOffset] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (reduce || paused || calls.length <= 1) return undefined;
    const t = setInterval(() => setOffset((o) => (o + 1) % calls.length), 6000);
    return () => clearInterval(t);
  }, [reduce, paused, calls.length]);

  const rows = Array.from({ length: Math.min(BOARD_ROWS, calls.length || BOARD_ROWS) }, (_, i) => (calls.length ? calls[(i + offset) % calls.length] : null));
  const grid = "sc-board-grid";
  return (
    <div className="sc-board-stage" onPointerEnter={() => setPaused(true)} onPointerLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
      <div className="sc-board">
        <div className="mb-3 flex items-center justify-between gap-3 px-2.5">
          <span className="sc-mono inline-flex items-center gap-2 text-[12px] font-bold tracking-[0.18em] text-violet-200">
            <span className="sc-live h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_10px_#34d399]" aria-hidden="true" /> NEXT DEADLINES
          </span>
          <span className="sc-mono hidden text-[11px] tracking-[0.14em] text-slate-500 sm:inline">SORTED BY DEADLINE · LIVE</span>
        </div>
        <div className={`sc-mono ${grid} px-2.5 pb-2 font-bold text-slate-500`} aria-hidden="true">
          <span className="sc-board-label">DEADLINE</span><span className="sc-board-label">CONFERENCE</span><span className="sc-board-label hidden lg:block">CITY</span><span className="sc-board-label hidden sm:block">DAYS</span><span className="sc-board-label hidden sm:block">STATUS</span>
        </div>
        <ul className="m-0 flex list-none flex-col gap-1 p-0" aria-label="Next deadlines">
          {rows.map((c, i) => {
            if (!c) return <li key={i} className={`sc-board-row ${grid}`}><SplitFlap text="" length={6} size="inherit" /><span className="min-w-0 overflow-hidden"><SplitFlap text="" length={13} size="inherit" /></span></li>;
            const left = daysLeft(c.deadline);
            const status = left <= 15 ? "CLOSING" : "OPEN";
            return (
              <li key={i}>
                <Link href={`/smart-cfp/${c.slug}`} data-cursor="Open" aria-label={`${c.acronym}, deadline ${shortDate(c.deadline)}, ${left} days left`} className={`sc-board-row ${grid}`}>
                  <SplitFlap text={boardDate(c.deadline)} length={6} tone="amber" size="inherit" />
                  <span className="min-w-0 overflow-hidden"><SplitFlap text={c.acronym} length={13} size="inherit" /></span>
                  <span className="hidden lg:block"><SplitFlap text={c.city || "ONLINE"} length={9} size="inherit" /></span>
                  <span className="hidden sm:block"><SplitFlap text={String(left).padStart(3, " ")} length={3} tone={left <= 15 ? "red" : "light"} size="inherit" /></span>
                  <span className="hidden sm:block"><SplitFlap text={status} length={7} tone={status === "CLOSING" ? "red" : "green"} size="inherit" /></span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

/** The next 60 days as a line, one pin per open call at its deadline. Hovering a pin lights its ticket; clicking jumps to it. */
function DeadlineTimeline({ calls, hovered, onHover }: { calls: SmartCall[]; hovered: string | null; onHover: (s: string | null) => void }) {
  const pins = calls.map((c) => ({ c, left: daysLeft(c.deadline) })).filter((p) => p.left >= 0 && p.left <= TIMELINE_DAYS);
  const ticks = [0, 15, 30, 45, 60];
  return (
    <section data-rise aria-label="Deadlines in the next 60 days" className="rounded-[22px] border border-border bg-white px-5 pb-3 pt-5 sm:px-7">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="sc-display m-0 text-lg font-semibold">Your next 60 days</h2>
        <span className="text-[13px] text-ink-soft">Each pin is a deadline. Hover to find the ticket, click to jump to it.</span>
      </div>
      <div className="tl-track mx-3 mt-2">
        <div className="tl-axis" />
        {ticks.map((t) => (
          <span key={t} className="sc-mono absolute bottom-0 -translate-x-1/2 text-[10px] font-bold tracking-[0.1em] text-ink-faint" style={{ left: `${(t / TIMELINE_DAYS) * 100}%` }}>{t === 0 ? "TODAY" : `+${t}D`}</span>
        ))}
        {pins.map(({ c, left }) => {
          const urgent = left <= 15;
          return (
            <a
              key={c.slug} href={`#t-${c.slug}`} data-on={hovered === c.slug} onPointerEnter={() => onHover(c.slug)} onPointerLeave={() => onHover(null)} onFocus={() => onHover(c.slug)} onBlur={() => onHover(null)}
              className={`tl-pin ${urgent ? "text-[#e11d48]" : "text-primary"}`} style={{ left: `${(left / TIMELINE_DAYS) * 100}%` }} aria-label={`${c.acronym}: ${left} days left`}
            >
              <span className="sc-mono whitespace-nowrap rounded-md bg-navy px-1.5 py-0.5 text-[10px] font-bold tracking-[0.06em] text-white">{c.acronym.replace(/ \d{4}$/, "")}</span>
              <span className="tl-dot" />
            </a>
          );
        })}
      </div>
    </section>
  );
}

/** Counts of a value across calls, A–Z. */
function countBy(calls: SmartCall[], pick: (c: SmartCall) => string[]): [string, number][] {
  const m = new Map<string, number>();
  calls.forEach((c) => new Set(pick(c).filter(Boolean)).forEach((v) => m.set(v, (m.get(v) ?? 0) + 1)));
  return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]));
}
const byCount = (list: [string, number][]) => [...list].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));

const BROWSE_TABS = ["Topic", "Country", "City", "Month"] as const;
type BrowseTab = (typeof BROWSE_TABS)[number];

/** "Browse open calls": every topic, country, city and month A–Z with how many calls it has. Countries can be narrowed by region. */
function BrowseSection({ calls, initial, onPick }: { calls: SmartCall[]; initial: BrowseTab; onPick: (kind: BrowseTab, value: string) => void }) {
  const [tab, setTab] = useState<BrowseTab>(initial);
  const [region, setRegion] = useState("All regions");
  const regions = ["All regions", ...new Set(calls.map((c) => REGION_OF[c.country]).filter(Boolean))].sort((a, b) => (a === "All regions" ? -1 : b === "All regions" ? 1 : a.localeCompare(b)));
  const items: [string, number, string?][] = (() => {
    if (tab === "Topic") return countBy(calls, (c) => c.topics);
    if (tab === "Country") return countBy(calls.filter((c) => region === "All regions" || REGION_OF[c.country] === region), (c) => [c.country]);
    if (tab === "City") return countBy(calls, (c) => [c.city]).map(([city, n]) => [city, n, calls.find((c) => c.city === city)?.country]);
    return countBy(calls, (c) => [monthKey(c.start)]).sort((a, b) => a[0].localeCompare(b[0])).map(([k, n]) => [k, n, monthLabel(k)]);
  })();

  return (
    <section id="browse" data-rise aria-labelledby="browse-title" className="mx-auto mb-16 max-w-[1240px] scroll-mt-[calc(var(--site-nav-h,72px)+16px)] px-6 sm:px-8">
      <div className="rounded-[26px] border border-border bg-white p-6 sm:p-9">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-1.5">
            <span className="sc-mono text-[11px] font-bold tracking-[0.16em] text-primary">EXPLORE</span>
            <h2 id="browse-title" className="sc-display m-0 text-[28px] font-semibold leading-tight">Browse open calls</h2>
          </div>
          <div className="flex flex-wrap gap-1 rounded-[14px] border border-border bg-canvas p-1" role="group" aria-label="Browse by">
            {BROWSE_TABS.map((t) => (
              <button key={t} type="button" aria-pressed={tab === t} onClick={() => setTab(t)} className={`h-9 rounded-[10px] px-4 text-sm font-semibold transition-colors ${tab === t ? "bg-navy text-white" : "text-ink-soft hover:text-ink"}`}>By {t.toLowerCase()}</button>
            ))}
          </div>
        </div>

        {tab === "Country" && regions.length > 2 && (
          <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="Region">
            {regions.map((r) => (
              <button key={r} type="button" aria-pressed={region === r} onClick={() => setRegion(r)} className={`h-9 rounded-full border px-3.5 text-sm transition-colors ${region === r ? "border-primary bg-primary-soft font-semibold text-primary" : "border-border-strong text-ink hover:border-primary"}`}>{r}</button>
            ))}
          </div>
        )}

        <ul className="m-0 mt-6 grid list-none grid-cols-1 gap-2 p-0 sm:grid-cols-2 lg:grid-cols-4">
          {items.map(([value, n, sub]) => (
            <li key={value}>
              <button type="button" onClick={() => onPick(tab, value)} data-cursor="Show" className="group flex w-full items-center justify-between gap-3 rounded-[14px] border border-border px-4 py-3 text-left transition-colors hover:border-primary-soft-border hover:bg-primary-soft">
                <span className="min-w-0">
                  <span className="block truncate font-semibold group-hover:text-primary">{tab === "Month" ? sub : value}</span>
                  {tab === "City" && sub && <span className="block truncate text-[13px] text-ink-soft">{sub}</span>}
                </span>
                <span className="sc-mono shrink-0 rounded-md bg-muted px-2 py-0.5 text-[12px] font-bold text-ink-soft group-hover:bg-white group-hover:text-primary">{n}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* Filters live in the address too (?topic=…&country=…&city=…&month=…&type=…&subject=…&q=…), so the details page's "Find what next"
   links open the listing already filtered, and a filtered listing can be shared. */
type UrlKey = "q" | "topic" | "country" | "city" | "month" | "type" | "subject" | "mode" | "from" | "to" | "tab";

export function DirectoryPage({ fontClass }: { fontClass: string }) {
  const root = useRef<HTMLDivElement>(null);
  const [calls, setCalls] = useState<SmartCall[] | null>(null);
  const [query, setQuery] = useState("");
  const [place, setPlace] = useState("");
  const [tab, setTab] = useState<Tab>("All open");
  const [subjects, setSubjects] = useState<string[]>([]);
  const [topics, setTopics] = useState<string[]>([]);
  const [topicSearch, setTopicSearch] = useState("");
  const [allTopics, setAllTopics] = useState(false);
  const [types, setTypes] = useState<string[]>([]);
  const [mode, setMode] = useState<(typeof MODES)[number]>("All");
  const [country, setCountry] = useState("");
  const [city, setCity] = useState("");
  const [months, setMonths] = useState<string[]>([]);
  const [range, setRange] = useState<{ from: string; to: string }>({ from: "", to: "" });
  const [draft, setDraft] = useState<{ from: string; to: string }>({ from: "", to: "" });
  const [windowDays, setWindowDays] = useState(0);
  const [indexes, setIndexes] = useState<string[]>([]);
  const [sort, setSort] = useState<"deadline" | "event" | "new">("deadline");
  const [saved, setSaved] = useState<string[]>([]);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [hovered, setHovered] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [browseFirst, setBrowseFirst] = useState<BrowseTab>("Topic");

  // Load, then take any filters from the address.
  useEffect(() => {
    void loadCalls().then((list) => {
      const u = new URLSearchParams(window.location.search);
      const many = (k: string) => u.getAll(k).flatMap((v) => v.split(",")).filter(Boolean);
      setQuery(u.get("q") ?? "");
      setTopics(many("topic"));
      setCountry(u.get("country") ?? "");
      setCity(u.get("city") ?? "");
      setMonths(many("month"));
      setTypes(many("type"));
      setSubjects(many("subject"));
      const m = u.get("mode");
      if (m && (MODES as string[]).includes(m)) setMode(m as Attendance);
      const r = { from: u.get("from") ?? "", to: u.get("to") ?? "" };
      setRange(r); setDraft(r);
      const t = u.get("tab");
      if (t && (TABS as readonly string[]).includes(t)) setTab(t as Tab);
      const b = BROWSE_TABS.find((x) => x.toLowerCase() === u.get("browse"));
      if (b) setBrowseFirst(b);
      setCalls(list);
      setReady(true);
      if (window.location.hash === "#browse") setTimeout(() => document.getElementById("browse")?.scrollIntoView({ behavior: "smooth" }), 300);
    });
  }, []);

  // Keep the address in step (replace, so Back still leaves the page).
  useEffect(() => {
    if (!ready) return;
    const u = new URLSearchParams();
    const put = (k: UrlKey, v: string | string[]) => { const s = Array.isArray(v) ? v.join(",") : v; if (s) u.set(k, s); };
    put("q", query.trim()); put("topic", topics); put("country", country); put("city", city); put("month", months); put("type", types);
    put("subject", subjects); put("mode", mode === "All" ? "" : mode); put("from", range.from); put("to", range.to); put("tab", tab === "All open" ? "" : tab);
    const qs = u.toString();
    window.history.replaceState(window.history.state, "", `${window.location.pathname}${qs ? `?${qs}` : ""}${window.location.hash}`);
  }, [ready, query, topics, country, city, months, types, subjects, mode, range, tab]);

  const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const open = useMemo(() => (calls ?? []).filter((c) => daysLeft(c.deadline) >= 0).sort((a, b) => a.deadline.localeCompare(b.deadline)), [calls]);
  const countries = useMemo(() => countBy(open, (c) => [c.country]), [open]);
  const cities = useMemo(() => countBy(open, (c) => [c.city]), [open]);
  const topicCounts = useMemo(() => countBy(open, (c) => c.topics), [open]);
  const monthCounts = useMemo(() => countBy(open, (c) => [monthKey(c.start)]).sort((a, b) => a[0].localeCompare(b[0])), [open]);
  const popularTopics = byCount(topicCounts).slice(0, 4);
  const popularPlaces = byCount(cities).slice(0, 3);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const p = place.trim().toLowerCase();
    const list = open.filter((c) => {
      const left = daysLeft(c.deadline);
      if (q && ![c.title, c.acronym, c.organizer, ...c.topics, ...c.indexing, c.subject].some((s) => s.toLowerCase().includes(q))) return false;
      if (p && ![c.city, c.country, c.mode].some((s) => s.toLowerCase().includes(p))) return false;
      if (tab === "Closing soon" && left > 15) return false;
      if (tab === "Happening soon" && daysLeft(c.start) > 90) return false;
      if (tab === "Newly added" && daysLeft(c.listed) < -21) return false;
      if (tab === "Featured" && !c.featured) return false;
      if (subjects.length && !subjects.includes(c.subject)) return false;
      if (topics.length && !topics.some((t) => c.topics.includes(t))) return false;
      if (types.length && !types.includes(c.type)) return false;
      if (mode !== "All" && c.mode !== mode) return false;
      if (country && c.country !== country) return false;
      if (city && c.city !== city) return false;
      if (months.length && !months.includes(monthKey(c.start))) return false;
      if (range.from && (c.end || c.start) < range.from) return false;
      if (range.to && c.start > range.to) return false;
      if (windowDays && left > windowDays) return false;
      if (indexes.length && !indexes.some((i) => c.indexing.includes(i))) return false;
      return true;
    });
    const key = (c: SmartCall) => (sort === "deadline" ? c.deadline : sort === "event" ? c.start : c.listed);
    return list.sort((a, b) => (sort === "new" ? key(b).localeCompare(key(a)) : key(a).localeCompare(key(b))));
  }, [open, query, place, tab, subjects, topics, types, mode, country, city, months, range, windowDays, indexes, sort]);

  useRise(root, shown);

  const chips = [
    ...topics.map((t) => ({ label: t, clear: () => setTopics(topics.filter((x) => x !== t)) })),
    ...subjects.map((s) => ({ label: s, clear: () => setSubjects(subjects.filter((x) => x !== s)) })),
    ...types.map((t) => ({ label: t, clear: () => setTypes(types.filter((x) => x !== t)) })),
    ...(mode !== "All" ? [{ label: mode, clear: () => setMode("All") }] : []),
    ...(country ? [{ label: country, clear: () => setCountry("") }] : []),
    ...(city ? [{ label: city, clear: () => setCity("") }] : []),
    ...months.map((m) => ({ label: monthLabel(m), clear: () => setMonths(months.filter((x) => x !== m)) })),
    ...(range.from || range.to ? [{ label: `Event ${range.from ? shortDate(range.from) : "…"} – ${range.to ? shortDate(range.to) : "…"}`, clear: () => { setRange({ from: "", to: "" }); setDraft({ from: "", to: "" }); } }] : []),
    ...(windowDays ? [{ label: `Deadline ≤ ${windowDays} days`, clear: () => setWindowDays(0) }] : []),
    ...indexes.map((i) => ({ label: i, clear: () => setIndexes(indexes.filter((x) => x !== i)) })),
  ];
  const clearAll = () => {
    setSubjects([]); setTopics([]); setTypes([]); setMode("All"); setCountry(""); setCity(""); setMonths([]);
    setRange({ from: "", to: "" }); setDraft({ from: "", to: "" }); setWindowDays(0); setIndexes([]);
  };
  const resetAll = () => { clearAll(); setQuery(""); setPlace(""); setTab("All open"); };
  const toResults = () => setTimeout(() => document.getElementById("results")?.scrollIntoView({ behavior: "smooth", block: "start" }), 30);
  const pick = (kind: BrowseTab, value: string) => {
    resetAll();
    if (kind === "Topic") setTopics([value]);
    if (kind === "Country") setCountry(value);
    if (kind === "City") setCity(value);
    if (kind === "Month") setMonths([value]);
    toResults();
  };

  const visibleTopics = topicCounts.filter(([t]) => t.toLowerCase().includes(topicSearch.trim().toLowerCase()));
  const topicList = allTopics || topicSearch ? visibleTopics : visibleTopics.slice(0, 6);
  const count = (n: number) => <span className="sc-mono ml-auto text-[12px] text-ink-faint">{n}</span>;

  const filters = (
    <aside aria-label="Filters" className="flex flex-col gap-6 rounded-[22px] border border-border bg-white p-6">
      <div className="flex items-center justify-between">
        <span className="sc-display text-lg font-semibold">Refine</span>
        <button type="button" onClick={clearAll} className="text-sm font-medium text-primary hover:underline">Clear all</button>
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className={LEGEND}>Topic</legend>
        <label className="mb-1 flex h-10 items-center gap-2 rounded-[10px] border border-border-strong px-3 text-ink-faint focus-within:border-primary">
          <Search size={15} aria-hidden="true" /><span className="sr-only">Find a topic</span>
          <input value={topicSearch} onChange={(e) => setTopicSearch(e.target.value)} placeholder="Find a topic" className="h-full w-full border-0 bg-transparent text-[14px] text-ink outline-none placeholder:text-ink-faint" />
        </label>
        {topicList.map(([t, n]) => (
          <label key={t} className="flex min-h-7 items-center gap-2.5 text-[15px]"><input type="checkbox" checked={topics.includes(t)} onChange={() => setTopics(toggle(topics, t))} className="h-[18px] w-[18px] accent-[var(--primary)]" />{t}{count(n)}</label>
        ))}
        {topicSearch && visibleTopics.length === 0 && <span className="text-sm text-ink-soft">No topic matches “{topicSearch}”.</span>}
        {!topicSearch && visibleTopics.length > 6 && (
          <button type="button" onClick={() => setAllTopics(!allTopics)} className="self-start text-sm font-semibold text-primary hover:underline">{allTopics ? "Show fewer" : `Show all ${visibleTopics.length} topics`}</button>
        )}
      </fieldset>
      <fieldset className="flex flex-col gap-2">
        <legend className={LEGEND}>Subject area</legend>
        {SUBJECTS.map((s) => (
          <label key={s} className="flex min-h-7 items-center gap-2.5 text-[15px]"><input type="checkbox" checked={subjects.includes(s)} onChange={() => setSubjects(toggle(subjects, s))} className="h-[18px] w-[18px] accent-[var(--primary)]" />{s}</label>
        ))}
      </fieldset>
      <fieldset>
        <legend className={LEGEND}>Event type</legend>
        <div className="flex flex-wrap gap-2">
          {EVENT_TYPES.map((t) => {
            const on = types.includes(t);
            return <button key={t} type="button" aria-pressed={on} onClick={() => setTypes(toggle(types, t))} className={`h-9 rounded-full border px-3.5 text-sm transition-colors ${on ? "border-primary bg-primary text-white" : "border-border-strong bg-white text-ink hover:border-primary"}`}>{t}</button>;
          })}
        </div>
      </fieldset>
      <fieldset>
        <legend className={LEGEND}>Attendance</legend>
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
          {MODES.map((m) => (
            <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)} className={`h-9 rounded-[9px] text-[13px] transition-colors ${mode === m ? "bg-white font-semibold text-ink shadow-sm" : "text-ink-soft hover:text-ink"}`}>{m}</button>
          ))}
        </div>
      </fieldset>
      <label className="flex flex-col gap-2">
        <span className="text-[12px] font-bold uppercase tracking-[0.08em] text-ink-faint">Country</span>
        <select value={country} onChange={(e) => { setCountry(e.target.value); setCity(""); }} className="h-11 rounded-[10px] border border-border-strong bg-white px-3 text-[15px]">
          <option value="">Any country</option>
          {countries.map(([c, n]) => <option key={c} value={c}>{c} ({n})</option>)}
        </select>
      </label>
      <label className="flex flex-col gap-2">
        <span className="text-[12px] font-bold uppercase tracking-[0.08em] text-ink-faint">City</span>
        <select value={city} onChange={(e) => setCity(e.target.value)} className="h-11 rounded-[10px] border border-border-strong bg-white px-3 text-[15px]">
          <option value="">Any city</option>
          {(country ? countBy(open.filter((c) => c.country === country), (c) => [c.city]) : cities).map(([c, n]) => <option key={c} value={c}>{c} ({n})</option>)}
        </select>
      </label>
      <fieldset className="flex flex-col gap-2">
        <legend className={LEGEND}>Event dates</legend>
        <div className="grid grid-cols-2 gap-2">
          <label className="flex flex-col gap-1 text-[13px] text-ink-soft">From<input type="date" value={draft.from} max={draft.to || undefined} onChange={(e) => setDraft({ ...draft, from: e.target.value })} className="h-10 rounded-[10px] border border-border-strong bg-white px-2 text-[14px] text-ink" /></label>
          <label className="flex flex-col gap-1 text-[13px] text-ink-soft">To<input type="date" value={draft.to} min={draft.from || undefined} onChange={(e) => setDraft({ ...draft, to: e.target.value })} className="h-10 rounded-[10px] border border-border-strong bg-white px-2 text-[14px] text-ink" /></label>
        </div>
        <button type="button" onClick={() => setRange(draft)} disabled={draft.from === range.from && draft.to === range.to} className="h-10 rounded-[10px] bg-navy text-sm font-semibold text-white transition-colors hover:bg-primary disabled:cursor-default disabled:opacity-40 disabled:hover:bg-navy">Apply dates</button>
      </fieldset>
      <fieldset className="flex flex-col gap-2">
        <legend className={LEGEND}>Paper deadline</legend>
        {WINDOWS.map((w) => (
          <label key={w.label} className="flex min-h-7 items-center gap-2.5 text-[15px]"><input type="radio" name="sc-window" checked={windowDays === w.days} onChange={() => setWindowDays(w.days)} className="h-[18px] w-[18px] accent-[var(--primary)]" />{w.label}</label>
        ))}
      </fieldset>
      <fieldset className="flex flex-col gap-2">
        <legend className={LEGEND}>Indexed in</legend>
        {INDEXES.map((i) => (
          <label key={i} className="flex min-h-7 items-center gap-2.5 text-[15px]"><input type="checkbox" checked={indexes.includes(i)} onChange={() => setIndexes(toggle(indexes, i))} className="h-[18px] w-[18px] accent-[var(--primary)]" />{i}</label>
        ))}
      </fieldset>
    </aside>
  );

  const pill = "inline-flex items-center gap-1.5 rounded-full border border-white/15 px-3 py-1.5 text-violet-100 transition-colors hover:border-violet-300 hover:bg-white/10";

  return (
    <div ref={root} className={`${fontClass} min-h-screen bg-canvas text-ink`}>
      <SiteHeader />

      {/* Hero: title, the departures board, search */}
      <section className="sc-night relative overflow-hidden text-white">
        <div className="mx-auto flex max-w-[1240px] flex-col items-center gap-9 px-6 pb-20 pt-14 text-center sm:px-8">
          <div className="flex max-w-[780px] flex-col items-center gap-5">
            <span className="sc-mono rounded-full border border-violet-300/30 bg-white/5 px-3.5 py-1.5 text-[12px] font-bold tracking-[0.18em] text-violet-200">SMART CFP · CALLS FOR PAPERS</span>
            <h1 className="sc-display m-0 text-[42px] font-semibold leading-[1.02] tracking-[-0.02em] sm:text-[68px]">Every deadline.<br /><span className="italic text-violet-300">One board.</span></h1>
            <p className="m-0 max-w-[600px] text-lg leading-relaxed text-slate-300">Open calls for papers from conferences worldwide, sorted by the next deadline. Pick where your research goes next, then submit straight from Smartconferu.</p>
          </div>

          <div className="w-full max-w-[1000px] text-left">
            <DeparturesBoard calls={open} />
          </div>

          <form role="search" onSubmit={(e) => { e.preventDefault(); toResults(); }} className="-mt-2 flex w-full max-w-[760px] flex-wrap gap-2 rounded-[20px] bg-white p-2 text-left shadow-[0_30px_60px_-20px_rgba(0,0,0,.6)]">
            <label className="flex flex-[2_1_220px] items-center gap-2.5 px-3.5 text-ink-faint">
              <Search size={20} aria-hidden="true" /><span className="sr-only">Keyword</span>
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Topic, conference or acronym" className="h-12 w-full border-0 bg-transparent text-base text-ink outline-none placeholder:text-ink-faint" />
            </label>
            <label className="flex flex-[1_1_150px] items-center gap-2 border-border px-3.5 text-ink-faint sm:border-l">
              <MapPin size={18} aria-hidden="true" /><span className="sr-only">City, country or online</span>
              <input value={place} onChange={(e) => setPlace(e.target.value)} placeholder="City, country or online" className="h-12 w-full border-0 bg-transparent text-base text-ink outline-none placeholder:text-ink-faint" />
            </label>
            <button type="submit" className="h-[52px] flex-[1_1_auto] rounded-[14px] bg-primary px-6 text-base font-semibold text-white transition-colors hover:bg-primary-hover sm:flex-none">Find calls</button>
          </form>
          <div className="-mt-3 flex max-w-[900px] flex-col items-center gap-2.5 text-sm">
            {popularTopics.length > 0 && (
              <div className="flex flex-wrap justify-center gap-2">
                <span className="py-1.5 text-slate-400">Popular topics:</span>
                {popularTopics.map(([t, n]) => (
                  <button key={t} type="button" onClick={() => pick("Topic", t)} className={pill}>{t}<span className="sc-mono text-[11px] text-violet-300">{n}</span></button>
                ))}
              </div>
            )}
            {popularPlaces.length > 0 && (
              <div className="flex flex-wrap justify-center gap-2">
                <span className="py-1.5 text-slate-400">Popular places:</span>
                {popularPlaces.map(([c, n]) => (
                  <button key={c} type="button" onClick={() => pick("City", c)} className={pill}><MapPin size={13} aria-hidden="true" />{c}<span className="sc-mono text-[11px] text-violet-300">{n}</span></button>
                ))}
                <a href="#browse" className="py-1.5 font-semibold text-violet-200 hover:underline">Browse all →</a>
              </div>
            )}
          </div>
        </div>
      </section>

      <div className="relative z-[1] mx-auto -mt-8 max-w-[1240px] px-6 sm:px-8">
        <DeadlineTimeline calls={shown} hovered={hovered} onHover={setHovered} />
      </div>

      <main id="results" className="mx-auto flex max-w-[1240px] scroll-mt-[calc(var(--site-nav-h,72px)+16px)] flex-wrap items-start gap-8 px-6 pb-16 pt-8 sm:px-8">
        <div className="w-full lg:hidden">
          <button type="button" onClick={() => setFiltersOpen((o) => !o)} aria-expanded={filtersOpen} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border-strong bg-white px-4 text-[15px] font-semibold">
            <SlidersHorizontal size={17} aria-hidden="true" /> Refine{chips.length ? ` (${chips.length})` : ""}
          </button>
          {filtersOpen && <div className="mt-4">{filters}</div>}
        </div>
        <div className="hidden w-[280px] shrink-0 lg:block">{filters}</div>

        <section aria-label="Open calls" className="flex min-w-0 flex-[999_1_600px] flex-col gap-5">
          {/* Months the events take place in */}
          {monthCounts.length > 0 && (
            <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Event month">
              <button type="button" aria-pressed={months.length === 0} onClick={() => setMonths([])} className={`h-10 shrink-0 rounded-full border px-4 text-sm font-semibold transition-colors ${months.length === 0 ? "border-navy bg-navy text-white" : "border-border-strong bg-white text-ink hover:border-primary"}`}>Any month</button>
              {monthCounts.map(([k, n]) => {
                const on = months.includes(k);
                return (
                  <button key={k} type="button" aria-pressed={on} onClick={() => setMonths(toggle(months, k))} className={`inline-flex h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors ${on ? "border-primary bg-primary text-white" : "border-border-strong bg-white text-ink hover:border-primary"}`}>
                    {monthLabel(k)}<span className={`sc-mono text-[11px] ${on ? "text-violet-100" : "text-ink-faint"}`}>{n}</span>
                  </button>
                );
              })}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1 rounded-[14px] border border-border bg-white p-1" role="group" aria-label="Show">
              {TABS.map((t) => (
                <button key={t} type="button" aria-pressed={tab === t} onClick={() => setTab(t)} className={`h-9 rounded-[10px] px-3.5 text-sm font-semibold transition-colors ${tab === t ? "bg-navy text-white" : "text-ink-soft hover:text-ink"}`}>{t}</button>
              ))}
            </div>
            <div className="flex items-center gap-3 text-sm text-ink-soft">
              <span><b className="text-ink">{calls ? shown.length : "…"}</b> of {open.length} open {open.length === 1 ? "call" : "calls"}</span>
              <label className="flex items-center gap-2">Sort
                <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className="h-10 rounded-[10px] border border-border-strong bg-white px-2.5 text-sm text-ink">
                  <option value="deadline">Deadline: soonest</option><option value="event">Event date: soonest</option><option value="new">Newly added</option>
                </select>
              </label>
            </div>
          </div>

          {chips.length > 0 && (
            <div className="flex flex-wrap gap-2 text-[13px]">
              {chips.map((c) => (
                <span key={c.label} className="inline-flex items-center gap-1 rounded-full bg-primary-soft py-1 pl-3 pr-1 font-semibold text-primary">
                  {c.label}
                  <button type="button" onClick={c.clear} aria-label={`Remove filter ${c.label}`} className="inline-flex h-6 w-6 items-center justify-center rounded-full hover:bg-primary-soft-hover"><X size={14} aria-hidden="true" /></button>
                </span>
              ))}
              <button type="button" onClick={clearAll} className="px-2 font-semibold text-ink-soft hover:text-primary hover:underline">Clear all</button>
            </div>
          )}

          {calls && shown.length === 0 && (
            <div className="flex flex-col items-center gap-3 rounded-[22px] border border-dashed border-border-strong bg-white p-10 text-center">
              <SplitFlap text="NO MATCH" length={8} size="md" />
              <p className="m-0 font-semibold">No calls match these filters.</p>
              <button type="button" onClick={resetAll} className="text-sm font-semibold text-primary hover:underline">Clear filters and search</button>
            </div>
          )}

          {shown.map((c) => (
            <TicketCard key={c.slug} call={c} saved={saved.includes(c.slug)} onSave={() => setSaved(toggle(saved, c.slug))} highlighted={hovered === c.slug} onHover={setHovered} />
          ))}
        </section>
      </main>

      {open.length > 0 && <BrowseSection calls={open} initial={browseFirst} onPick={pick} />}

      {/* For organizers */}
      <section className="mx-auto mb-16 max-w-[1240px] px-6 sm:px-8">
        <div data-rise className="sc-night relative flex flex-wrap items-center justify-between gap-8 overflow-hidden rounded-[28px] px-7 py-10 text-white sm:px-12">
          <div className="flex max-w-[620px] flex-col gap-3">
            <span className="sc-mono text-[12px] font-bold tracking-[0.18em] text-violet-300">FOR ORGANIZERS</span>
            <h2 className="sc-display m-0 text-[30px] font-semibold leading-tight sm:text-[38px]">Put your conference on the board in minutes.</h2>
            <p className="m-0 text-base leading-relaxed text-slate-300">Paste your website. Our AI reads it and prints your listing — dates, topics, venue, fees and indexing. You check it and publish.</p>
          </div>
          <Link href="/smart-cfp/post" data-cursor="Start" className="inline-flex h-14 items-center gap-2.5 rounded-2xl bg-white px-7 text-base font-bold text-[#2e1065] transition-transform hover:-translate-y-0.5"><Printer size={19} aria-hidden="true" /> Post a CFP with AI</Link>
        </div>
      </section>

      <SmartCfpFooter />
    </div>
  );
}
