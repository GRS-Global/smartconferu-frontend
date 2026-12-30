"use client";

import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as RPointerEvent } from "react";
import Link from "next/link";
import { CountryName } from "@/features/smart-cfp/components/place-name";
import { EVENT_TYPES, INDEXES, SUBJECTS, callPhoto, daysLeft, monthDay, monthLabel, recentlyUpdated, shortDate, type SmartCall } from "../sample-data";
import { MODES, TABS, WINDOWS, countBy, toggle, type Listing } from "./use-listing";
import { useReducedMotion } from "./motion";
import { FollowText } from "./follow-text";

/* "Find your next call.": the directory sheet of the design file. A white sheet with rounded top corners; on the left the "Refine"
   filters (main ones open, the rest under "More filters"), on the right the search, the tabs, the count + sort and the call cards. */

function Card({ call, saved, onSave, index }: { call: SmartCall; saved: boolean; onSave: () => void; index: number }) {
  const reduce = useReducedMotion();
  const photo = callPhoto(call);
  const left = daysLeft(call.deadline);
  const { mon, day } = monthDay(call.start);
  const online = call.mode === "Online";
  const tilt = (e: RPointerEvent<HTMLElement>) => {
    if (reduce || e.pointerType !== "mouse") return;
    const el = e.currentTarget, r = el.getBoundingClientRect();
    el.style.setProperty("--ry", `${((e.clientX - r.left) / r.width - 0.5) * 9}deg`);
    el.style.setProperty("--rx", `${(0.5 - (e.clientY - r.top) / r.height) * 9}deg`);
  };
  const flat = (e: RPointerEvent<HTMLElement>) => { e.currentTarget.style.setProperty("--rx", "0deg"); e.currentTarget.style.setProperty("--ry", "0deg"); };
  return (
    <article className={`sh-card${call.featured ? " promo" : ""}`} style={{ animationDelay: `${Math.min(index, 6) * 0.07}s` }} onPointerMove={tilt} onPointerLeave={flat}>
      <div className={`sh-im${photo ? "" : " lp-online"}`} role="img" aria-label={photo ? photo.landmark : "Online event"} style={photo ? ({ backgroundImage: `url("${photo.src}")` } as CSSProperties) : undefined}>
        <span className="sh-dtb">{mon.toUpperCase()}<b>{day}</b></span>
        {call.featured && <span className="sh-promo" title="Promoted: the organizer paid to show this call first">Promoted</span>}
        <button type="button" className="sh-heart" onClick={onSave} aria-pressed={saved} aria-label={`Save ${call.acronym}`}>{saved ? "♥" : "♡"}</button>
        {!online && <span className="sh-bg"><i>{call.mode}</i></span>}
      </div>
      <div className="sh-bd">
        <div className="sh-pl">{call.country ? (call.city && call.city !== call.country ? <><span>{call.city}</span><span>, <CountryName country={call.country} /></span></> : <span><CountryName country={call.country} /></span>) : call.city ? <span>{call.city}</span> : "Online"}</div>
        <h3><Link href={`/smart-cfp/${call.slug}`}>{call.title}</Link></h3>
        <div className="sh-ft"><span>Deadline <b>{shortDate(call.deadline).replace(/ \d{4}$/, "")}</b></span><span className={`sh-lf${left <= 14 ? " h" : ""}`}>{left === 0 ? "Closes today" : `${left} days left`}</span></div>
        <div className={`sh-up${recentlyUpdated(call) ? " new" : ""}`}>{recentlyUpdated(call) ? "● Recently updated" : "Updated"} {shortDate(call.updated).replace(/ \d{4}$/, "")}</div>
      </div>
    </article>
  );
}

export function DirectorySheet({ listing }: { listing: Listing }) {
  const {
    calls, open, shown, query, setQuery, tab, setTab, subjects, setSubjects, topics, setTopics, types, setTypes, mode, setMode, country, setCountry,
    city, setCity, months, setMonths, range, setRange, setDraft, windowDays, setWindowDays, indexes, setIndexes, sort, setSort, saved, setSaved,
    countryOptions, cities, topicCounts, monthCounts, resetAll,
  } = listing;
  const [topicSearch, setTopicSearch] = useState("");
  const [seen, setSeen] = useState(false);
  const head = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const el = head.current;
    if (!el) return undefined;
    const io = new IntersectionObserver((es) => { if (es[0].isIntersecting) { setSeen(true); io.disconnect(); } }, { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const ts = topicSearch.trim().toLowerCase();
  const topicList = topicCounts.filter(([t]) => t.toLowerCase().includes(ts)).slice(0, ts ? 99 : 6);
  const cityOptions = country ? countBy(open.filter((c) => c.country === country), (c) => [c.city]) : cities;
  const setDates = (next: { from: string; to: string }) => { setRange(next); setDraft(next); };

  return (
    <section className="sh" id="results">
      <div className="sh-wrap">
        <h2 ref={head} className={`sh-h${seen ? " in" : ""}`}>
          <span className="wr"><span style={{ ["--i" as string]: 0 }}><FollowText text="Find" /></span></span>{" "}
          <span className="wr"><span style={{ ["--i" as string]: 1 }}><FollowText text="your" /></span></span>{" "}
          <span className="wr"><span style={{ ["--i" as string]: 2 }}><em>next</em></span></span>{" "}
          <span className="wr"><span style={{ ["--i" as string]: 3 }}><em>call.</em></span></span>
        </h2>
        <div className="sh-res">
          <aside className="sh-rf" aria-label="Refine">
            <div className="sh-rf-h"><b>Refine</b><button type="button" className="sh-lnk" onClick={resetAll}>Clear all</button></div>
            <fieldset><legend>Country</legend>
              <select value={country} onChange={(e) => { setCountry(e.target.value); setCity(""); }}>
                <option value="">Any country</option>{countryOptions.names.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </fieldset>
            <fieldset><legend>Attendance</legend>
              <div className="sh-seg">{MODES.map((m) => <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)}>{m}</button>)}</div>
            </fieldset>
            <fieldset><legend>Paper deadline</legend>
              {WINDOWS.map((w) => <label key={w.label}><input type="radio" name="sh-window" checked={windowDays === w.days} onChange={() => setWindowDays(w.days)} /> {w.label}</label>)}
            </fieldset>
            <fieldset><legend>Subject area</legend>
              {SUBJECTS.map((s) => <label key={s}><input type="checkbox" checked={subjects.includes(s)} onChange={() => setSubjects(toggle(subjects, s))} /> {s}</label>)}
            </fieldset>
            <details>
              <summary>More filters</summary>
              <fieldset><legend>Topic</legend>
                <input type="search" placeholder="Find a topic" aria-label="Find a topic" value={topicSearch} onChange={(e) => setTopicSearch(e.target.value)} />
                {topicList.map(([t, n]) => (
                  <label key={t}><input type="checkbox" checked={topics.includes(t)} onChange={() => setTopics(toggle(topics, t))} /> {t} <small className="sh-n">{n}</small></label>
                ))}
                {!ts && <small className="sh-faint">Show all {topicCounts.length} topics (use the search)</small>}
              </fieldset>
              <fieldset><legend>City</legend>
                <select value={city} onChange={(e) => setCity(e.target.value)}>
                  <option value="">Any city</option>{cityOptions.map(([c, n]) => <option key={c} value={c}>{c} ({n})</option>)}
                </select>
              </fieldset>
              <fieldset><legend>Event type</legend>
                {EVENT_TYPES.map((t) => <button key={t} type="button" className="sh-pill sh-pill-m" aria-pressed={types.includes(t)} onClick={() => setTypes(toggle(types, t))}>{t}</button>)}
              </fieldset>
              <fieldset><legend>Event dates</legend>
                <input type="date" aria-label="From" value={range.from} max={range.to || undefined} onChange={(e) => setDates({ ...range, from: e.target.value })} />
                <div style={{ height: "0.375rem" }} />
                <input type="date" aria-label="To" value={range.to} min={range.from || undefined} onChange={(e) => setDates({ ...range, to: e.target.value })} />
              </fieldset>
              <fieldset><legend>Event month</legend>
                <div className="sh-months">
                  <button type="button" className="sh-pill" aria-pressed={months.length === 0} onClick={() => setMonths([])}>Any month</button>
                  {monthCounts.map(([k, n]) => <button key={k} type="button" className="sh-pill" aria-pressed={months.includes(k)} onClick={() => setMonths(toggle(months, k))}>{monthLabel(k)} <small>{n}</small></button>)}
                </div>
              </fieldset>
              <fieldset><legend>Indexed in</legend>
                {INDEXES.map((i) => <label key={i}><input type="checkbox" checked={indexes.includes(i)} onChange={() => setIndexes(toggle(indexes, i))} /> {i}</label>)}
              </fieldset>
            </details>
          </aside>

          <div className="sh-main">
            <label htmlFor="sh-q" className="sr-only">Search the calls</label>
            <input id="sh-q" className="sh-q" type="search" placeholder="Topic, conference, city or country" value={query} onChange={(e) => setQuery(e.target.value)} />
            <div className="sh-row" role="group" aria-label="Show">
              {TABS.map((t) => <button key={t} type="button" className="sh-pill" aria-pressed={tab === t} onClick={() => setTab(t)}>{t}</button>)}
            </div>
            <div className="sh-bar">
              <b>{calls ? shown.length : "…"} of {open.length} open calls</b>
              <label>Sort{" "}
                <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}>
                  <option value="deadline">Deadline: soonest</option><option value="event">Event date: soonest</option><option value="new">Newly added</option><option value="updated">Recently updated</option>
                </select>
              </label>
            </div>
            {shown.some((c) => c.featured) && <p className="sh-promo-note"><span aria-hidden="true">★</span> Promoted calls are paid placements and are shown first.</p>}
            <div className="sh-grid">
              {calls && shown.length === 0 && (
                <div className="sh-none"><b>No calls match.</b><br /><small>Try fewer filters.</small> <button type="button" className="sh-lnk" onClick={resetAll}>Clear all</button></div>
              )}
              {shown.map((c, i) => <Card key={c.slug} call={c} index={i} saved={saved.includes(c.slug)} onSave={() => setSaved(toggle(saved, c.slug))} />)}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
