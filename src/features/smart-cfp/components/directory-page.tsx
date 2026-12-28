"use client";

import { Search, SlidersHorizontal, X } from "lucide-react";
import { useRef, useState } from "react";
import { CountryName } from "@/components/ui/country-name";
import { CountrySelect } from "@/components/ui/country-select";
import { EVENT_TYPES, INDEXES, SUBJECTS, monthLabel } from "../sample-data";
import { SearchField } from "./designs/filter-bar";
import { MODES, TABS, WINDOWS, countBy, toggle, type Listing } from "./use-listing";
import { useRise } from "./motion";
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

const LEGEND = "mb-2.5 text-[0.75rem] font-bold uppercase tracking-[0.08em] text-ink-faint";

export function DirectoryPage({ listing }: { listing: Listing }) {
  const root = useRef<HTMLDivElement>(null);
  const {
    calls, open, shown, query, setQuery, place, setPlace, tab, setTab, subjects, setSubjects, topics, setTopics, types, setTypes, mode,
    setMode, country, setCountry, city, setCity, months, setMonths, range, setRange, draft, setDraft, windowDays, setWindowDays,
    indexes, setIndexes, sort, setSort, saved, setSaved, countryOptions, cities, topicCounts, monthCounts, popularTopics, cityTiles,
    subjectCounts, chips, clearAll, resetAll, pick, pickSubject, pickOnline, toResults,
  } = listing;
  const [topicSearch, setTopicSearch] = useState("");
  const [allTopics, setAllTopics] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  useRise(root, shown);

  const visibleTopics = topicCounts.filter(([t]) => t.toLowerCase().includes(topicSearch.trim().toLowerCase()));
  const topicList = allTopics || topicSearch ? visibleTopics : visibleTopics.slice(0, 6);
  const count = (n: number) => <span className="sc-mono ml-auto text-[0.75rem] text-ink-faint">{n}</span>;

  const filters = (
    <aside aria-label="Filters" className="flex flex-col gap-6 rounded-[22px] border border-border bg-white p-6">
      <div className="flex items-center justify-between">
        <span className="sc-display text-lg font-semibold">Refine</span>
        <button type="button" onClick={clearAll} className="text-sm font-medium text-primary hover:underline">Clear all</button>
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className={LEGEND}>Topic</legend>
        <label className="mb-1 flex h-10 items-center gap-2 rounded-[10px] border border-border-strong px-3 text-ink-faint focus-within:border-primary">
          <Search size="0.9375rem" aria-hidden="true" /><span className="sr-only">Find a topic</span>
          <input value={topicSearch} onChange={(e) => setTopicSearch(e.target.value)} placeholder="Find a topic" className="h-full w-full border-0 bg-transparent text-[0.875rem] text-ink outline-none placeholder:text-ink-faint" />
        </label>
        {topicList.map(([t, n]) => (
          <label key={t} className="flex min-h-7 items-center gap-2.5 text-[0.9375rem]"><input type="checkbox" checked={topics.includes(t)} onChange={() => setTopics(toggle(topics, t))} className="h-[1.125rem] w-[1.125rem] accent-[var(--primary)]" />{t}{count(n)}</label>
        ))}
        {topicSearch && visibleTopics.length === 0 && <span className="text-sm text-ink-soft">No topic matches “{topicSearch}”.</span>}
        {!topicSearch && visibleTopics.length > 6 && (
          <button type="button" onClick={() => setAllTopics(!allTopics)} className="self-start text-sm font-semibold text-primary hover:underline">{allTopics ? "Show fewer" : `Show all ${visibleTopics.length} topics`}</button>
        )}
      </fieldset>
      <fieldset className="flex flex-col gap-2">
        <legend className={LEGEND}>Subject area</legend>
        {SUBJECTS.map((s) => (
          <label key={s} className="flex min-h-7 items-center gap-2.5 text-[0.9375rem]"><input type="checkbox" checked={subjects.includes(s)} onChange={() => setSubjects(toggle(subjects, s))} className="h-[1.125rem] w-[1.125rem] accent-[var(--primary)]" />{s}</label>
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
            <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)} className={`h-9 rounded-[9px] text-[0.8125rem] transition-colors ${mode === m ? "bg-white font-semibold text-ink shadow-sm" : "text-ink-soft hover:text-ink"}`}>{m}</button>
          ))}
        </div>
      </fieldset>
      <div className="flex flex-col gap-2">
        <span className="text-[0.75rem] font-bold uppercase tracking-[0.08em] text-ink-faint">Country</span>
        <CountrySelect value={country} onChange={(c) => { setCountry(c); setCity(""); }} placeholder="Any country" emptyLabel="Any country" ariaLabel="Country" options={countryOptions.names} details={countryOptions.counts} className="h-11 w-full rounded-[10px] border border-border-strong px-3 text-[0.9375rem]" />
      </div>
      <label className="flex flex-col gap-2">
        <span className="text-[0.75rem] font-bold uppercase tracking-[0.08em] text-ink-faint">City</span>
        <select value={city} onChange={(e) => setCity(e.target.value)} className="h-11 rounded-[10px] border border-border-strong bg-white px-3 text-[0.9375rem]">
          <option value="">Any city</option>
          {(country ? countBy(open.filter((c) => c.country === country), (c) => [c.city]) : cities).map(([c, n]) => <option key={c} value={c}>{c} ({n})</option>)}
        </select>
      </label>
      <fieldset className="flex flex-col gap-2">
        <legend className={LEGEND}>Event dates</legend>
        <div className="grid grid-cols-2 gap-2">
          <label className="flex flex-col gap-1 text-[0.8125rem] text-ink-soft">From<input type="date" value={draft.from} max={draft.to || undefined} onChange={(e) => setDraft({ ...draft, from: e.target.value })} className="h-10 rounded-[10px] border border-border-strong bg-white px-2 text-[0.875rem] text-ink" /></label>
          <label className="flex flex-col gap-1 text-[0.8125rem] text-ink-soft">To<input type="date" value={draft.to} min={draft.from || undefined} onChange={(e) => setDraft({ ...draft, to: e.target.value })} className="h-10 rounded-[10px] border border-border-strong bg-white px-2 text-[0.875rem] text-ink" /></label>
        </div>
        <button type="button" onClick={() => setRange(draft)} disabled={draft.from === range.from && draft.to === range.to} className="h-10 rounded-[10px] bg-navy text-sm font-semibold text-white transition-colors hover:bg-primary disabled:cursor-default disabled:opacity-40 disabled:hover:bg-navy">Apply dates</button>
      </fieldset>
      <fieldset className="flex flex-col gap-2">
        <legend className={LEGEND}>Paper deadline</legend>
        {WINDOWS.map((w) => (
          <label key={w.label} className="flex min-h-7 items-center gap-2.5 text-[0.9375rem]"><input type="radio" name="sc-window" checked={windowDays === w.days} onChange={() => setWindowDays(w.days)} className="h-[1.125rem] w-[1.125rem] accent-[var(--primary)]" />{w.label}</label>
        ))}
      </fieldset>
      <fieldset className="flex flex-col gap-2">
        <legend className={LEGEND}>Indexed in</legend>
        {INDEXES.map((i) => (
          <label key={i} className="flex min-h-7 items-center gap-2.5 text-[0.9375rem]"><input type="checkbox" checked={indexes.includes(i)} onChange={() => setIndexes(toggle(indexes, i))} className="h-[1.125rem] w-[1.125rem] accent-[var(--primary)]" />{i}</label>
        ))}
      </fieldset>
    </aside>
  );

  return (
    <div ref={root} className={`min-h-screen bg-canvas text-ink`}>
      <ListingHero calls={open} query={query} place={place} onQuery={setQuery} onPlace={setPlace} onSearch={toResults} popular={popularTopics} onTopic={(t) => pick("Topic", t)} />

      <ClosingSoon calls={open} />
      <Destinations cities={cityTiles} onCity={(c) => pick("City", c)} online={open.filter((c) => c.mode === "Online").length} onOnline={pickOnline} />
      <Fields counts={subjectCounts} onSubject={pickSubject} />

      <main id="results" className="mx-auto max-w-[77.5rem] scroll-mt-[calc(var(--site-nav-h,4.5rem)+16px)] px-6 pb-8 pt-24 sm:px-8">
        <div data-rise className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-3">
            <span className="sc-mono text-[0.75rem] font-bold tracking-[0.16em] text-primary">ALL OPEN CALLS</span>
            <h2 className="m-0 text-[2rem] font-extrabold leading-[1.05] tracking-[-0.03em] sm:text-[2.75rem]">Find the one <span className="lp-grad">made for your paper.</span></h2>
          </div>
          <div className="flex items-center gap-3 text-sm text-ink-soft">
            <span><b className="text-ink">{calls ? shown.length : "…"}</b> of {open.length} open {open.length === 1 ? "call" : "calls"}</span>
            <label className="flex items-center gap-2">Sort
              <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className="h-10 w-48 rounded-[12px] border border-border-strong bg-white px-2.5 text-sm text-ink">
                <option value="deadline">Deadline: soonest</option><option value="event">Event date: soonest</option><option value="new">Newly added</option>
              </select>
            </label>
          </div>
        </div>

        <div className="flex flex-wrap items-start gap-8">
          <div className="w-full lg:hidden">
            <button type="button" onClick={() => setFiltersOpen((o) => !o)} aria-expanded={filtersOpen} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border-strong bg-white px-4 text-[0.9375rem] font-semibold">
              <SlidersHorizontal size="1.0625rem" aria-hidden="true" /> Refine{chips.length ? ` (${chips.length})` : ""}
            </button>
            {filtersOpen && <div className="mt-4">{filters}</div>}
          </div>
          <div className="hidden w-[17.5rem] shrink-0 lg:block">{filters}</div>

          <section aria-label="Open calls" className="flex min-w-0 flex-[999_1_37.5rem] flex-col gap-5">
            <SearchField listing={listing} className="[--fb-ink:#1e293b] [--fb-line:#cbd5e1] [--fb-radius:14px]" />
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Show">
              {TABS.map((t) => (
                <button key={t} type="button" aria-pressed={tab === t} onClick={() => setTab(t)} className={`h-10 rounded-full px-4 text-sm font-semibold transition-colors ${tab === t ? "bg-ink text-white" : "border border-border-strong bg-white text-ink-soft hover:border-ink hover:text-ink"}`}>{t}</button>
              ))}
            </div>

            {monthCounts.length > 0 && (
              <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Event month">
                <button type="button" aria-pressed={months.length === 0} onClick={() => setMonths([])} className={`h-9 shrink-0 rounded-full border px-3.5 text-[0.8125rem] font-semibold transition-colors ${months.length === 0 ? "border-primary bg-primary-soft text-primary" : "border-border bg-white text-ink-soft hover:border-primary"}`}>Any month</button>
                {monthCounts.map(([k, n]) => {
                  const on = months.includes(k);
                  return (
                    <button key={k} type="button" aria-pressed={on} onClick={() => setMonths(toggle(months, k))} className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[0.8125rem] font-semibold transition-colors ${on ? "border-primary bg-primary-soft text-primary" : "border-border bg-white text-ink-soft hover:border-primary"}`}>
                      {monthLabel(k)}<span className="text-[0.6875rem] opacity-70">{n}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {chips.length > 0 && (
              <div className="flex flex-wrap gap-2 text-[0.8125rem]">
                {chips.map((c) => (
                  <span key={c.label} className="inline-flex items-center gap-1 rounded-full bg-primary-soft py-1 pl-3 pr-1 font-semibold text-primary">
                    <span>{"country" in c ? <CountryName country={c.label} /> : c.label}</span>
                    <button type="button" onClick={c.clear} aria-label={`Remove filter ${c.label}`} className="inline-flex h-6 w-6 items-center justify-center rounded-full hover:bg-primary-soft-hover"><X size="0.875rem" aria-hidden="true" /></button>
                  </span>
                ))}
                <button type="button" onClick={clearAll} className="px-2 font-semibold text-ink-soft hover:text-primary hover:underline">Clear all</button>
              </div>
            )}

            {calls && shown.length === 0 && (
              <div className="flex flex-col items-center gap-3 rounded-[24px] border border-dashed border-border-strong bg-white p-12 text-center">
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-soft text-primary"><Search size="1.5rem" aria-hidden="true" /></span>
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
    </div>
  );
}
