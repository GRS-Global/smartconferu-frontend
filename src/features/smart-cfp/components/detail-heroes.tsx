"use client";

import { ArrowUpRight, BadgeCheck, Bookmark, CalendarDays, CalendarPlus, Camera, Check, MapPin, Mic, Share2, Ticket } from "lucide-react";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { PlaceName } from "@/features/smart-cfp/components/place-name";
import { daysLeft, recentlyUpdated, shortDate, type PlacePhoto, type SmartCall } from "../sample-data";
import { publicViewsLabel } from "../visit-stats";
import { useTilt } from "./motion";
import { SplitFlap } from "./split-flap";
import { dateSpan } from "./tickets";

/* The top of a call's details page, one per look (template). Everything below the top is shared and only recoloured. */

export interface Countdown { d: number; h: number; m: number }

export interface HeroProps {
  call: SmartCall;
  photo: PlacePhoto | null;
  startsIn: Countdown | null;
  saved: boolean;
  onSave: () => void;
  copied: boolean;
  onShare: () => void;
  onCalendar: () => void;
  list: (q: Record<string, string>) => string;
}

const LABEL = "sc-mono text-[0.625rem] font-bold tracking-[0.14em] text-ink-faint";
const bg = (p: PlacePhoto): CSSProperties => ({ backgroundImage: `url("${p.src}")` });

/** "Vidhana Soudha, Bengaluru · Photo: X, CC BY-SA 4.0" — required by the photo's licence. */
export function PhotoCredit({ photo, className = "" }: { photo: PlacePhoto; className?: string }) {
  if (!photo.link) return <span className={`inline-flex items-center gap-1.5 text-[0.6875rem] ${className}`}><Camera size="0.75rem" aria-hidden="true" />{photo.landmark}</span>;
  return (
    <a href={photo.link} target="_blank" rel="noopener noreferrer" className={`inline-flex items-center gap-1.5 text-[0.6875rem] hover:underline ${className}`}>
      <Camera size="0.75rem" aria-hidden="true" /><span>{photo.landmark} · Photo: {photo.credit}, {photo.license}</span>
    </a>
  );
}

function Breadcrumb({ call, list, light = false }: { call: SmartCall; list: HeroProps["list"]; light?: boolean }) {
  const link = light ? "text-primary hover:underline" : "text-[var(--primary-light)] hover:underline";
  return (
    <nav aria-label="Breadcrumb" className={`flex flex-wrap gap-2 text-sm ${light ? "text-ink-faint" : "text-slate-400"}`}>
      <Link href="/smart-cfp" className={link}>Smart CFP</Link><span aria-hidden="true">/</span>
      <Link href={list({ subject: call.subject })} className={link}>{call.subject}</Link><span aria-hidden="true">/</span>
      {call.topics[0] && <><Link href={list({ topic: call.topics[0] })} className={link}>{call.topics[0]}</Link><span aria-hidden="true">/</span></>}
      <span aria-current="page" className={light ? "text-ink" : "text-white"}>{call.acronym}</span>
    </nav>
  );
}

function StartsIn({ startsIn, call, light = false }: { startsIn: Countdown | null; call: SmartCall; light?: boolean }) {
  if (!startsIn || daysLeft(call.start) < 0) return null;
  const unit = light ? "text-ink-faint" : "text-slate-400";
  return (
    <div className={`inline-flex flex-wrap items-center gap-3 rounded-2xl px-4 py-2.5 ${light ? "border border-border bg-white" : "border border-white/15 bg-white/5 backdrop-blur-sm"}`}>
      <span className={`sc-mono text-[0.6875rem] font-bold tracking-[0.14em] ${light ? "text-ink-faint" : "text-slate-300"}`}>CONFERENCE STARTS IN</span>
      <span className={`sc-mono text-[1.0625rem] font-bold ${light ? "text-ink" : "text-white"}`}>{startsIn.d}<span className={unit}>d</span> {String(startsIn.h).padStart(2, "0")}<span className={unit}>h</span> {String(startsIn.m).padStart(2, "0")}<span className={unit}>m</span></span>
    </div>
  );
}

/** Presenter / listener / website / save / calendar / share. */
function Actions({ p, light = false, center = false }: { p: HeroProps; light?: boolean; center?: boolean }) {
  const { call, saved, copied } = p;
  const ghost = light
    ? "inline-flex h-12 items-center gap-2 rounded-[12px] border border-border-strong bg-white px-4 text-[0.9375rem] font-semibold text-ink transition-colors hover:border-primary hover:text-primary"
    : "inline-flex h-12 items-center gap-2 rounded-[14px] border border-white/25 bg-black/10 px-4 text-[0.9375rem] font-semibold text-white backdrop-blur-sm transition-colors hover:border-white/60 hover:bg-white/10";
  const icon = `${ghost} w-12 justify-center !px-0`;
  return (
    <div className={`flex flex-col gap-2 ${center ? "items-center" : ""}`}>
      <div className={`flex flex-wrap gap-2.5 ${center ? "justify-center" : ""}`}>
        <a href="#submission" data-cursor="Submit" className="inline-flex h-12 items-center gap-2 rounded-[14px] bg-primary px-6 text-base font-semibold text-white transition-all hover:bg-primary-hover hover:shadow-[0_0_30px_color-mix(in_srgb,var(--primary)_45%,transparent)]"><Mic size="1.0625rem" aria-hidden="true" /> Attend as presenter</a>
        <a href="#fees" className={ghost}><Ticket size="1.0625rem" aria-hidden="true" /> Attend as listener</a>
        <a href={call.website} target="_blank" rel="noopener noreferrer" className={ghost}>Website <ArrowUpRight size="1rem" aria-hidden="true" /></a>
        <button type="button" aria-pressed={saved} onClick={p.onSave} aria-label={saved ? "Saved" : "Save"} className={saved ? `${icon} !border-transparent !bg-primary !text-white` : icon}>
          <Bookmark size="1.125rem" fill={saved ? "currentColor" : "none"} aria-hidden="true" />
        </button>
        <button type="button" onClick={p.onCalendar} aria-label="Add the conference to your calendar" className={icon}><CalendarPlus size="1.125rem" aria-hidden="true" /></button>
        <button type="button" onClick={p.onShare} aria-label={copied ? "Link copied" : "Share"} className={icon}>{copied ? <Check size="1.125rem" aria-hidden="true" /> : <Share2 size="1.125rem" aria-hidden="true" />}</button>
      </div>
      {copied && <span role="status" className={`text-sm ${light ? "text-ink-soft" : "text-emerald-300"}`}>Link copied</span>}
    </div>
  );
}

function Badges({ call, light = false }: { call: SmartCall; light?: boolean }) {
  const chip = light ? "rounded-full border border-border-strong bg-white px-3 py-1 text-ink" : "rounded-full bg-white/10 px-3 py-1 text-white/90 backdrop-blur-sm";
  return (
    <div className="flex flex-wrap gap-2 text-xs font-bold">
      <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 ${light ? "bg-success-soft text-success-ink" : "bg-emerald-400/15 text-emerald-300"}`}><span className={`sc-live h-1.5 w-1.5 rounded-full ${light ? "bg-success" : "bg-emerald-400"}`} aria-hidden="true" /> Accepting papers</span>
      {call.verified && <span className={`inline-flex items-center gap-1 ${chip}`}><BadgeCheck size="0.875rem" aria-hidden="true" /> Verified organizer</span>}
      {publicViewsLabel(call) && <span className={chip} title="How many times this call has been opened">{publicViewsLabel(call)}</span>}
      <span className={chip} title="When the organizer last changed this call">{recentlyUpdated(call) ? "Recently updated · " : "Updated "}{shortDate(call.updated)}</span>
      <span className={chip}>{call.type}</span>
      <span className={chip}>{call.mode}</span>
    </div>
  );
}

/* ---------------- 1. Boarding Pass ---------------- */

export function BoardingHero(p: HeroProps) {
  const { call, photo } = p;
  const tilt = useTilt<HTMLDivElement>(6);
  const left = daysLeft(call.deadline);
  return (
    <section className="sc-night relative isolate overflow-hidden pb-28 text-white">
      {/* the venue city, faint behind the navy */}
      {photo && (
        <>
          <div aria-hidden="true" className="absolute inset-0 -z-10 bg-cover bg-center opacity-30 mix-blend-luminosity" style={bg(photo)} />
          <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,#0b1020_0%,rgba(11,16,32,.82)_45%,rgba(11,16,32,.55)_100%)]" />
        </>
      )}
      <div className="mx-auto max-w-[77.5rem] px-6 pt-7 sm:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Breadcrumb call={call} list={p.list} />
          {photo && <PhotoCredit photo={photo} className="text-slate-400" />}
        </div>

        <div className="mt-8 grid items-center gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,35rem)]">
          <div className="flex min-w-0 flex-col gap-5">
            <Badges call={call} />
            <h1 className="sc-display m-0 text-[2.25rem] font-semibold leading-[1.06] tracking-[-0.015em] sm:text-[3.125rem]">{call.title}</h1>
            <p className="m-0 text-lg text-slate-300"><span className="sc-mono text-[var(--primary-light)]">{call.acronym}</span> · {call.edition} edition · organized by <span className="text-white">{call.organizer}</span></p>
            <div className="flex flex-wrap gap-x-6 gap-y-2 text-[0.9375rem] text-slate-200">
              <span className="inline-flex items-center gap-2"><CalendarDays size="1.0625rem" className="text-[var(--primary-light)]" aria-hidden="true" />{dateSpan(call)}</span>
              <span className="inline-flex items-center gap-2"><MapPin size="1.0625rem" className="text-[var(--primary-light)]" aria-hidden="true" /><span><PlaceName parts={[call.city]} country={call.country} empty="Online" /></span></span>
            </div>
            <div className="self-start"><StartsIn startsIn={p.startsIn} call={call} /></div>
            <div className="mt-1"><Actions p={p} /></div>
          </div>

          {/* the boarding pass */}
          <div className="bp-stage" onPointerMove={tilt.onPointerMove} onPointerLeave={tilt.onPointerLeave}>
            <div className="bp" style={{ transform: "rotateX(var(--rx, 0deg)) rotateY(var(--ry, 0deg))" }}>
              <span className="bp-shine" aria-hidden="true" />
              <div className="flex min-w-0 flex-col">
                <div className="bp-head flex items-center justify-between gap-3 px-6 py-4">
                  <span className="sc-mono text-[0.6875rem] font-bold tracking-[0.18em] text-[var(--primary-light)]">CALL FOR PAPERS</span>
                  <span className="sc-mono rounded bg-white/15 px-2 py-0.5 text-[0.6875rem] font-bold tracking-[0.12em]">{call.mode.toUpperCase()}</span>
                </div>
                <div className="flex flex-col gap-5 px-6 py-5">
                  <div>
                    <div className={LABEL}>CONFERENCE</div>
                    <div className="sc-display mt-1 text-[2.125rem] font-semibold leading-none">{call.acronym}</div>
                  </div>
                  <dl className="m-0 grid grid-cols-2 gap-x-5 gap-y-4">
                    <div className="min-w-0"><dt className={LABEL}>WHERE</dt><dd className="m-0 mt-1 truncate font-semibold"><PlaceName parts={[call.city]} country={call.country} empty="Online" /></dd></div>
                    <div className="min-w-0"><dt className={LABEL}>WHEN</dt><dd className="m-0 mt-1 truncate font-semibold">{dateSpan(call)}</dd></div>
                    <div className="min-w-0"><dt className={LABEL}>SUBJECT</dt><dd className="m-0 mt-1 truncate font-semibold">{call.subject}</dd></div>
                    <div className="min-w-0"><dt className={LABEL}>INDEXED IN</dt><dd className="m-0 mt-1 truncate font-semibold">{call.indexing.join(" · ")}</dd></div>
                  </dl>
                </div>
              </div>
              <div className="bp-stub flex flex-col justify-between gap-4 rounded-r-[24px] bg-[var(--page-light,#faf8ff)] p-5 max-sm:rounded-b-[24px] max-sm:rounded-tr-none">
                <div>
                  <div className={LABEL}>{call.deadlineFor.toUpperCase()} CLOSES IN</div>
                  <div className="mt-2"><SplitFlap text={String(Math.max(0, left)).padStart(2, "0")} length={Math.max(2, String(left).length)} size="lg" tone="violet" /></div>
                  <div className="mt-1 text-sm font-semibold text-ink-soft">days · {shortDate(call.deadline)}</div>
                </div>
                <div className="bp-bars" aria-hidden="true" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------------- 2. City Spotlight ---------------- */

export function SpotlightHero(p: HeroProps) {
  const { call, photo } = p;
  const left = daysLeft(call.deadline);
  return (
    <section className="relative isolate overflow-hidden bg-navy pb-28 text-white">
      {photo ? (
        <div aria-hidden="true" className="sp-photo absolute inset-0 -z-20 bg-cover bg-center" style={bg(photo)} />
      ) : (
        <div aria-hidden="true" className="sc-night absolute inset-0 -z-20" />
      )}
      {/* darken the top (header, breadcrumb) and the bottom (title), keep the middle of the photo bright */}
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(11,16,32,.78)_0%,rgba(11,16,32,.2)_32%,rgba(11,16,32,.35)_55%,rgba(11,16,32,.95)_100%)]" />
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(11,16,32,.75)_0%,transparent_65%)]" />

      <div className="mx-auto flex min-h-[38.75rem] max-w-[77.5rem] flex-col px-6 pt-7 sm:px-8 lg:min-h-[42.5rem]">
        <Breadcrumb call={call} list={p.list} />

        <div className="mt-auto grid items-end gap-10 pt-24 lg:grid-cols-[minmax(0,1fr)_21.25rem]">
          <div className="flex min-w-0 flex-col gap-5">
            <span className="sc-mono inline-flex items-center gap-2 text-[0.8125rem] font-bold tracking-[0.28em] text-white/85"><MapPin size="0.9375rem" aria-hidden="true" /><span><PlaceName parts={[call.city]} country={call.country} empty="ONLINE" separator=" · " upper /></span></span>
            <h1 className="sc-display m-0 max-w-[56.25rem] text-[2.5rem] font-semibold leading-[1.02] tracking-[-0.02em] [text-shadow:0_2px_30px_rgba(0,0,0,.45)] sm:text-[3.875rem]">{call.title}</h1>
            <p className="m-0 text-lg text-white/85"><span className="sc-mono font-bold text-white">{call.acronym}</span> · {call.edition} edition · {call.organizer}</p>
            <Badges call={call} />
            <div className="mt-1"><Actions p={p} /></div>
          </div>

          {/* glass card: the deadline and the countdown to the conference */}
          <div className="flex flex-col gap-4 rounded-[24px] border border-white/20 bg-white/10 p-5 shadow-[0_30px_60px_-30px_rgba(0,0,0,.8)] backdrop-blur-xl">
            <div className="flex items-end justify-between gap-3">
              <div>
                <div className="sc-mono text-[0.625rem] font-bold tracking-[0.16em] text-white/70">{call.deadlineFor.toUpperCase()} DEADLINE</div>
                <div className="mt-1 text-[0.9375rem] font-semibold">{shortDate(call.deadline)}</div>
              </div>
              <div className="text-right">
                <SplitFlap text={String(Math.max(0, left)).padStart(2, "0")} length={Math.max(2, String(left).length)} size="md" tone={left <= 15 ? "red" : "amber"} />
                <div className="sc-mono mt-1 text-[0.625rem] tracking-[0.14em] text-white/70">DAYS LEFT</div>
              </div>
            </div>
            <div className="h-px bg-white/15" />
            <dl className="m-0 grid grid-cols-2 gap-3 text-sm">
              <div><dt className="sc-mono text-[0.625rem] tracking-[0.14em] text-white/60">WHEN</dt><dd className="m-0 mt-0.5 font-semibold">{dateSpan(call)}</dd></div>
              <div><dt className="sc-mono text-[0.625rem] tracking-[0.14em] text-white/60">FORMAT</dt><dd className="m-0 mt-0.5 font-semibold">{call.mode}</dd></div>
            </dl>
            <StartsIn startsIn={p.startsIn} call={call} />
          </div>
        </div>
        {photo && <div className="mt-6 flex justify-end"><PhotoCredit photo={photo} className="text-white/60" /></div>}
      </div>
    </section>
  );
}

/* ---------------- 3. Classic Academic ---------------- */

export function ClassicHero(p: HeroProps) {
  const { call, photo } = p;
  const left = daysLeft(call.deadline);
  return (
    <section className="cl-hero relative border-b border-border pb-12 text-ink">
      <div className="mx-auto max-w-[68.75rem] px-6 pt-7 sm:px-8">
        <Breadcrumb call={call} list={p.list} light />

        <div className="mt-10 flex flex-col items-center gap-5 text-center">
          <div className="cl-kicker sc-mono text-[0.75rem] font-bold tracking-[0.32em] text-primary">CALL FOR PAPERS</div>
          <span className="sc-display flex h-[4.625rem] min-w-[4.625rem] items-center justify-center rounded-full border-[3px] border-double border-primary px-4 text-[1.0625rem] font-semibold text-primary">{call.acronym}</span>
          <h1 className="sc-display m-0 max-w-[56.25rem] text-[2.25rem] font-semibold leading-[1.1] tracking-[-0.01em] sm:text-[3.25rem]">{call.title}</h1>
          <p className="sc-display m-0 text-[1.1875rem] italic text-ink-soft">The {call.edition} edition · organized by {call.organizer}</p>
          <Badges call={call} light />
        </div>

        {/* three facts between rules */}
        <dl className="cl-facts m-0 mt-9 grid grid-cols-1 border-y-2 border-double border-border-strong sm:grid-cols-3">
          {[
            ["Dates", dateSpan(call), call.start && daysLeft(call.start) >= 0 ? `Starts in ${daysLeft(call.start)} days` : ""],
            ["Venue", <PlaceName key="place" parts={[call.city]} country={call.country} empty="Online" flagSize={16} />, call.venue.name],
            [`${call.deadlineFor} deadline`, shortDate(call.deadline), left >= 0 ? `${left} ${left === 1 ? "day" : "days"} left` : "Closed"],
          ].map(([k, v, sub]) => (
            <div key={String(k)} className="flex flex-col items-center gap-1 px-4 py-5 text-center">
              <dt className="sc-mono text-[0.6875rem] font-bold uppercase tracking-[0.2em] text-ink-faint">{k}</dt>
              <dd className="sc-display m-0 text-[1.375rem] font-semibold">{v}</dd>
              {sub && <dd className="m-0 text-[0.8125rem] text-ink-soft">{sub}</dd>}
            </div>
          ))}
        </dl>

        <div className="mt-8"><Actions p={p} light center /></div>

        {photo && (
          <figure className="m-0 mt-10">
            <div role="img" aria-label={photo.landmark} className="aspect-[21/8] w-full rounded-[6px] border border-border-strong bg-cover bg-center shadow-[0_30px_50px_-30px_rgba(27,35,56,.5)] sm:aspect-[21/7]" style={bg(photo)} />
            <figcaption className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[0.8125rem] text-ink-soft">
              <span className="sc-display italic">The venue city — {photo.landmark}</span>
              <PhotoCredit photo={photo} className="text-ink-faint" />
            </figcaption>
          </figure>
        )}
      </div>
    </section>
  );
}

/* ---------------- 4. Tech Grid ---------------- */

export function TechHero(p: HeroProps) {
  const { call, photo } = p;
  const left = daysLeft(call.deadline);
  const rows: [string, ReactNode][] = [
    ["deadline", `"${call.deadline}"  // ${Math.max(0, left)} days left`],
    ["venue", <>&quot;<PlaceName parts={[call.city]} country={call.country} empty="Online" />&quot;</>],
    ["dates", `"${dateSpan(call)}"`],
    ["mode", `"${call.mode.toLowerCase()}"`],
    ["indexed", `[${call.indexing.map((i) => `"${i}"`).join(", ")}]`],
  ];
  return (
    <section className="tg-hero relative isolate overflow-hidden pb-28 text-white">
      {photo && <div aria-hidden="true" className="absolute inset-0 -z-20 bg-cover bg-center opacity-[.16] grayscale" style={bg(photo)} />}
      <div aria-hidden="true" className="tg-grid absolute inset-0 -z-10" />
      <div className="mx-auto max-w-[77.5rem] px-6 pt-7 sm:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Breadcrumb call={call} list={p.list} />
          {photo && <PhotoCredit photo={photo} className="text-slate-500" />}
        </div>
        <div className="mt-10 grid items-center gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,31.25rem)]">
          <div className="flex min-w-0 flex-col gap-5">
            <span className="sc-mono text-[0.8125rem] font-bold text-cyan-300">&gt; call_for_papers <span className="text-slate-500">--status</span> open<span className="tg-caret" aria-hidden="true" /></span>
            <h1 className="tg-title sc-mono m-0 text-[2.125rem] font-bold leading-[1.08] tracking-[-0.02em] sm:text-[3rem]">{call.title}</h1>
            <p className="sc-mono m-0 text-[0.9375rem] text-slate-400"><span className="text-[var(--primary-light)]">{call.acronym}</span> · v{call.edition.replace(/\D/g, "")}.0 · {call.organizer}</p>
            <Badges call={call} />
            <div className="self-start"><StartsIn startsIn={p.startsIn} call={call} /></div>
            <div className="mt-1"><Actions p={p} /></div>
          </div>

          {/* a code-editor card */}
          <div className="tg-card overflow-hidden rounded-[14px]">
            <div className="flex items-center gap-2 border-b border-white/10 px-4 py-3">
              <span className="h-3 w-3 rounded-full bg-rose-400/80" /><span className="h-3 w-3 rounded-full bg-amber-400/80" /><span className="h-3 w-3 rounded-full bg-emerald-400/80" />
              <span className="sc-mono ml-3 text-[0.75rem] text-slate-400">{call.slug}.json</span>
            </div>
            <pre className="sc-mono m-0 overflow-x-auto whitespace-pre px-5 py-4 text-[0.8125rem] leading-[1.9]">
              <span className="text-slate-500">{"{"}</span>{"\n"}
              {rows.map(([k, v], i) => (
                <span key={k}>  <span className="text-[var(--primary-light)]">&quot;{k}&quot;</span><span className="text-slate-500">: </span><span className={k === "deadline" ? "text-amber-300" : "text-cyan-200"}>{v}</span>{i < rows.length - 1 ? <span className="text-slate-500">,</span> : null}{"\n"}</span>
              ))}
              <span className="text-slate-500">{"}"}</span>
            </pre>
            <div className="flex items-center justify-between gap-3 border-t border-white/10 px-5 py-4">
              <span className="sc-mono text-[0.6875rem] font-bold tracking-[0.14em] text-slate-400">{call.deadlineFor.toUpperCase()} CLOSES IN</span>
              <span className="flex items-end gap-2"><SplitFlap text={String(Math.max(0, left)).padStart(2, "0")} length={Math.max(2, String(left).length)} size="md" tone={left <= 15 ? "red" : "green"} /><span className="sc-mono pb-0.5 text-[0.6875rem] text-slate-400">DAYS</span></span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------------- 5. Life Sciences ---------------- */

export function LifeHero(p: HeroProps) {
  const { call, photo } = p;
  const left = daysLeft(call.deadline);
  return (
    <section className="ls-hero relative isolate overflow-hidden pb-28 text-ink">
      <div aria-hidden="true" className="ls-blob ls-blob-a absolute -z-10" />
      <div aria-hidden="true" className="ls-blob ls-blob-b absolute -z-10" />
      <div className="mx-auto max-w-[77.5rem] px-6 pt-7 sm:px-8">
        <Breadcrumb call={call} list={p.list} light />
        <div className="mt-10 grid items-center gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,31.25rem)]">
          <div className="flex min-w-0 flex-col gap-5">
            <span className="inline-flex items-center gap-2 self-start rounded-full bg-white px-3.5 py-1.5 text-[0.8125rem] font-bold text-primary shadow-sm"><span className="h-2 w-2 rounded-full bg-primary" aria-hidden="true" />Call for papers · {call.subject}</span>
            <h1 className="m-0 text-[2.25rem] font-extrabold leading-[1.08] tracking-[-0.02em] sm:text-[3.125rem]">{call.title}</h1>
            <p className="m-0 text-lg text-ink-soft"><b className="text-ink">{call.acronym}</b> · {call.edition} edition · {call.organizer}</p>
            <div className="flex flex-wrap gap-x-6 gap-y-2 text-[0.9375rem] text-ink-soft">
              <span className="inline-flex items-center gap-2"><CalendarDays size="1.0625rem" className="text-primary" aria-hidden="true" />{dateSpan(call)}</span>
              <span className="inline-flex items-center gap-2"><MapPin size="1.0625rem" className="text-primary" aria-hidden="true" /><span><PlaceName parts={[call.city]} country={call.country} empty="Online" /></span></span>
            </div>
            <Badges call={call} light />
            <div className="mt-1"><Actions p={p} light /></div>
          </div>

          {/* the photo in an arch, with round badges */}
          <div className="relative mx-auto w-full max-w-[28.75rem]">
            <div className={`ls-arch aspect-[4/5] w-full bg-cover bg-center ${photo ? "" : "ls-arch-empty"}`} style={photo ? bg(photo) : undefined} role={photo ? "img" : undefined} aria-label={photo?.landmark} />
            <div className="absolute -left-4 top-10 flex h-[7.375rem] w-[7.375rem] flex-col items-center justify-center rounded-full bg-white text-center shadow-[0_20px_40px_-18px_rgba(11,59,58,.45)] sm:-left-8">
              <span className="text-[2.125rem] font-extrabold leading-none text-primary">{Math.max(0, left)}</span>
              <span className="mt-1 px-3 text-[0.6875rem] font-semibold leading-tight text-ink-soft">days to {call.deadlineFor.toLowerCase()} deadline</span>
            </div>
            {p.startsIn && daysLeft(call.start) >= 0 && (
              <div className="absolute -right-3 bottom-12 rounded-[22px] bg-primary px-5 py-4 text-white shadow-[0_20px_40px_-18px_rgba(11,59,58,.6)] sm:-right-6">
                <div className="text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-white/80">Starts in</div>
                <div className="text-[1.375rem] font-extrabold">{p.startsIn.d}d {String(p.startsIn.h).padStart(2, "0")}h</div>
              </div>
            )}
            {photo && <div className="mt-3 text-center"><PhotoCredit photo={photo} className="text-ink-faint" /></div>}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------------- 6. Editorial ---------------- */

export function EditorialHero(p: HeroProps) {
  const { call, photo } = p;
  const left = daysLeft(call.deadline);
  const [, m, d] = call.start.split("-").map(Number);
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  return (
    <section className="ed-hero relative pb-14 text-ink">
      <div className="mx-auto max-w-[77.5rem] px-6 pt-6 sm:px-8">
        {/* masthead */}
        <div className="sc-mono flex flex-wrap items-center justify-between gap-3 border-b-[3px] border-ink pb-3 text-[0.6875rem] font-bold tracking-[0.2em]">
          <span>VOL. {call.edition.replace(/\D/g, "")} · CALL FOR PAPERS</span>
          <span className="hidden sm:inline">{call.subject.toUpperCase()}</span>
          <span>{MONTHS[m - 1].toUpperCase()} {call.start.slice(0, 4)}</span>
        </div>
        <div className="mt-3"><Breadcrumb call={call} list={p.list} light /></div>

        <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_18.75rem]">
          <div className="flex min-w-0 flex-col gap-6">
            <span className="ed-acronym sc-display text-[2.75rem] font-semibold leading-none sm:text-[4rem]">{call.acronym}</span>
            <h1 className="sc-display m-0 text-[2.625rem] font-semibold leading-[0.98] tracking-[-0.03em] sm:text-[clamp(52px,7vw,96px)]">{call.title}</h1>
            <p className="sc-display m-0 max-w-[45rem] border-l-4 border-primary pl-5 text-[1.3125rem] italic leading-[1.5] text-ink-soft">{call.about[0]}</p>
          </div>
          {/* the side column, like a magazine's contents box */}
          <aside className="flex flex-col gap-0 self-start border-t-[3px] border-ink">
            {[
              ["When", dateSpan(call)],
              ["Where", <PlaceName key="place" parts={[call.city]} country={call.country} empty="Online" />],
              [`${call.deadlineFor} deadline`, `${shortDate(call.deadline)}`],
              ["Days left", left >= 0 ? String(left) : "Closed"],
              ["Organizer", call.organizer],
            ].map(([k, v]) => (
              <div key={String(k)} className="flex flex-col gap-0.5 border-b border-border py-3">
                <span className="sc-mono text-[0.625rem] font-bold uppercase tracking-[0.18em] text-ink-faint">{k}</span>
                <span className={k === "Days left" ? "sc-display text-[2.5rem] font-semibold leading-none text-primary" : "text-[1rem] font-semibold"}>{v}</span>
              </div>
            ))}
          </aside>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-5 border-y border-border py-5">
          <Badges call={call} light />
          <Actions p={p} light />
        </div>

        {photo && (
          <figure className="m-0 mt-10">
            <div role="img" aria-label={photo.landmark} className="ed-photo aspect-[21/8] w-full bg-cover bg-center" style={bg(photo)} />
            <figcaption className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[0.8125rem] text-ink-soft">
              <span><b className="text-ink">{d} {MONTHS[m - 1]}</b> — {photo.landmark}</span>
              <PhotoCredit photo={photo} className="text-ink-faint" />
            </figcaption>
          </figure>
        )}
      </div>
    </section>
  );
}
