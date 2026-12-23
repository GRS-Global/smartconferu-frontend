"use client";

import { Search, SlidersHorizontal, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { CountryName } from "@/components/ui/country-name";
import { CountrySelect } from "@/components/ui/country-select";
import { EVENT_TYPES, INDEXES, SUBJECTS, daysLeft, loadCalls, monthKey, monthLabel, shortDate, type Attendance, type SmartCall } from "../sample-data";
import { useRise } from "./motion";
import { SiteHeader } from "@/components/layout/site-header";
import { SmartCfpFooter } from "./smart-cfp-footer";
import { EventCard } from "./event-card";
import { ListingHero } from "./listing-hero";
import { ClosingSoon, Destinations, Fields, HowItWorks, OrganizerCta } from "./listing-sections";
import "./smart-cfp.css";
import "./listing.css";

/* Smart CFP listing — a marketing landing that is also the full directory. A bright hero ("Your research, on stage in <city>") with a
   stack of venue-photo postcards and the search; closing-soon cards with a live countdown;
   destinations and fields as big tiles; then every open call as a photo card with the filters; how it works; organizers.
   Topic, country, city and month are chosen in the results' filters only: no second list of them on this page.
   DESIGN PREVIEW — reads sample data (see ../sample-data.ts); search, filters and saving work on it so the flow can be tried. */

const TABS = ["All open", "Closing soon", "Happening soon", "Newly added", "Featured"] as const;
type Tab = (typeof TABS)[number];
const MODES: ("All" | Attendance)[] = ["All", "In person", "Online", "Hybrid"];
const WINDOWS = [{ label: "Any time", days: 0 }, { label: "Within 7 days", days: 7 }, { label: "Within 30 days", days: 30 }, { label: "Within 90 days", days: 90 }];
const LEGEND = "mb-2.5 text-[12px] font-bold uppercase tracking-[0.08em] text-ink-faint";

/** Counts of a value across calls, A–Z. */
function countBy(calls: SmartCall[], pick: (c: SmartCall) => string[]): [string, number][] {
  const m = new Map<string, number>();
  calls.forEach((c) => new Set(pick(c).filter(Boolean)).forEach((v) => m.set(v, (m.get(v) ?? 0) + 1)));
  return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]));
}
const byCount = (list: [string, number][]) => [...list].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));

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
  const [ready, setReady] = useState(false);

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
      setCalls(list);
      setReady(true);
      // The sections above grow once the calls are in, so the browser's own jump to #results lands too high.
      if (window.location.hash === "#results") setTimeout(() => document.getElementById("results")?.scrollIntoView({ behavior: "smooth" }), 300);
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
  const countryOptions = useMemo(() => {
    const list = countBy(open, (c) => [c.country]);
    return { names: list.map(([c]) => c), counts: Object.fromEntries(list.map(([c, n]) => [c, String(n)])) };
  }, [open]);
  const cities = useMemo(() => countBy(open, (c) => [c.city]), [open]);
  const topicCounts = useMemo(() => countBy(open, (c) => c.topics), [open]);
  const monthCounts = useMemo(() => countBy(open, (c) => [monthKey(c.start)]).sort((a, b) => a[0].localeCompare(b[0])), [open]);
  const popularTopics = byCount(topicCounts).slice(0, 4);
  const cityTiles = useMemo(() => byCount(cities.filter(([c]) => c)).map(([c, n]): [string, number, string] => [c, n, open.find((x) => x.city === c)?.country ?? ""]), [cities, open]);
  const subjectCounts = useMemo(() => Object.fromEntries(countBy(open, (c) => [c.subject])), [open]);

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
    ...(country ? [{ label: country, country: true, clear: () => setCountry("") }] : []),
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
  const pick = (kind: "Topic" | "City", value: string) => {
    resetAll();
    if (kind === "Topic") setTopics([value]);
    if (kind === "City") setCity(value);
    toResults();
  };
  const pickSubject = (v: string) => { resetAll(); setSubjects([v]); toResults(); };
  const pickOnline = () => { resetAll(); setMode("Online"); toResults(); };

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
      <div className="flex flex-col gap-2">
        <span className="text-[12px] font-bold uppercase tracking-[0.08em] text-ink-faint">Country</span>
        <CountrySelect value={country} onChange={(c) => { setCountry(c); setCity(""); }} placeholder="Any country" emptyLabel="Any country" ariaLabel="Country" options={countryOptions.names} details={countryOptions.counts} className="h-11 w-full rounded-[10px] border border-border-strong px-3 text-[15px]" />
      </div>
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

  return (
    <div ref={root} className={`${fontClass} min-h-screen bg-canvas text-ink`}>
      <SiteHeader />

      <ListingHero calls={open} query={query} place={place} onQuery={setQuery} onPlace={setPlace} onSearch={toResults} popular={popularTopics} onTopic={(t) => pick("Topic", t)} />

      <ClosingSoon calls={open} />
      <Destinations cities={cityTiles} onCity={(c) => pick("City", c)} online={open.filter((c) => c.mode === "Online").length} onOnline={pickOnline} />
      <Fields counts={subjectCounts} onSubject={pickSubject} />

      <main id="results" className="mx-auto max-w-[1240px] scroll-mt-[calc(var(--site-nav-h,72px)+16px)] px-6 pb-8 pt-24 sm:px-8">
        <div data-rise className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-3">
            <span className="sc-mono text-[12px] font-bold tracking-[0.16em] text-primary">ALL OPEN CALLS</span>
            <h2 className="m-0 text-[32px] font-extrabold leading-[1.05] tracking-[-0.03em] sm:text-[44px]">Find the one <span className="lp-grad">made for your paper.</span></h2>
          </div>
          <div className="flex items-center gap-3 text-sm text-ink-soft">
            <span><b className="text-ink">{calls ? shown.length : "…"}</b> of {open.length} open {open.length === 1 ? "call" : "calls"}</span>
            <label className="flex items-center gap-2">Sort
              <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className="h-10 rounded-[12px] border border-border-strong bg-white px-2.5 text-sm text-ink">
                <option value="deadline">Deadline: soonest</option><option value="event">Event date: soonest</option><option value="new">Newly added</option>
              </select>
            </label>
          </div>
        </div>

        <div className="flex flex-wrap items-start gap-8">
          <div className="w-full lg:hidden">
            <button type="button" onClick={() => setFiltersOpen((o) => !o)} aria-expanded={filtersOpen} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border-strong bg-white px-4 text-[15px] font-semibold">
              <SlidersHorizontal size={17} aria-hidden="true" /> Refine{chips.length ? ` (${chips.length})` : ""}
            </button>
            {filtersOpen && <div className="mt-4">{filters}</div>}
          </div>
          <div className="hidden w-[280px] shrink-0 lg:block">{filters}</div>

          <section aria-label="Open calls" className="flex min-w-0 flex-[999_1_600px] flex-col gap-5">
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Show">
              {TABS.map((t) => (
                <button key={t} type="button" aria-pressed={tab === t} onClick={() => setTab(t)} className={`h-10 rounded-full px-4 text-sm font-semibold transition-colors ${tab === t ? "bg-ink text-white" : "border border-border-strong bg-white text-ink-soft hover:border-ink hover:text-ink"}`}>{t}</button>
              ))}
            </div>

            {monthCounts.length > 0 && (
              <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Event month">
                <button type="button" aria-pressed={months.length === 0} onClick={() => setMonths([])} className={`h-9 shrink-0 rounded-full border px-3.5 text-[13px] font-semibold transition-colors ${months.length === 0 ? "border-primary bg-primary-soft text-primary" : "border-border bg-white text-ink-soft hover:border-primary"}`}>Any month</button>
                {monthCounts.map(([k, n]) => {
                  const on = months.includes(k);
                  return (
                    <button key={k} type="button" aria-pressed={on} onClick={() => setMonths(toggle(months, k))} className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-semibold transition-colors ${on ? "border-primary bg-primary-soft text-primary" : "border-border bg-white text-ink-soft hover:border-primary"}`}>
                      {monthLabel(k)}<span className="text-[11px] opacity-70">{n}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {chips.length > 0 && (
              <div className="flex flex-wrap gap-2 text-[13px]">
                {chips.map((c) => (
                  <span key={c.label} className="inline-flex items-center gap-1 rounded-full bg-primary-soft py-1 pl-3 pr-1 font-semibold text-primary">
                    <span>{"country" in c ? <CountryName country={c.label} /> : c.label}</span>
                    <button type="button" onClick={c.clear} aria-label={`Remove filter ${c.label}`} className="inline-flex h-6 w-6 items-center justify-center rounded-full hover:bg-primary-soft-hover"><X size={14} aria-hidden="true" /></button>
                  </span>
                ))}
                <button type="button" onClick={clearAll} className="px-2 font-semibold text-ink-soft hover:text-primary hover:underline">Clear all</button>
              </div>
            )}

            {calls && shown.length === 0 && (
              <div className="flex flex-col items-center gap-3 rounded-[24px] border border-dashed border-border-strong bg-white p-12 text-center">
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-soft text-primary"><Search size={24} aria-hidden="true" /></span>
                <p className="m-0 text-lg font-bold">No calls match these filters.</p>
                <button type="button" onClick={resetAll} className="text-sm font-semibold text-primary hover:underline">Clear filters and search</button>
              </div>
            )}

            <div className="grid gap-5 sm:grid-cols-2">
              {shown.map((c) => <EventCard key={c.slug} call={c} saved={saved.includes(c.slug)} onSave={() => setSaved(toggle(saved, c.slug))} />)}
            </div>
          </section>
        </div>
      </main>

      <HowItWorks />

      <OrganizerCta />

      <SmartCfpFooter />
    </div>
  );
}
