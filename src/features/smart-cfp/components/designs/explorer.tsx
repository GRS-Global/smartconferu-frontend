"use client";

import { ArrowRight, CalendarDays, ChevronDown, Laptop, MapPin, Search, SlidersHorizontal, X } from "lucide-react";
import Link from "next/link";
import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import { CountryFlag } from "@/components/ui/country-flag";
import { CountryName, PlaceName } from "@/features/smart-cfp/components/place-name";
import { countryCodeOf } from "@/lib/country-codes";
import { EVENT_TYPES, INDEXES, SUBJECTS, callPhoto, daysLeft, monthLabel, shortDate, type SmartCall } from "../../sample-data";
import { dateSpan } from "../tickets";
import { MODES, WINDOWS, byCount, countBy, toggle, type Listing } from "../use-listing";
import { CityPanels } from "./city-panels";
import { ActiveFilters, NoCalls, Option, SaveButton, useDismiss } from "./filter-bar";
import { hanken } from "./fonts";

/* Design 2 — Explorer. Opens on the conference cities (city-panels.tsx), then the way people already book a trip: what, where and when in one bar on top, filters down the side, clear results.
   What the bar asks is not asked again at the side. On phones the filters open as a sheet. */

const VARS = { "--fb-ink": "#0d1b3e", "--fb-line": "#b7c2d8", "--fb-radius": "999px" } as CSSProperties;

function Segment({ label, icon, value, empty, children }: { label: string; icon: ReactNode; value: ReactNode; empty: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useDismiss(open, setOpen, root, button);
  return (
    <div ref={root} className="relative border-t border-[#dbe2ee] lg:w-[14.375rem] lg:border-l lg:border-t-0">
      <button ref={button} type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex h-[4.25rem] w-full cursor-pointer items-center gap-3 rounded-[14px] px-5 text-left hover:bg-[#f0f4ff] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#1140d6]">
        {icon}
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-sm font-semibold text-[#4b5a7a]">{label}</span>
          <span className={`truncate text-[1.0625rem] ${value ? "font-bold" : "font-medium"}`}>{value || empty}</span>
        </span>
        <ChevronDown size="1.125rem" aria-hidden="true" className={`shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && <div role="group" aria-label={label} className="absolute left-0 right-0 top-full z-30 mt-2 max-h-[22.5rem] overflow-y-auto rounded-[14px] border border-[#dbe2ee] bg-white p-2 shadow-[0_24px_60px_-20px_rgba(13,27,62,.5)] lg:left-auto lg:w-[18.125rem]">
        {children}
        <button type="button" onClick={() => { setOpen(false); button.current?.focus(); }} className="mt-2 h-11 w-full cursor-pointer rounded-[10px] bg-[#e6edff] font-bold text-[#1140d6]">Done</button>
      </div>}
    </div>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="m-0 min-w-0 border-0 border-t border-solid border-[#dbe2ee] p-0 pb-4 pt-4 first:border-t-0 first:pt-0">
      <legend className="float-left mb-1 w-full px-2 text-[1.0625rem] font-bold">{title}</legend>
      <div className="clear-both text-base">{children}</div>
    </fieldset>
  );
}

function Filters({ listing: l, id }: { listing: Listing; id: string }) {
  const [all, setAll] = useState(false);
  const topics = byCount(l.topicCounts);
  // The ones in use stay in sight when the list is short.
  const some = all ? topics : topics.filter(([t], i) => i < 6 || l.topics.includes(t));
  const count = (pick: (c: SmartCall) => string[]) => Object.fromEntries(countBy(l.open, pick));
  const modes = count((c) => [c.mode]), types = count((c) => [c.type]), indexes = count((c) => c.indexing);
  return (
    <>
      <Group title="Time left to submit">{WINDOWS.map((w) => <Option key={w.label} radio name={`${id}-window`} on={l.windowDays === w.days} onPick={() => l.setWindowDays(w.days)} count={l.open.filter((c) => !w.days || daysLeft(c.deadline) <= w.days).length}>{w.label}</Option>)}</Group>
      <Group title="Attendance">{MODES.map((m) => <Option key={m} radio name={`${id}-mode`} on={l.mode === m} onPick={() => l.setMode(m)} count={m === "All" ? l.open.length : modes[m] ?? 0}>{m === "All" ? "Any" : m}</Option>)}</Group>
      <Group title="Field">{SUBJECTS.filter((s) => l.subjectCounts[s] || l.subjects.includes(s)).map((s) => <Option key={s} on={l.subjects.includes(s)} onPick={() => l.setSubjects(toggle(l.subjects, s))} count={l.subjectCounts[s] ?? 0}>{s}</Option>)}</Group>
      <Group title="Topic">
        {some.map(([t, n]) => <Option key={t} on={l.topics.includes(t)} onPick={() => l.setTopics(toggle(l.topics, t))} count={n}>{t}</Option>)}
        {topics.length > 6 && <button type="button" aria-expanded={all} onClick={() => setAll(!all)} className="min-h-11 cursor-pointer px-2 font-bold text-[#1140d6] hover:underline">{all ? "Show fewer" : `Show all ${topics.length} topics`}</button>}
      </Group>
      <Group title="Event type">{EVENT_TYPES.filter((t) => types[t] || l.types.includes(t)).map((t) => <Option key={t} on={l.types.includes(t)} onPick={() => l.setTypes(toggle(l.types, t))} count={types[t] ?? 0}>{t}</Option>)}</Group>
      <Group title="Indexed in">{INDEXES.filter((i) => indexes[i] || l.indexes.includes(i)).map((i) => <Option key={i} on={l.indexes.includes(i)} onPick={() => l.setIndexes(toggle(l.indexes, i))} count={indexes[i] ?? 0}>{i}</Option>)}</Group>
    </>
  );
}

function Result({ call, listing }: { call: SmartCall; listing: Listing }) {
  const photo = callPhoto(call);
  const left = daysLeft(call.deadline);
  return (
    <li className="group relative grid overflow-hidden rounded-[18px] border border-[#dbe2ee] bg-white transition-shadow hover:shadow-[0_22px_44px_-26px_rgba(13,27,62,.55)] sm:grid-cols-[220px_minmax(0,1fr)] xl:grid-cols-[230px_minmax(0,1fr)_13.25rem]">
      {photo
        ? <span role="img" aria-label={photo.landmark} title={photo.credit ? `${photo.landmark}, photo: ${photo.credit}, ${photo.license}` : photo.landmark} className="block h-[10.625rem] bg-cover bg-center sm:row-span-2 sm:h-full xl:row-span-1" style={{ backgroundImage: `url("${photo.src}")` }} />
        : <span className="flex h-[10.625rem] flex-col items-center justify-center gap-1 bg-[#dfe8ff] text-lg font-bold text-[#1140d6] sm:row-span-2 sm:h-full xl:row-span-1"><Laptop size="4.75rem" strokeWidth={1.4} aria-hidden="true" />Join online</span>}
      <div className="flex flex-col gap-1.5 p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <Link href={`/smart-cfp/${call.slug}`} className="flex-1 text-[1.375rem] font-bold leading-[1.2] tracking-[-0.01em] outline-none after:absolute after:inset-0 after:rounded-[18px] group-hover:text-[#1140d6] focus-visible:after:outline-3 focus-visible:after:-outline-offset-3 focus-visible:after:outline-[#1140d6]">{call.title}</Link>
          <SaveButton call={call} listing={listing} className="-mr-2 -mt-2 text-[#1140d6] hover:bg-[#e6edff]" />
        </div>
        <span className="text-[1.0625rem] font-semibold"><PlaceName parts={[call.city]} country={call.country} empty="Online" /></span>
        <span className="text-base text-[#4b5a7a]">{call.type}, {dateSpan(call)}</span>
        <span className="text-base text-[#4b5a7a]">{call.topics.join(", ")}</span>
        {call.indexing.length > 0 && <span className="text-base text-[#4b5a7a]">Indexed in {call.indexing.join(", ")}</span>}
      </div>
      <div className="flex items-center justify-between gap-4 border-t border-[#dbe2ee] px-5 py-4 sm:px-6 xl:flex-col xl:items-stretch xl:justify-center xl:border-l xl:border-t-0 xl:px-5 xl:text-center">
        <span className="flex flex-col"><b className={`text-[1.3125rem] leading-tight ${left <= 15 ? "text-[#c01f2e]" : ""}`}>{left === 0 ? "Last day" : `${left} ${left === 1 ? "day" : "days"} left`}</b><span className="whitespace-nowrap text-[0.9375rem] text-[#4b5a7a]">Submit by {shortDate(call.deadline)}</span></span>
        <span aria-hidden="true" className="inline-flex h-11 items-center justify-center rounded-[10px] bg-[#1140d6] px-5 font-bold text-white">View call</span>
      </div>
    </li>
  );
}

export function ExplorerDesign({ listing: l }: { listing: Listing }) {
  const sheet = useRef<HTMLDialogElement>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const cities = l.country ? countBy(l.open.filter((c) => c.country === l.country), (c) => [c.city]) : [];
  const n = l.shown.length;
  const results = `${n} ${n === 1 ? "call" : "calls"} for papers`;
  // The filters of the sheet; what, where and when have their own place in the bar.
  const inUse = l.topics.length + l.subjects.length + l.types.length + l.indexes.length + (l.mode !== "All" ? 1 : 0) + (l.windowDays ? 1 : 0);
  return (
    <main className={`${hanken.className} min-h-screen bg-[#eef2fc] pb-16 text-[#0d1b3e]`} style={VARS}>
      <CityPanels calls={l.open} title="Find a stage for your paper" line={`${l.open.length} open calls for papers in ${l.countryOptions.names.filter(Boolean).length} countries and online.`} />

      <div className="mx-auto max-w-[80rem] px-4 sm:px-8">
        <form role="search" onSubmit={(e) => { e.preventDefault(); l.toResults(); }} className="relative z-20 -mt-11 flex flex-col rounded-[20px] bg-white p-2.5 shadow-[0_26px_60px_-24px_rgba(13,27,62,.55),0_0_0_1px_rgba(13,27,62,.1)] lg:flex-row lg:items-center">
          <label className="flex h-[4.25rem] flex-1 shrink-0 items-center gap-3 rounded-[14px] px-5 focus-within:outline-2 focus-within:-outline-offset-2 focus-within:outline-[#1140d6] max-lg:flex-none">
            <Search size="1.375rem" aria-hidden="true" className="shrink-0 text-[#1140d6]" />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-sm font-semibold text-[#4b5a7a]">What</span>
              <input value={l.query} onChange={(e) => l.setQuery(e.target.value)} placeholder="Topic, conference or city" className="w-full border-0 bg-transparent p-0 text-[1.0625rem] font-semibold !outline-none placeholder:font-medium placeholder:text-[#52617f]" />
            </span>
            {l.query && <button type="button" aria-label="Clear the search" onClick={() => l.setQuery("")} className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full hover:bg-[#e6edff]"><X size="1.125rem" aria-hidden="true" /></button>}
          </label>
          <Segment label="Where" icon={<MapPin size="1.375rem" aria-hidden="true" className="shrink-0 text-[#1140d6]" />} empty="Any country" value={l.country && (l.city ? <><CountryFlag code={countryCodeOf(l.country)} outline /> {l.city}</> : <CountryName country={l.country} />)}>
            <Option radio name="ex-country" on={!l.country} onPick={() => { l.setCountry(""); l.setCity(""); }}>Any country</Option>
            {l.countryOptions.names.filter(Boolean).map((c) => <Option key={c} radio name="ex-country" on={l.country === c} onPick={() => { l.setCountry(c); l.setCity(""); }} count={Number(l.countryOptions.counts[c])}><CountryFlag code={countryCodeOf(c)} outline />{c}</Option>)}
            {cities.length > 1 && <><div className="px-2 pb-1 pt-3 text-sm font-semibold text-[#4b5a7a]">City in {l.country}</div><Option radio name="ex-city" on={!l.city} onPick={() => l.setCity("")}>Any city</Option>{cities.map(([c, k]) => <Option key={c} radio name="ex-city" on={l.city === c} onPick={() => l.setCity(c)} count={k}>{c}</Option>)}</>}
          </Segment>
          <Segment label="When" icon={<CalendarDays size="1.375rem" aria-hidden="true" className="shrink-0 text-[#1140d6]" />} empty="Any month" value={l.months.map(monthLabel).join(", ")}>
            {l.monthCounts.map(([m, k]) => <Option key={m} on={l.months.includes(m)} onPick={() => l.setMonths(toggle(l.months, m))} count={k}>{monthLabel(m)}</Option>)}
          </Segment>
          <button type="submit" className="h-14 shrink-0 cursor-pointer rounded-[14px] bg-[#1140d6] px-8 text-lg font-bold text-white hover:bg-[#0c31a8] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#0d1b3e] max-lg:mt-2 lg:ml-2">Search</button>
        </form>

        <div id="results" className="grid scroll-mt-24 gap-x-7 pt-10 lg:grid-cols-[290px_minmax(0,1fr)]">
          <aside aria-label="Filters" className="self-start rounded-[18px] bg-white p-4 max-lg:hidden"><Filters listing={l} id="side" /></aside>
          <section aria-label="Open calls" className="min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
              <h2 className="m-0 text-[1.625rem] font-extrabold tracking-[-0.02em]" aria-live="polite">{results}</h2>
              <div className="flex flex-wrap items-center gap-2.5 text-base">
                <button type="button" onClick={() => { setSheetOpen(true); sheet.current?.showModal(); }} className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-[10px] border border-[#8b99b5] px-4 font-bold lg:hidden"><SlidersHorizontal size="1.125rem" aria-hidden="true" />Filters{inUse > 0 && ` (${inUse})`}</button>
                <label className="flex items-center gap-2"><span className="max-sm:sr-only">Sort by</span>
                  <select value={l.sort} onChange={(e) => l.setSort(e.target.value as Listing["sort"])} className="h-11 w-44 cursor-pointer rounded-[10px] border border-[#8b99b5] bg-white px-3 font-bold">
                    <option value="deadline">Closing first</option><option value="event">Happening first</option><option value="new">Newest listing</option>
                  </select>
                </label>
              </div>
            </div>
            {l.chips.length > 0 && <div className="pb-4"><ActiveFilters listing={l} /></div>}
            <ul className="m-0 flex list-none flex-col gap-4 p-0">{l.shown.map((c) => <Result key={c.slug} call={c} listing={l} />)}</ul>
            {n === 0 && <NoCalls listing={l} />}
            <p className="m-0 flex flex-wrap items-center gap-x-5 gap-y-1 pt-9 text-lg">
              Running a conference?
              <Link href="/smart-cfp/post" className="inline-flex min-h-11 items-center gap-2 font-bold text-[#1140d6] underline underline-offset-4">Post your call for papers <ArrowRight size="1.125rem" aria-hidden="true" /></Link>
            </p>
          </section>
        </div>
      </div>

      <dialog ref={sheet} aria-label="Filters" onClose={() => setSheetOpen(false)} className="m-0 mt-auto h-[88dvh] max-h-none w-full max-w-none rounded-t-[22px] bg-white p-0 text-[#0d1b3e] backdrop:bg-[#0d1b3e]/60">
        {sheetOpen && (
          <div className="flex h-full flex-col">
            <div className="flex items-center justify-between border-b border-[#dbe2ee] py-3 pl-6 pr-3"><span className="text-xl font-extrabold">Filters</span><button type="button" aria-label="Close the filters" onClick={() => sheet.current?.close()} className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full hover:bg-[#e6edff]"><X size="1.375rem" aria-hidden="true" /></button></div>
            <div className="flex-1 overflow-y-auto overscroll-contain p-4"><Filters listing={l} id="sheet" /></div>
            <div className="flex gap-3 border-t border-[#dbe2ee] p-4"><button type="button" onClick={l.clearAll} className="h-13 min-h-12 cursor-pointer px-4 font-bold underline underline-offset-4">Clear all</button><button type="button" onClick={() => sheet.current?.close()} className="min-h-12 flex-1 cursor-pointer rounded-[12px] bg-[#1140d6] text-lg font-bold text-white">Show {n} {n === 1 ? "call" : "calls"}</button></div>
          </div>
        )}
      </dialog>
    </main>
  );
}
