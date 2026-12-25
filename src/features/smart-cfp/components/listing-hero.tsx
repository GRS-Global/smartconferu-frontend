"use client";

import { ArrowRight, BadgeCheck, Clock, MapPin, Search, Sparkles } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { PlaceName } from "@/components/ui/country-name";
import { INDEXES, callPhoto, daysLeft, shortDate, type SmartCall } from "../sample-data";
import { useReducedMotion } from "./motion";

/* The listing hero: "Your research, on stage in <city>". The city word changes every few seconds in step with a fanned stack of photo
   postcards (each one an open call: click it to open the call), with floating badges for the front card. Under the words: the search,
   live numbers and the indexes the listed calls publish in. */

const CYCLE_MS = 3600;

/** A number that counts up once when it first appears (shown straight away with "reduce motion"). */
function CountUp({ to }: { to: number }) {
  const reduce = useReducedMotion();
  const [n, setN] = useState(0);
  useEffect(() => {
    if (reduce) return undefined;
    let raf = 0;
    const t0 = performance.now();
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / 1100);
      setN(Math.round(to * (1 - (1 - k) ** 3)));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [to, reduce]);
  return <>{reduce ? to : n}</>;
}

export function ListingHero({ calls, query, place, onQuery, onPlace, onSearch, popular, onTopic }: {
  calls: SmartCall[];
  query: string;
  place: string;
  onQuery: (v: string) => void;
  onPlace: (v: string) => void;
  onSearch: () => void;
  popular: [string, number][];
  onTopic: (t: string) => void;
}) {
  const reduce = useReducedMotion();
  const spot = calls.filter((c) => callPhoto(c)).slice(0, 6);
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (reduce || paused || spot.length <= 1) return undefined;
    const t = setInterval(() => setActive((a) => (a + 1) % spot.length), CYCLE_MS);
    return () => clearInterval(t);
  }, [reduce, paused, spot.length]);

  const front = spot.length ? spot[active % spot.length] : null;
  const frontLeft = front ? daysLeft(front.deadline) : 0;
  const countries = new Set(calls.map((c) => c.country).filter(Boolean)).size;
  const closing = calls.filter((c) => daysLeft(c.deadline) <= 30).length;
  const submit = (e: FormEvent) => { e.preventDefault(); onSearch(); };

  return (
    <section className="lp-hero">
      <div className="lp-aurora lp-aurora-a" aria-hidden="true" />
      <div className="lp-aurora lp-aurora-b" aria-hidden="true" />
      <div className="lp-aurora lp-aurora-c" aria-hidden="true" />
      <div className="lp-gridlines" aria-hidden="true" />

      <div className="mx-auto grid max-w-[77.5rem] items-center gap-14 px-6 pb-20 pt-14 sm:px-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,.9fr)] lg:pb-24 lg:pt-20">
        <div className="flex flex-col gap-7">
          <span className="inline-flex w-fit items-center gap-2 rounded-full border border-primary-soft-border bg-white/70 py-1.5 pl-1.5 pr-4 text-[0.8125rem] font-semibold text-ink shadow-sm backdrop-blur">
            <span className="rounded-full bg-primary px-2.5 py-0.5 text-[0.6875rem] font-bold text-white">NEW</span>
            Smart CFP · {calls.length} open calls for papers
          </span>

          <h1 className="lp-h1 m-0 text-[3rem] text-ink sm:text-[4.5rem]">
            Your research,<br />on stage in{" "}
            {front
              ? <span key={front.slug} className="lp-word lp-grad sc-display italic">{front.city}.</span>
              : <span className="lp-grad sc-display italic">the world.</span>}
          </h1>

          <p className="m-0 max-w-[33.75rem] text-[1.125rem] leading-relaxed text-ink-soft">
            Discover <span className="lp-underline font-semibold text-ink">open calls for papers</span> from conferences worldwide. Compare deadlines, fees and indexing, then submit straight from Smartconferu.
          </p>

          <form role="search" onSubmit={submit} className="lp-search flex w-full max-w-[40rem] flex-wrap gap-1 rounded-[22px] bg-white p-2">
            <label className="flex flex-[2_1_12.5rem] items-center gap-2.5 px-3.5 text-ink-faint">
              <Search size="1.25rem" aria-hidden="true" /><span className="sr-only">Keyword</span>
              <input value={query} onChange={(e) => onQuery(e.target.value)} placeholder="Topic, conference or acronym" className="h-12 w-full border-0 bg-transparent text-base text-ink outline-none placeholder:text-ink-faint" />
            </label>
            <label className="flex flex-[1_1_9.375rem] items-center gap-2 border-border px-3.5 text-ink-faint sm:border-l">
              <MapPin size="1.125rem" aria-hidden="true" /><span className="sr-only">City, country or online</span>
              <input value={place} onChange={(e) => onPlace(e.target.value)} placeholder="City or online" className="h-12 w-full border-0 bg-transparent text-base text-ink outline-none placeholder:text-ink-faint" />
            </label>
            <button type="submit" className="inline-flex h-[3.25rem] flex-[1_1_auto] items-center justify-center gap-2 rounded-[16px] bg-ink px-6 text-base font-semibold text-white transition-colors hover:bg-primary sm:flex-none">
              Find calls <ArrowRight size="1.125rem" aria-hidden="true" />
            </button>
          </form>

          {popular.length > 0 && (
            <div className="-mt-2 flex flex-wrap items-center gap-2 text-[0.8125rem]">
              <span className="text-ink-faint">Trending:</span>
              {popular.map(([t]) => (
                <button key={t} type="button" onClick={() => onTopic(t)} className="rounded-full border border-border-strong bg-white/70 px-3 py-1.5 font-medium text-ink backdrop-blur transition-colors hover:border-primary hover:text-primary">{t}</button>
              ))}
            </div>
          )}

          <dl className="m-0 grid max-w-[35rem] grid-cols-3 gap-4 border-t border-border pt-6">
            {[[calls.length, "Open calls"], [countries, "Countries"], [closing, "Closing in 30 days"]].map(([n, label]) => (
              <div key={label} className="flex flex-col gap-1">
                <dt className="order-2 text-[0.8125rem] text-ink-soft">{label}</dt>
                <dd className="order-1 m-0 text-[2.125rem] font-extrabold leading-none tracking-[-0.03em] text-ink"><CountUp to={Number(n)} /></dd>
              </div>
            ))}
          </dl>
        </div>

        {/* The postcard stack */}
        <div className="relative mx-auto w-full max-w-[28.75rem]" onPointerEnter={() => setPaused(true)} onPointerLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
          <div className="lp-stack aspect-[4/5] w-full">
            {spot.map((c, i) => {
              const pos = (i - active + spot.length) % spot.length;
              const photo = callPhoto(c);
              return (
                <Link
                  key={c.slug} href={`/smart-cfp/${c.slug}`} data-pos={pos <= 2 ? String(pos) : "hidden"} data-cursor="Open" tabIndex={pos === 0 ? 0 : -1} aria-hidden={pos !== 0}
                  className="lp-card" style={{ backgroundImage: photo ? `url("${photo.src}")` : undefined }}
                  title={photo?.credit ? `${photo.landmark} · photo: ${photo.credit}, ${photo.license}` : undefined}
                >
                  <span className="lp-card-shade" />
                  <span className="absolute left-5 top-5 rounded-full bg-white/20 px-3 py-1 text-[0.75rem] font-semibold text-white backdrop-blur">{photo?.landmark}</span>
                  <span className="absolute inset-x-6 bottom-6 flex flex-col gap-2 text-white">
                    <span className="sc-mono text-[0.75rem] font-bold tracking-[0.14em] text-white/80">{c.acronym} · <PlaceName parts={[c.city]} country={c.country} empty="Online" upper /></span>
                    <span className="line-clamp-2 text-[1.5rem] font-bold leading-tight tracking-[-0.01em]">{c.title}</span>
                    <span className="mt-1 inline-flex w-fit items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-[0.8125rem] font-bold text-ink">Submit by {shortDate(c.deadline)} <ArrowRight size="0.9375rem" aria-hidden="true" /></span>
                  </span>
                </Link>
              );
            })}
            {spot.length === 0 && <div className="lp-online absolute inset-0 rounded-[28px]" />}
          </div>

          {front && (
            <>
              <div className="lp-float absolute -left-4 top-[14%] flex items-center gap-2.5 rounded-2xl bg-white px-3.5 py-2.5 shadow-[0_20px_40px_-18px_rgba(46,16,101,.45)] sm:-left-12">
                <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${frontLeft <= 15 ? "bg-rose-100 text-rose-600" : "bg-amber-100 text-amber-700"}`}><Clock size="1.125rem" aria-hidden="true" /></span>
                <span className="flex flex-col leading-tight"><span className="text-[0.6875rem] font-semibold text-ink-faint">Deadline in</span><span className="text-[1rem] font-extrabold text-ink">{frontLeft} days</span></span>
              </div>
              <div className="lp-float lp-float-2 absolute -right-3 bottom-[22%] flex items-center gap-2.5 rounded-2xl bg-white px-3.5 py-2.5 shadow-[0_20px_40px_-18px_rgba(46,16,101,.45)] sm:-right-10">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700"><BadgeCheck size="1.125rem" aria-hidden="true" /></span>
                <span className="flex flex-col leading-tight"><span className="text-[0.6875rem] font-semibold text-ink-faint">Indexed in</span><span className="text-[0.9375rem] font-extrabold text-ink">{front.indexing[0] ?? "Peer reviewed"}</span></span>
              </div>
            </>
          )}

          {spot.length > 1 && (
            <div className="mt-6 flex justify-center gap-2" role="group" aria-label="Featured calls">
              {spot.map((c, i) => (
                <button key={c.slug} type="button" aria-label={`Show ${c.acronym}`} aria-pressed={i === active} onClick={() => setActive(i)} data-cursor-lock="off" className={`h-2 rounded-full transition-all ${i === active ? "w-7 bg-primary" : "w-2 bg-border-strong hover:bg-ink-faint"}`} />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Indexes the listed calls publish in */}
      <div className="border-t border-border/70 bg-white/50 backdrop-blur">
        <div className="mx-auto flex max-w-[77.5rem] flex-wrap items-center justify-center gap-x-10 gap-y-3 px-6 py-5 sm:px-8">
          <span className="inline-flex items-center gap-1.5 text-[0.8125rem] font-semibold text-ink-faint"><Sparkles size="0.875rem" aria-hidden="true" /> Published and indexed in</span>
          {INDEXES.map((i) => <span key={i} className="text-[1.1875rem] font-extrabold tracking-[-0.02em] text-ink/45">{i}</span>)}
        </div>
      </div>
    </section>
  );
}
