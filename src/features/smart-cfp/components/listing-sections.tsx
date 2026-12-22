"use client";

import { ArrowRight, ArrowUpRight, Briefcase, Cpu, Globe, Landmark, Palette, Search, Send, Sparkles, Stethoscope, Wand2, Wrench, Trophy } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type ComponentType, type CSSProperties } from "react";
import { SUBJECTS, callPhoto, daysLeft, photoFor, placeOf, shortDate, type SmartCall } from "../sample-data";

/* The marketing sections of the listing, between the hero and the full list. */

const EYEBROW = "sc-mono text-[12px] font-bold tracking-[0.16em] text-primary";
const H2 = "m-0 text-[32px] font-extrabold leading-[1.05] tracking-[-0.03em] sm:text-[44px]";

function SectionHead({ eyebrow, title, action }: { eyebrow: string; title: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div data-rise className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div className="flex max-w-[720px] flex-col gap-3">
        <span className={EYEBROW}>{eyebrow}</span>
        <h2 className={H2}>{title}</h2>
      </div>
      {action}
    </div>
  );
}

/* ---------- the moving band of topics and cities ---------- */
export function TopicBand({ topics, places, onTopic, onCity }: { topics: string[]; places: string[]; onTopic: (t: string) => void; onCity: (c: string) => void }) {
  if (!topics.length) return null;
  const row = (items: string[], kind: "topic" | "city", reverse: boolean, speed: string) => (
    <div className="lp-band overflow-hidden py-1.5">
      <div className="lp-band-track" data-reverse={reverse} style={{ "--speed": speed } as CSSProperties}>
        {[0, 1].map((copy) => items.map((v) => (
          <button
            key={`${copy}-${v}`} type="button" tabIndex={copy ? -1 : 0} aria-hidden={copy ? true : undefined} onClick={() => (kind === "topic" ? onTopic(v) : onCity(v))}
            className={`inline-flex h-12 shrink-0 items-center gap-2.5 rounded-full border px-5 text-[15px] font-semibold transition-colors ${kind === "topic" ? "border-white/15 bg-white/5 text-white hover:border-violet-300 hover:bg-white/15" : "border-transparent bg-white text-[#0b1020] hover:bg-violet-100"}`}
          >
            {kind === "topic" ? <Sparkles size={15} className="text-violet-300" aria-hidden="true" /> : <Globe size={15} className="text-primary" aria-hidden="true" />}{v}
          </button>
        )))}
      </div>
    </div>
  );
  // Short lists are repeated so the band always fills the screen.
  const fill = (l: string[]) => (l.length ? Array.from({ length: Math.ceil(10 / l.length) }, () => l).flat() : l);
  return (
    <section aria-label="Topics and cities" className="relative overflow-hidden bg-[#0b1020] py-7">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(40%_120%_at_10%_50%,rgba(124,58,237,.35),transparent_70%),radial-gradient(40%_120%_at_90%_50%,rgba(8,145,178,.3),transparent_70%)]" aria-hidden="true" />
      <div className="relative flex flex-col gap-2">
        {row(fill(topics), "topic", false, "60s")}
        {places.length > 0 && row(fill(places), "city", true, "70s")}
      </div>
    </section>
  );
}

/* ---------- closing soon (bento) ---------- */
function useNow(ms: number) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const first = setTimeout(() => setNow(Date.now()), 0);
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => { clearTimeout(first); clearInterval(t); };
  }, [ms]);
  return now;
}

function Countdown({ iso }: { iso: string }) {
  const now = useNow(1000);
  const [y, m, d] = iso.split("-").map(Number);
  const ms = now === null ? 0 : Math.max(0, new Date(y, m - 1, d, 23, 59, 59).getTime() - now);
  const parts: [number, string][] = [[Math.floor(ms / 86_400_000), "days"], [Math.floor(ms / 3_600_000) % 24, "hrs"], [Math.floor(ms / 60_000) % 60, "min"], [Math.floor(ms / 1000) % 60, "sec"]];
  return (
    <div className="flex gap-2" role="timer" aria-label={`${parts[0][0]} days left`}>
      {parts.map(([v, l]) => (
        <span key={l} className="flex min-w-[62px] flex-col items-center rounded-2xl bg-white/15 px-2 py-2.5 backdrop-blur-md">
          <span className="text-[28px] font-extrabold leading-none tabular-nums">{now === null ? "--" : String(v).padStart(2, "0")}</span>
          <span className="mt-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-white/70">{l}</span>
        </span>
      ))}
    </div>
  );
}

function PhotoBg({ call }: { call: SmartCall }) {
  const photo = callPhoto(call);
  return photo
    ? <div className="lp-photo absolute inset-0" style={{ backgroundImage: `url("${photo.src}")` }} role="img" aria-label={photo.landmark} title={photo.credit ? `${photo.landmark} · photo: ${photo.credit}, ${photo.license}` : photo.landmark} />
    : <div className="lp-online lp-photo absolute inset-0" aria-hidden="true" />;
}

export function ClosingSoon({ calls }: { calls: SmartCall[] }) {
  const list = calls.slice(0, 4);
  if (!list.length) return null;
  const [big, ...rest] = list;
  return (
    <section className="mx-auto max-w-[1240px] px-6 pt-24 sm:px-8">
      <SectionHead eyebrow="DON'T MISS" title={<>Closing soon. <span className="lp-grad">Submit before the doors shut.</span></>} />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <Link data-rise href={`/smart-cfp/${big.slug}`} data-cursor="Open" className="group relative flex min-h-[460px] flex-col justify-end overflow-hidden rounded-[28px] p-7 text-white sm:p-9">
          <PhotoBg call={big} />
          <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(11,16,32,.1)_0%,rgba(11,16,32,.85)_100%)]" aria-hidden="true" />
          <span className="absolute left-7 top-7 inline-flex items-center gap-2 rounded-full bg-rose-600 px-3.5 py-1.5 text-[12px] font-bold tracking-[0.06em] sm:left-9 sm:top-9"><span className="h-2 w-2 animate-pulse rounded-full bg-white" />NEXT DEADLINE</span>
          <div className="relative flex flex-col gap-4">
            <span className="sc-mono text-[13px] font-bold tracking-[0.14em] text-white/80">{big.acronym} · {placeOf(big).toUpperCase()}</span>
            <span className="max-w-[560px] text-[30px] font-extrabold leading-[1.08] tracking-[-0.02em] sm:text-[38px]">{big.title}</span>
            <Countdown iso={big.deadline} />
            <span className="inline-flex w-fit items-center gap-2 rounded-full bg-white px-5 py-3 text-[15px] font-bold text-ink transition-transform group-hover:translate-x-1">See the call <ArrowRight size={17} aria-hidden="true" /></span>
          </div>
        </Link>
        <div className="grid gap-5">
          {rest.map((c, i) => {
            const left = daysLeft(c.deadline);
            return (
              <Link key={c.slug} data-rise style={{ "--d": `${(i + 1) * 90}ms` } as CSSProperties} href={`/smart-cfp/${c.slug}`} data-cursor="Open" className="group relative flex min-h-[140px] overflow-hidden rounded-[24px] border border-border bg-white transition-shadow hover:shadow-[0_30px_50px_-30px_rgba(46,16,101,.45)]">
                <div className="relative w-[38%] shrink-0 overflow-hidden"><PhotoBg call={c} /></div>
                <div className="flex min-w-0 flex-1 flex-col justify-center gap-1.5 px-5 py-4">
                  <span className={`w-fit rounded-full px-2.5 py-0.5 text-[12px] font-bold ${left <= 15 ? "bg-rose-50 text-rose-700" : "bg-amber-50 text-amber-800"}`}>{left} days left</span>
                  <span className="line-clamp-2 text-[17px] font-bold leading-snug">{c.title}</span>
                  <span className="text-[13px] text-ink-soft">{placeOf(c)} · deadline {shortDate(c.deadline)}</span>
                </div>
                <ArrowUpRight size={20} className="absolute right-4 top-4 text-ink-faint transition-colors group-hover:text-primary" aria-hidden="true" />
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* ---------- destinations ---------- */
export function Destinations({ cities, onCity, onOnline, online }: { cities: [string, number, string][]; onCity: (c: string) => void; onOnline: () => void; online: number }) {
  if (!cities.length) return null;
  const tiles = cities.slice(0, 6);
  return (
    <section className="mx-auto max-w-[1240px] px-6 pt-24 sm:px-8">
      <SectionHead eyebrow="DESTINATIONS" title={<>Where will your paper <span className="lp-grad">take you?</span></>} action={<a href="#browse" className="inline-flex items-center gap-1.5 text-[15px] font-semibold text-primary hover:underline">All cities and countries <ArrowRight size={16} aria-hidden="true" /></a>} />
      <div className="grid auto-rows-[200px] grid-cols-2 gap-4 lg:grid-cols-4">
        {tiles.map(([city, n, country], i) => {
          const photo = photoFor(city, country);
          return (
            <button
              key={city} type="button" data-rise data-cursor="Show" onClick={() => onCity(city)} style={{ "--d": `${i * 70}ms` } as CSSProperties}
              className={`group relative overflow-hidden rounded-[24px] text-left text-white ${i === 0 ? "col-span-2 row-span-2" : ""}`}
            >
              {photo ? <span className="lp-photo absolute inset-0" style={{ backgroundImage: `url("${photo.src}")` }} title={photo.credit ? `${photo.landmark} · photo: ${photo.credit}, ${photo.license}` : photo.landmark} /> : <span className="lp-online lp-photo absolute inset-0" />}
              <span className="lp-tile-shade absolute inset-0" />
              <span className="absolute right-4 top-4 rounded-full bg-white/90 px-3 py-1 text-[12px] font-bold text-ink">{n} {n === 1 ? "call" : "calls"}</span>
              <span className="absolute bottom-5 left-5 flex flex-col">
                <span className={`font-extrabold tracking-[-0.02em] ${i === 0 ? "text-[40px]" : "text-[24px]"}`}>{city}</span>
                <span className="text-[13px] text-white/80">{country}</span>
              </span>
            </button>
          );
        })}
        {online > 0 && (
          <button type="button" data-rise data-cursor="Show" onClick={onOnline} className="group lp-online relative overflow-hidden rounded-[24px] p-5 text-left text-white">
            <Globe size={28} className="transition-transform duration-700 group-hover:rotate-[30deg]" aria-hidden="true" />
            <span className="absolute bottom-5 left-5 flex flex-col"><span className="text-[24px] font-extrabold tracking-[-0.02em]">Online</span><span className="text-[13px] text-white/80">Present from anywhere · {online} {online === 1 ? "call" : "calls"}</span></span>
          </button>
        )}
      </div>
      <p className="m-0 mt-3 text-[12px] text-ink-faint">City photos: Wikimedia Commons (free licences; credit on each photo and on each call&apos;s page).</p>
    </section>
  );
}

/* ---------- fields ---------- */
const FIELD_STYLE: [RegExp, ComponentType<{ size?: number; className?: string }>, string, string][] = [
  [/Computer/, Cpu, "#7c3aed", "#4338ca"],
  [/Engineering/, Wrench, "#0891b2", "#1d4ed8"],
  [/Medical/, Stethoscope, "#14b8a6", "#0f766e"],
  [/Business/, Briefcase, "#f59e0b", "#c2410c"],
  [/Social/, Landmark, "#ec4899", "#9d174d"],
];

export function Fields({ counts, onSubject }: { counts: Record<string, number>; onSubject: (s: string) => void }) {
  return (
    <section className="mx-auto max-w-[1240px] px-6 pt-24 sm:px-8">
      <SectionHead eyebrow="FIELDS" title={<>Pick your field. <span className="lp-grad">We&apos;ll find the stage.</span></>} />
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-5">
        {SUBJECTS.map((s, i) => {
          const [, Icon, a, b] = FIELD_STYLE.find(([re]) => re.test(s)) ?? FIELD_STYLE[0];
          const n = counts[s] ?? 0;
          return (
            <button key={s} type="button" data-rise data-cursor="Show" onClick={() => onSubject(s)} style={{ "--a": a, "--b": b, "--d": `${i * 70}ms` } as CSSProperties} className="lp-field flex min-h-[200px] flex-col justify-between rounded-[24px] p-5 text-left text-white">
              <span className="lp-field-icon flex h-12 w-12 items-center justify-center rounded-2xl bg-white/20 backdrop-blur"><Icon size={24} aria-hidden="true" /></span>
              <span className="flex flex-col gap-1">
                <span className="text-[18px] font-extrabold leading-tight tracking-[-0.01em]">{s}</span>
                <span className="text-[13px] text-white/80">{n ? `${n} open ${n === 1 ? "call" : "calls"}` : "New calls soon"}</span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

/* ---------- how it works ---------- */
const STEPS: [ComponentType<{ size?: number; className?: string }>, string, string][] = [
  [Search, "Find your call", "Search by topic, place or month. Every listing shows dates, fees and where papers are published."],
  [Send, "Submit in one place", "Send your paper straight from Smartconferu. No new account for every conference."],
  [Trophy, "Track and present", "Follow reviews, get reminders before each date, register and get your certificate."],
];

export function HowItWorks() {
  return (
    <section className="mx-auto max-w-[1240px] px-6 pt-24 sm:px-8">
      <SectionHead eyebrow="HOW IT WORKS" title={<>From idea to stage <span className="lp-grad">in three steps.</span></>} />
      <ol className="m-0 grid list-none gap-5 p-0 md:grid-cols-3">
        {STEPS.map(([Icon, title, text], i) => (
          <li key={title} data-rise style={{ "--d": `${i * 100}ms` } as CSSProperties} className="lp-step relative flex flex-col gap-4 overflow-hidden rounded-[24px] border border-border bg-white p-7">
            <span className="lp-step-num absolute -right-2 -top-6 text-[120px] font-extrabold leading-none" aria-hidden="true">{i + 1}</span>
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-soft text-primary"><Icon size={22} aria-hidden="true" /></span>
            <span className="text-[20px] font-extrabold tracking-[-0.01em]">{title}</span>
            <span className="text-[15px] leading-relaxed text-ink-soft">{text}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

/* ---------- for organizers ---------- */
export function OrganizerCta() {
  return (
    <section className="mx-auto max-w-[1240px] px-6 pb-20 pt-8 sm:px-8">
      <div data-rise className="lp-cta relative grid items-center gap-10 overflow-hidden rounded-[32px] px-7 py-12 text-white sm:px-12 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-5">
          <span className="sc-mono text-[12px] font-bold tracking-[0.18em] text-violet-200">FOR ORGANIZERS</span>
          <h2 className="m-0 text-[34px] font-extrabold leading-[1.05] tracking-[-0.03em] sm:text-[46px]">Get your call in front of researchers worldwide.</h2>
          <ul className="m-0 flex list-none flex-col gap-3 p-0 text-[16px] text-violet-100">
            <li className="flex items-center gap-3"><Wand2 size={18} className="shrink-0 text-cyan-200" aria-hidden="true" />Paste your website: AI fills in your listing for you</li>
            <li className="flex items-center gap-3"><Palette size={18} className="shrink-0 text-cyan-200" aria-hidden="true" />Six page looks, your own colour and your city&apos;s photo</li>
            <li className="flex items-center gap-3"><Send size={18} className="shrink-0 text-cyan-200" aria-hidden="true" />Papers arrive straight in your Smartconferu dashboard</li>
          </ul>
          <Link href="/smart-cfp/post" data-cursor="Start" className="mt-2 inline-flex h-14 w-fit items-center gap-2.5 rounded-2xl bg-white px-7 text-base font-bold text-[#2e1065] transition-transform hover:-translate-y-0.5">Post a call for papers <ArrowRight size={18} aria-hidden="true" /></Link>
        </div>
        {/* a small mock of a listing being coloured */}
        <div aria-hidden="true" className="relative mx-auto w-full max-w-[380px] rotate-[3deg] rounded-[24px] bg-white p-4 text-ink shadow-[0_40px_80px_-30px_rgba(0,0,0,.6)]">
          <div className="lp-swatch h-32 rounded-[16px]" />
          <div className="mt-4 h-3 w-2/3 rounded bg-ink/80" /><div className="mt-2 h-3 w-1/2 rounded bg-ink/30" />
          <div className="mt-4 flex gap-2">{["#7c3aed", "#0f766e", "#c2410c", "#1d4ed8", "#be185d"].map((c) => <span key={c} className="h-7 w-7 rounded-full border-2 border-white shadow" style={{ background: c }} />)}</div>
          <div className="lp-swatch mt-4 h-10 rounded-xl" />
        </div>
      </div>
    </section>
  );
}
