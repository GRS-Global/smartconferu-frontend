"use client";

import { ArrowRight, ArrowUpRight, BadgeCheck, Bell, CalendarPlus, Check, ChevronDown, CircleCheck, Palette, Clock, Download, FileText, Flag, Globe, Mail, MapPin, Pencil, Send, Ticket, User } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from "react";
import { CountryName, PlaceName } from "@/features/smart-cfp/components/place-name";
import { SAMPLE_CALLS, SDG_NAMES, callPhoto, daysLeft, downloadIcs, eventDays, loadCall, monthKey, monthLabel, placeOf, recentlyUpdated, shortDate, type KeyDate, type Person, type SmartCall, type TemplateId } from "../sample-data";
import { LOOK_COLOUR, TEMPLATES, pageBackground, pageVars } from "../templates";
import { BackgroundPicker, ColourPicker } from "./colour-picker";
import { BoardingHero, ClassicHero, EditorialHero, LifeHero, SpotlightHero, TechHero, type HeroProps } from "./detail-heroes";
import { useRise } from "./motion";
import { SmartCfpHeader } from "./smart-cfp-header";
import { SmartCfpFooter } from "./smart-cfp-footer";
import { SplitFlap } from "./split-flap";
import { dateSpan } from "./tickets";
import "./smart-cfp.css";

/* One Call for Papers — "Boarding pass". The hero is the call's boarding pass (it leans toward the pointer, the deadline counts down on
   split-flap tiles, the conference start counts down under the title); then the route from the first deadline to the conference with
   a paper plane at today; then the call in numbered sections — about, key dates, call for papers & tracks, programme, speakers &
   committee, submission, publication, fees, venue — beside a side column (deadline, reminders, quick info, organizer); and at the end
   "Keep exploring": what next, similar events and the browse pages.
   DESIGN PREVIEW — reads sample data (see ../sample-data.ts). Calendar files, share and the reminder form work; buttons that would
   need the backend (submit, register, report) do nothing yet. */

const CARD = "rounded-[22px] border border-border bg-white";
const LABEL = "sc-mono text-[0.625rem] font-bold tracking-[0.14em] text-ink-faint";
const STAMP_TILT = [-7, 5, -3, 8, -5];
const SCROLL = "scroll-mt-[calc(var(--site-nav-h,4.5rem)+80px)]";
const AVATAR_TONES = ["from-violet-500 to-indigo-600", "from-fuchsia-500 to-violet-600", "from-sky-500 to-indigo-600", "from-emerald-500 to-teal-600", "from-amber-500 to-orange-600", "from-rose-500 to-pink-600"];
const TOPICS_SHOWN = 3;
const PROGRAMME_SHOWN = 4;

/** Days, hours and minutes left until a moment (refreshed every 20 s); null until the page has run in the browser. */
function useCountdown(iso: string | undefined, endOfDay: boolean) {
  const [left, setLeft] = useState<{ d: number; h: number; m: number } | null>(null);
  useEffect(() => {
    if (!iso) return undefined;
    const [y, mo, d] = iso.split("-").map(Number);
    const end = endOfDay ? new Date(y, mo - 1, d, 23, 59).getTime() : new Date(y, mo - 1, d, 9, 0).getTime();
    const tick = () => {
      const ms = Math.max(0, end - Date.now());
      setLeft({ d: Math.floor(ms / 86_400_000), h: Math.floor(ms / 3_600_000) % 24, m: Math.floor(ms / 60_000) % 60 });
    };
    const first = setTimeout(tick, 0);
    const t = setInterval(tick, 20_000);
    return () => { clearTimeout(first); clearInterval(t); };
  }, [iso, endOfDay]);
  return left;
}

/** Highlights the section nav pill of the section in view. */
function useActiveSection(idList: string, key: unknown) {
  const [active, setActive] = useState(idList.split(",")[0]);
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return undefined;
    const io = new IntersectionObserver((entries) => {
      const hit = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (hit) setActive(hit.target.id);
    }, { rootMargin: "-20% 0px -65% 0px" });
    idList.split(",").forEach((id) => { const el = document.getElementById(id); if (el) io.observe(el); });
    return () => io.disconnect();
  }, [idList, key]);
  return active;
}

function SectionHead({ n, title, children }: { n: number; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="flex flex-col gap-1.5">
        <span className="sc-index">{String(n).padStart(2, "0")} —</span>
        <h2 className="sc-display m-0 text-[1.75rem] font-semibold leading-tight">{title}</h2>
      </div>
      {children}
    </div>
  );
}

/** A person's picture. Until organizers upload photos, their initials on a colour. */
function Avatar({ name, i, size = 64 }: { name: string; i: number; size?: number }) {
  const initials = name.replace(/^(Prof\.|Dr\.)\s*/g, "").split(/\s+/).filter((w) => /^[A-Z]/.test(w)).slice(0, 2).map((w) => w[0]).join("");
  return (
    <span aria-hidden="true" style={{ width: size, height: size }} className={`sc-display flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${AVATAR_TONES[i % AVATAR_TONES.length]} font-semibold text-white shadow-[0_10px_20px_-10px_rgba(46,16,101,.6)]`}>
      <span style={{ fontSize: size * 0.34 }}>{initials}</span>
    </span>
  );
}

function PersonCard({ p, i, speaker }: { p: Person; i: number; speaker: boolean }) {
  return (
    <li className="track flex items-center gap-4 rounded-[18px] border border-border bg-white p-4">
      <Avatar name={p.name} i={i} size={speaker ? 64 : 52} />
      <div className="min-w-0">
        <div className="truncate font-semibold">{p.name}</div>
        <div className="truncate text-[0.8125rem] text-ink-soft">{p.affiliation}</div>
        {p.role && <div className={`mt-1 text-[0.8125rem] ${speaker ? "italic text-ink" : "sc-mono text-[0.6875rem] font-bold tracking-[0.08em] text-primary"}`}>{speaker ? `“${p.role}”` : p.role.toUpperCase()}</div>}
      </div>
    </li>
  );
}

/** "Remind me": pick the dates, leave an email, optionally the monthly digest. (Design preview: confirms on screen only.) */
function RemindCard({ call }: { call: SmartCall }) {
  const upcoming = call.dates.filter((d) => daysLeft(d.date) >= 0);
  const [picked, setPicked] = useState<string[]>(() => upcoming.filter((d) => !d.kind || d.kind === "submission").slice(0, 1).map((d) => d.label));
  const [email, setEmail] = useState("");
  const [digest, setDigest] = useState(false);
  const [news, setNews] = useState(false);
  const [done, setDone] = useState(false);
  const submit = (e: FormEvent) => { e.preventDefault(); if (picked.length) setDone(true); };

  if (done) {
    return (
      <div id="remind" className={`${CARD} flex scroll-mt-[calc(var(--site-nav-h,4.5rem)+80px)] flex-col items-start gap-3 px-6 py-5`}>
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-success-soft text-success-ink"><Check size="1.25rem" aria-hidden="true" /></span>
        <div className="font-semibold">You&apos;re on the list</div>
        <p className="m-0 text-sm leading-relaxed text-ink-soft">We&apos;ll email {email} 3 days before: {picked.join(", ").toLowerCase()}.{digest ? " You'll also get the monthly CFP digest." : ""}</p>
        <button type="button" onClick={() => setDone(false)} className="text-sm font-semibold text-primary hover:underline">Change reminders</button>
      </div>
    );
  }
  return (
    <form id="remind" onSubmit={submit} className={`${CARD} flex scroll-mt-[calc(var(--site-nav-h,4.5rem)+80px)] flex-col gap-4 px-6 py-5`}>
      <div className="flex items-center gap-2.5"><Bell size="1.125rem" className="text-primary" aria-hidden="true" /><span className="font-semibold">Remind me about</span></div>
      {upcoming.length === 0 ? <p className="m-0 text-sm text-ink-soft">All of this call&apos;s dates have passed.</p> : (
        <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
          <legend className="sr-only">Dates to be reminded about</legend>
          {upcoming.map((d) => (
            <label key={d.label} className="flex items-start gap-2.5 text-[0.875rem]">
              <input type="checkbox" checked={picked.includes(d.label)} onChange={() => setPicked(picked.includes(d.label) ? picked.filter((x) => x !== d.label) : [...picked, d.label])} className="mt-0.5 h-[1.125rem] w-[1.125rem] shrink-0 accent-[var(--primary)]" />
              <span><span className="font-medium">{d.label}</span><span className="block text-[0.75rem] text-ink-soft">{shortDate(d.date)}</span></span>
            </label>
          ))}
        </fieldset>
      )}
      <label className="flex flex-col gap-1.5 text-[0.8125rem] font-semibold text-ink-soft">Your email
        <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@university.edu" className="sc-field !h-11 font-normal" />
      </label>
      <label className="flex items-start gap-2.5 text-[0.8125rem] text-ink-soft"><input type="checkbox" checked={digest} onChange={(e) => setDigest(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--primary)]" />Send me the monthly digest of new calls in {call.subject}</label>
      <label className="flex items-start gap-2.5 text-[0.8125rem] text-ink-soft"><input type="checkbox" checked={news} onChange={(e) => setNews(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--primary)]" />Send me conference news and offers</label>
      <button type="submit" disabled={upcoming.length === 0 || picked.length === 0} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-navy text-sm font-semibold text-white transition-colors hover:bg-primary disabled:opacity-40 disabled:hover:bg-navy">
        <Bell size="1rem" aria-hidden="true" /> Remind me 3 days before
      </button>
    </form>
  );
}

/** Where the call is now: the dates as stops on a line, filled up to today, a paper plane at today, a flag at the conference. */
function Route({ dates, multiDay, call }: { dates: KeyDate[]; multiDay: boolean; call: SmartCall }) {
  const n = dates.length;
  // Today's place on the line: between the last stop that has passed and the next one, by days.
  let today: number;
  const passed = dates.filter((d) => daysLeft(d.date) < 0).length;
  if (passed === 0) today = 0;
  else if (passed >= n) today = n - 1;
  else {
    const a = dates[passed - 1].date, b = dates[passed].date;
    const span = daysLeft(b) - daysLeft(a);
    today = passed - 1 + (span > 0 ? -daysLeft(a) / span : 0);
  }
  const pct = n > 1 ? (today / (n - 1)) * 100 : 0;
  const next = dates.find((d) => !d.event && daysLeft(d.date) >= 0);
  const when = (d: KeyDate) => (d.event && multiDay ? `${shortDate(call.start)} – ${shortDate(call.end)}` : shortDate(d.date));
  const state = (d: KeyDate) => (d.event ? "Conference" : daysLeft(d.date) < 0 ? "Closed" : d === next ? `Next · ${daysLeft(d.date)} days` : "Upcoming");

  return (
    <>
      {/* wide screens: a horizontal line */}
      <div className="relative mx-6 hidden pb-2 pt-14 md:block">
        <div className="absolute left-0 right-0 top-[4.1875rem] h-[0.1875rem] rounded-full bg-border" />
        <div className="rt-fill absolute left-0 top-[4.1875rem] h-[0.1875rem] rounded-full" style={{ "--to": `${pct}%`, background: "linear-gradient(90deg, var(--primary), var(--primary-light))" } as CSSProperties} />
        <div className="rt-fly absolute top-[2.125rem] -translate-x-1/2" style={{ "--to": `${pct}%` } as CSSProperties}>
          <span className="rt-plane flex flex-col items-center">
            <span className="sc-mono mb-1 whitespace-nowrap rounded-md bg-navy px-1.5 py-0.5 text-[0.625rem] font-bold tracking-[0.1em] text-white">TODAY</span>
            <Send size="1.25rem" className="rotate-45 text-primary" aria-hidden="true" />
          </span>
        </div>
        <ol className="relative m-0 flex list-none justify-between p-0">
          {dates.map((d, i) => {
            const done = daysLeft(d.date) < 0;
            const isNext = d === next;
            return (
              <li key={d.label} className="flex w-0 flex-col items-center" style={{ zIndex: 1 }}>
                <span className={`flex h-7 w-7 items-center justify-center rounded-full border-[3px] bg-white ${d.event ? "border-navy bg-navy text-white" : done ? "border-primary bg-primary text-white" : isNext ? "border-amber-500 text-amber-600" : "border-border-strong text-ink-faint"}`}>
                  {d.event ? <Flag size="0.75rem" aria-hidden="true" /> : done ? <Check size="0.8125rem" strokeWidth={3} aria-hidden="true" /> : <span className="h-2 w-2 rounded-full bg-current" />}
                </span>
                <div className={`mt-3 flex w-[9.375rem] flex-col gap-1 ${i === 0 ? "translate-x-[61px] text-left" : i === n - 1 ? "-translate-x-[61px] text-right" : "text-center"}`}>
                  <span className={`sc-mono text-[0.625rem] font-bold tracking-[0.12em] ${done ? "text-primary" : isNext ? "text-warning-ink" : d.event ? "text-ink" : "text-ink-faint"}`}>{state(d).toUpperCase()}</span>
                  <span className="text-[0.875rem] font-semibold leading-snug">{d.label}</span>
                  <span className="text-[0.8125rem] text-ink-soft">{when(d)}</span>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
      {/* narrow screens: a vertical line */}
      <ol className="relative m-0 flex list-none flex-col gap-5 p-0 pl-10 md:hidden">
        <span className="absolute bottom-3 left-[0.8125rem] top-3 w-[0.1875rem] rounded-full bg-border" aria-hidden="true" />
        {dates.map((d) => {
          const done = daysLeft(d.date) < 0;
          const isNext = d === next;
          return (
            <li key={d.label} className="relative">
              <span className={`absolute -left-10 top-0 flex h-7 w-7 items-center justify-center rounded-full border-[3px] bg-white ${d.event ? "border-navy bg-navy text-white" : done ? "border-primary bg-primary text-white" : isNext ? "border-amber-500 text-amber-600" : "border-border-strong text-ink-faint"}`}>
                {d.event ? <Flag size="0.75rem" aria-hidden="true" /> : done ? <Check size="0.8125rem" strokeWidth={3} aria-hidden="true" /> : <span className="h-2 w-2 rounded-full bg-current" />}
              </span>
              <span className={`sc-mono text-[0.625rem] font-bold tracking-[0.12em] ${done ? "text-primary" : isNext ? "text-warning-ink" : "text-ink-faint"}`}>{state(d).toUpperCase()}</span>
              <div className="font-semibold">{d.label}</div>
              <div className="text-[0.8125rem] text-ink-soft">{when(d)}</div>
            </li>
          );
        })}
      </ol>
    </>
  );
}

/** The details page: loads the call and shows it in the organizer's chosen look. ?look=boarding|spotlight|classic shows another look
 *  (design preview: a switcher at the bottom of the page does the same, so the client can compare). */
export function CfpDetailPage({ slug, fontClass }: { slug: string; fontClass: string }) {
  const [call, setCall] = useState<SmartCall | null | undefined>(undefined);
  const [look, setLook] = useState<TemplateId | null>(null);
  const [colour, setColour] = useState<string | null | undefined>(undefined); // undefined = the organizer's colour
  const [background, setBackground] = useState<string | null | undefined>(undefined); // undefined = the organizer's background
  useEffect(() => {
    void loadCall(slug).then((c) => {
      const q = new URLSearchParams(window.location.search).get("look");
      const hex = new URLSearchParams(window.location.search).get("colour");
      if (hex && /^[0-9a-f]{6}$/i.test(hex)) setColour(`#${hex}`);
      const page = new URLSearchParams(window.location.search).get("background");
      if (page && /^[0-9a-f]{6}$/i.test(page)) setBackground(`#${page}`);
      if (TEMPLATES.some((t) => t.id === q)) setLook(q as TemplateId);
      setCall(c);
    });
  }, [slug]);

  if (call === undefined) return <div className={`${fontClass} min-h-screen bg-canvas`}><SmartCfpHeader /><div className="sc-night h-[32.5rem]" /></div>;
  if (call === null) {
    return (
      <div className={`${fontClass} min-h-screen bg-canvas text-ink`}>
        <SmartCfpHeader />
        <main className="sc-night flex min-h-[70vh] flex-col items-center justify-center gap-5 px-6 text-center text-white">
          <SplitFlap text="CANCELLED" length={9} size="lg" tone="red" />
          <h1 className="sc-display m-0 text-3xl font-semibold">This call isn&apos;t on the board</h1>
          <p className="m-0 text-slate-300">It may have closed or been removed by its organizer.</p>
          <Link href="/smart-cfp" className="inline-flex min-h-11 items-center rounded-xl bg-primary px-5 font-semibold text-white hover:bg-primary-hover">Back to the board</Link>
        </main>
      </div>
    );
  }
  const template = look ?? call.look;
  const choose = (t: TemplateId) => {
    setLook(t);
    const u = new URL(window.location.href);
    if (t === call.look) u.searchParams.delete("look"); else u.searchParams.set("look", t);
    window.history.replaceState(window.history.state, "", u.toString());
  };
  const pickColour = (hex: string | null) => {
    setColour(hex);
    const u = new URL(window.location.href);
    if (hex) u.searchParams.set("colour", hex.replace("#", "")); else u.searchParams.delete("colour");
    window.history.replaceState(window.history.state, "", u.toString());
  };
  const pickBackground = (hex: string | null) => {
    setBackground(hex);
    const u = new URL(window.location.href);
    if (hex) u.searchParams.set("background", hex.replace("#", "")); else u.searchParams.delete("background");
    window.history.replaceState(window.history.state, "", u.toString());
  };
  const shown = { ...call, accent: colour === undefined ? call.accent : colour, background: background === undefined ? call.background : background };
  return (
    <div className={`${fontClass} min-h-screen bg-canvas text-ink`}>
      <SmartCfpHeader />
      <CfpDetailView call={shown} template={template} />
      <SmartCfpFooter />
      <LookSwitcher value={template} onChange={choose} colour={shown.accent ?? null} onColour={pickColour} background={shown.background ?? null} onBackground={pickBackground} />
    </div>
  );
}

/** Design preview only: switch the page between the looks. */
function LookSwitcher({ value, onChange, colour, onColour, background, onBackground }: { background: string | null; onBackground: (hex: string | null) => void; value: TemplateId; onChange: (t: TemplateId) => void; colour: string | null; onColour: (hex: string | null) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
    {open && (
      <div className="fixed bottom-[4.75rem] left-1/2 z-40 w-[min(560px,calc(100vw-1.5rem))] -translate-x-1/2 rounded-[20px] border border-white/10 bg-[#0b1020]/95 p-4 text-white shadow-[0_20px_40px_-12px_rgba(0,0,0,.6)] backdrop-blur">
        <div className="mb-3 text-[0.8125rem] font-semibold text-slate-200">Page colour <span className="font-normal text-slate-400">· organizers pick this when posting</span></div>
        <ColourPicker value={colour} background={background} look={value} onChange={onColour} dark />
        <div className="mb-3 mt-4 text-[0.8125rem] font-semibold text-slate-200">Page background</div>
        <BackgroundPicker value={background} look={value} onChange={onBackground} dark />
      </div>
    )}
    <div role="group" aria-label="Design preview: page look" className="fixed bottom-4 left-1/2 z-40 flex max-w-[calc(100vw-1.5rem)] -translate-x-1/2 items-center gap-1 overflow-x-auto rounded-full border border-white/10 bg-[#0b1020]/95 p-1.5 pl-4 text-white shadow-[0_20px_40px_-12px_rgba(0,0,0,.6)] backdrop-blur">
      <span className="sc-mono mr-1 hidden text-[0.625rem] font-bold tracking-[0.16em] text-violet-200 sm:inline">PREVIEW LOOK</span>
      {TEMPLATES.map((t) => (
        <button key={t.id} type="button" aria-pressed={value === t.id} onClick={() => onChange(t.id)} className={`h-9 shrink-0 whitespace-nowrap rounded-full px-3.5 text-[0.8125rem] font-semibold transition-colors ${value === t.id ? "bg-white text-[#2e1065]" : "text-slate-300 hover:bg-white/10 hover:text-white"}`}>{t.name}</button>
      ))}
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={`ml-1 inline-flex h-9 shrink-0 items-center gap-2 rounded-full border border-white/15 px-3.5 text-[0.8125rem] font-semibold transition-colors ${open ? "bg-white text-[#0b1020]" : "text-slate-200 hover:bg-white/10"}`}>
        <Palette size="0.9375rem" aria-hidden="true" />Colour<span className="h-3.5 w-3.5 rounded-full border border-white/50" style={{ background: colour ?? LOOK_COLOUR[value] }} aria-hidden="true" /><span className="-ml-1 h-3.5 w-3.5 rounded-full border border-slate-400" style={{ background: pageBackground(background, value) }} aria-hidden="true" />
      </button>
    </div>
    </>
  );
}

/** A call's details page in one look. `preview` is for the "Choose a look" preview on Post a CFP: no sticky offset for the site
 *  header, and links that would leave the page do nothing. */
export function CfpDetailView({ call, template, preview = false }: { call: SmartCall; template: TemplateId; preview?: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [allTracks, setAllTracks] = useState(false);
  const [fullProgramme, setFullProgramme] = useState(false);
  const [currency, setCurrency] = useState<"inr" | "usd">("inr");
  const countdown = useCountdown(call.deadline, true);
  const startsIn = useCountdown(call.start, false);
  const people = call.speakers.length > 0 || call.committee.length > 0;
  const sections: [string, string][] = [
    ["overview", "About"], ["dates", "Key dates"], ["tracks", "Call for papers"], ["programme", "Programme"],
    ...(people ? [["people", "Speakers"] as [string, string]] : []),
    ["submission", "Submission"], ["publication", "Publication"], ["fees", "Fees"], ["venue", "Venue"],
  ];
  const ids = sections.map(([id]) => id);
  const viewKey = `${call.slug}:${template}`;
  const active = useActiveSection(ids.join(","), viewKey);
  useRise(root, viewKey);
  const photo = callPhoto(call);

  const multiDay = call.end !== call.start;
  const days = eventDays(call);
  const topicCount = call.tracks.reduce((n, t) => n + t.topics.length, 0);
  const routeDates = call.dates.filter((d) => !d.kind || d.kind === "submission" || d.kind === "notification" || d.event).sort((a, b) => a.date.localeCompare(b.date));
  const keyDates: KeyDate[] = [
    ...call.dates.filter((d) => !d.event),
    { label: multiDay ? "Conference starts" : "Conference day", date: call.start, event: true },
    ...(multiDay ? [{ label: "Conference ends", date: call.end, event: true }] : []),
  ].sort((a, b) => a.date.localeCompare(b.date));
  const regOpen = call.dates.filter((d) => d.kind === "registration").every((d) => daysLeft(d.date) >= 0);
  const earlyBird = call.dates.find((d) => d.kind === "earlybird" && daysLeft(d.date) >= 0);
  const similar = SAMPLE_CALLS
    .filter((c) => c.slug !== call.slug && daysLeft(c.deadline) >= 0)
    .map((c) => ({ c, score: (c.subject === call.subject ? 2 : 0) + c.topics.filter((t) => call.topics.includes(t)).length * 3 + (c.country === call.country && c.country ? 1 : 0) }))
    .sort((a, b) => b.score - a.score || a.c.deadline.localeCompare(b.c.deadline))
    .slice(0, 3).map(({ c }) => c);
  const month = monthKey(call.start);
  const list = (q: Record<string, string>) => `/smart-cfp?${new URLSearchParams(q).toString()}`;
  const addConference = () => downloadIcs(call.acronym, call.start, call.end, `${call.title}\n${placeOf(call)}\n${call.website}`, call.slug);
  const addDate = (d: KeyDate) => downloadIcs(`${call.acronym}: ${d.label}`, d.date, d.date, `${call.title}\n${window.location.href}`, `${call.slug}-${d.label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`);
  const share = async () => {
    const url = window.location.href;
    if (navigator.share) { try { await navigator.share({ title: call.acronym, text: call.title, url }); } catch { /* closed */ } return; }
    await navigator.clipboard?.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  const hero: HeroProps = { call, photo, startsIn, saved, onSave: () => setSaved(!saved), copied, onShare: () => void share(), onCalendar: addConference, list };
  const shownTracks = allTracks ? call.tracks : call.tracks.slice(0, 4);
  const hiddenTopics = call.tracks.reduce((n, t) => n + Math.max(0, t.topics.length - TOPICS_SHOWN), 0);

  return (
    <div
      ref={root}
      className={`tpl tpl-${template} bg-canvas text-ink`}
      style={{ ...pageVars(call.accent, call.background, template), ...(preview ? { "--site-nav-h": "0px" } : {}) } as CSSProperties}
      onClickCapture={preview ? (e) => { const a = (e.target as HTMLElement).closest("a"); if (a && !a.getAttribute("href")?.startsWith("#")) e.preventDefault(); } : undefined}
    >

      {template === "spotlight" ? <SpotlightHero {...hero} /> : template === "classic" ? <ClassicHero {...hero} /> : template === "tech" ? <TechHero {...hero} /> : template === "life" ? <LifeHero {...hero} /> : template === "editorial" ? <EditorialHero {...hero} /> : <BoardingHero {...hero} />}

      {/* The route */}
      <div className={template === "classic" || template === "editorial" ? "mx-auto mt-10 max-w-[77.5rem] px-6 sm:px-8" : "relative z-[1] mx-auto -mt-20 max-w-[77.5rem] px-6 sm:px-8"}>
        <section data-rise className={`${CARD} px-6 pb-8 pt-7 shadow-[0_30px_60px_-30px_rgba(11,16,32,.35)] sm:px-8`}>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="sc-display m-0 text-2xl font-semibold">Where this call is now</h2>
            <span className="text-sm text-ink-soft">All deadlines 23:59 {call.timeZone}</span>
          </div>
          <div className="mt-2"><Route dates={routeDates} multiDay={multiDay} call={call} /></div>
        </section>
      </div>

      {/* Section nav (sticks to the top while you read) */}
      <nav aria-label="Sections" className="sticky top-[var(--site-nav-h,72px)] z-20 mt-8 border-y border-border bg-canvas/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-[77.5rem] gap-1 overflow-x-auto px-6 py-2 sm:px-8">
          {sections.map(([id, label], i) => (
            <a key={id} href={`#${id}`} aria-current={active === id ? "true" : undefined} className={`inline-flex h-10 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors ${active === id ? "bg-navy text-white" : "text-ink-soft hover:bg-white hover:text-ink"}`}>
              <span className="sc-mono text-[0.625rem] opacity-60">{String(i + 1).padStart(2, "0")}</span>{label}
            </a>
          ))}
        </div>
      </nav>

      <main className="mx-auto flex max-w-[77.5rem] flex-wrap items-start gap-10 px-6 pb-16 pt-10 sm:px-8">
        <div className="flex min-w-0 flex-[999_1_38.75rem] flex-col gap-16">
          {/* 01 About */}
          <section id="overview" data-rise className={`flex ${SCROLL} flex-col gap-6`}>
            <SectionHead n={ids.indexOf("overview") + 1} title="About the conference" />
            <p className="sc-display m-0 text-[1.375rem] leading-[1.5] text-ink">{call.about[0]}</p>
            {call.about.length > 1 && (aboutOpen
              ? call.about.slice(1).map((p) => <p key={p.slice(0, 24)} className="m-0 text-[1.0625rem] leading-[1.75] text-ink-soft">{p}</p>)
              : <button type="button" onClick={() => setAboutOpen(true)} className="inline-flex items-center gap-1 self-start text-[0.9375rem] font-semibold text-primary hover:underline">Read more <ChevronDown size="1rem" aria-hidden="true" /></button>)}
            <dl className="m-0 grid grid-cols-2 gap-px overflow-hidden rounded-[18px] border border-border bg-border sm:grid-cols-4">
              {[[String(days), days === 1 ? "Day" : "Days"], [String(call.tracks.length), call.tracks.length === 1 ? "Session track" : "Session tracks"], [String(topicCount), "Research topics"], [String(call.indexing.length), call.indexing.length === 1 ? "Index" : "Indexes"]].map(([v, k]) => (
                <div key={k} className="flex flex-col-reverse bg-white px-5 py-4"><dt className="text-[0.8125rem] text-ink-soft">{k}</dt><dd className="sc-display m-0 text-[1.875rem] font-semibold text-primary">{v}</dd></div>
              ))}
            </dl>
            <div className="flex flex-col gap-2.5">
              <span className={LABEL}>FIELDS & TOPICS</span>
              <div className="flex flex-wrap gap-2">
                <Link href={list({ subject: call.subject })} className="rounded-full bg-navy px-3 py-1.5 text-[0.8125rem] font-semibold text-white hover:bg-primary">{call.subject}</Link>
                {call.topics.map((t) => <Link key={t} href={list({ topic: t })} className="rounded-full border border-border-strong bg-white px-3 py-1.5 text-[0.8125rem] font-medium text-ink hover:border-primary hover:text-primary">{t}</Link>)}
              </div>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <a href={call.website} target="_blank" rel="noopener noreferrer" className="inline-flex h-11 items-center gap-2 rounded-xl bg-navy px-4 text-sm font-semibold text-white hover:bg-primary"><Globe size="1rem" aria-hidden="true" /> Official website</a>
              <a href="#remind" className="inline-flex h-11 items-center gap-2 rounded-xl border border-border-strong bg-white px-4 text-sm font-semibold hover:border-primary hover:text-primary"><Bell size="1rem" aria-hidden="true" /> Subscribe to this event</a>
              <button type="button" onClick={addConference} className="inline-flex h-11 items-center gap-2 rounded-xl border border-border-strong bg-white px-4 text-sm font-semibold hover:border-primary hover:text-primary"><CalendarPlus size="1rem" aria-hidden="true" /> Add to calendar</button>
            </div>
          </section>

          {/* 02 Key dates */}
          <section id="dates" data-rise className={`flex ${SCROLL} flex-col gap-6`}>
            <SectionHead n={ids.indexOf("dates") + 1} title="Key dates">
              <span className="text-sm text-ink-soft">Deadlines close 23:59 {call.timeZone}</span>
            </SectionHead>
            <ol className="m-0 flex list-none flex-col overflow-hidden rounded-[20px] border border-border bg-white p-0">
              {keyDates.map((d) => {
                const dl = daysLeft(d.date);
                const past = dl < 0;
                const tag = d.event ? "Conference" : d.kind === "registration" || d.kind === "earlybird" ? "Registration" : d.kind === "notification" ? "Result" : "Submission";
                return (
                  <li key={d.label} className={`flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-border px-5 py-4 last:border-b-0 ${past ? "opacity-55" : ""}`}>
                    <span className="sc-mono w-[5.75rem] shrink-0 text-[0.8125rem] font-bold text-ink">{shortDate(d.date)}</span>
                    <span className="min-w-[11.25rem] flex-1">
                      <span className="block font-semibold">{d.label}</span>
                      <span className={`sc-mono text-[0.625rem] font-bold tracking-[0.12em] ${d.event ? "text-ink" : "text-primary"}`}>{tag.toUpperCase()}</span>
                    </span>
                    <span className={`text-[0.8125rem] font-semibold ${past ? "text-ink-faint" : dl <= 15 ? "text-danger-ink" : "text-ink-soft"}`}>{past ? "Passed" : dl === 0 ? "Today" : `In ${dl} ${dl === 1 ? "day" : "days"}`}</span>
                    {!past && <button type="button" onClick={() => addDate(d)} aria-label={`Add ${d.label} to your calendar`} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border-strong px-3 text-[0.8125rem] font-semibold text-ink hover:border-primary hover:text-primary"><CalendarPlus size="0.875rem" aria-hidden="true" /> Add</button>}
                  </li>
                );
              })}
            </ol>
          </section>

          {/* 03 Call for papers & tracks */}
          <section id="tracks" data-rise className={`flex ${SCROLL} flex-col gap-6`}>
            <SectionHead n={ids.indexOf("tracks") + 1} title="Call for papers & session tracks" />
            <p className="m-0 text-[1.0625rem] leading-[1.75] text-ink-soft">We invite original research in {call.topics.slice(0, -1).join(", ")}{call.topics.length > 1 ? " and " : ""}{call.topics[call.topics.length - 1]}, across {call.tracks.length} {call.tracks.length === 1 ? "track" : "tracks"} and {topicCount} topics.</p>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {shownTracks.map((t, i) => {
                const extra = t.topics.length - TOPICS_SHOWN;
                return (
                  <div key={t.name} className="track relative flex flex-col gap-3 overflow-hidden rounded-[18px] border border-border bg-white p-6">
                    <span className="sc-mono pointer-events-none absolute -right-2 -top-4 text-[5.25rem] font-bold leading-none text-primary/[0.07]" aria-hidden="true">T{i + 1}</span>
                    <span className="sc-mono text-[0.6875rem] font-bold tracking-[0.14em] text-primary">TRACK {i + 1}</span>
                    <span className="sc-display text-xl font-semibold">{t.name}</span>
                    <div className="flex flex-wrap gap-1.5 text-[0.8125rem]">
                      {(allTracks ? t.topics : t.topics.slice(0, TOPICS_SHOWN)).map((x) => <span key={x} className="rounded-full bg-primary-soft px-2.5 py-1 font-medium text-primary">{x}</span>)}
                      {!allTracks && extra > 0 && <span className="rounded-full border border-dashed border-primary-soft-border px-2.5 py-1 font-semibold text-ink-soft">+{extra} more</span>}
                    </div>
                  </div>
                );
              })}
            </div>
            {(call.tracks.length > 4 || hiddenTopics > 0) && (
              <button type="button" onClick={() => setAllTracks(!allTracks)} className="inline-flex h-11 items-center gap-2 self-start rounded-xl border border-border-strong bg-white px-4 text-sm font-semibold hover:border-primary hover:text-primary">
                {allTracks ? "Show fewer topics" : "View all tracks & topics"}<ChevronDown size="1rem" className={allTracks ? "rotate-180" : ""} aria-hidden="true" />
              </button>
            )}
          </section>

          {/* 04 Programme */}
          <section id="programme" data-rise className={`flex ${SCROLL} flex-col gap-6`}>
            <SectionHead n={ids.indexOf("programme") + 1} title="Programme at a glance" />
            <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
              <ol className="m-0 flex list-none flex-col gap-0 rounded-[20px] border border-border bg-white p-0 px-5 py-2">
                {(fullProgramme ? call.programme : call.programme.slice(0, PROGRAMME_SHOWN)).map((p) => (
                  <li key={p.title} className="flex items-center gap-4 border-b border-dashed border-border py-3 last:border-b-0">
                    <span className="sc-mono inline-flex w-[3.625rem] shrink-0 items-center gap-1 text-[0.8125rem] font-bold text-primary"><Clock size="0.8125rem" aria-hidden="true" />{p.time}</span>
                    <span className="font-medium">{p.title}</span>
                  </li>
                ))}
                {call.programme.length > PROGRAMME_SHOWN && (
                  <li className="py-3"><button type="button" onClick={() => setFullProgramme(!fullProgramme)} className="text-sm font-semibold text-primary hover:underline">{fullProgramme ? "Show less" : "View full programme"}</button></li>
                )}
              </ol>
              <div className="flex flex-col gap-4">
                <div className="sc-night flex flex-col gap-3 rounded-[20px] p-5 text-white">
                  <span className="sc-mono text-[0.6875rem] font-bold tracking-[0.14em] text-[var(--primary-light)]">AT A GLANCE</span>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    {[[days, days === 1 ? "day" : "days"], [call.tracks.length, call.tracks.length === 1 ? "track" : "tracks"], [topicCount, "topics"]].map(([v, k]) => (
                      <div key={String(k)} className="rounded-xl bg-white/5 py-3"><div className="sc-display text-[1.75rem] font-semibold leading-none">{v}</div><div className="mt-1 text-[0.75rem] text-slate-400">{k}</div></div>
                    ))}
                  </div>
                </div>
                {call.sdgs.length > 0 && (
                  <div className="rounded-[20px] border border-border bg-white p-5">
                    <span className={LABEL}>SUSTAINABLE DEVELOPMENT GOALS</span>
                    <ul className="m-0 mt-3 flex list-none flex-wrap gap-2 p-0">
                      {call.sdgs.map((g) => (
                        <li key={g} className="inline-flex items-center gap-2 rounded-full border border-border py-1 pl-1 pr-3 text-[0.8125rem] font-medium">
                          <span className="sc-mono flex h-7 w-7 items-center justify-center rounded-full bg-primary text-[0.75rem] font-bold text-white">{g}</span>{SDG_NAMES[g]}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* 05 Speakers & committee */}
          {people && (
            <section id="people" data-rise className={`flex ${SCROLL} flex-col gap-6`}>
              <SectionHead n={ids.indexOf("people") + 1} title="Speakers & committee" />
              {call.speakers.length > 0 && (
                <div className="flex flex-col gap-3">
                  <span className={LABEL}>KEYNOTE SPEAKERS</span>
                  <ul className="m-0 grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-2">{call.speakers.map((p, i) => <PersonCard key={p.name} p={p} i={i} speaker />)}</ul>
                </div>
              )}
              {call.committee.length > 0 && (
                <div className="flex flex-col gap-3">
                  <span className={LABEL}>ORGANIZING COMMITTEE</span>
                  <ul className="m-0 grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-2 xl:grid-cols-3">{call.committee.map((p, i) => <PersonCard key={p.name} p={p} i={i + 2} speaker={false} />)}</ul>
                </div>
              )}
            </section>
          )}

          {/* Submission */}
          <section id="submission" data-rise className={`flex ${SCROLL} flex-col gap-6`}>
            <SectionHead n={ids.indexOf("submission") + 1} title="How to submit" />
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {[["Paper types", call.paperTypes], ["Page limit", call.pageLimit], ["Template", call.template], ["Review", call.review]].map(([k, v]) => (
                <div key={k} className="rounded-[16px] border border-border bg-white p-4"><div className={LABEL}>{k.toUpperCase()}</div><div className="mt-1.5 font-semibold">{v}</div></div>
              ))}
            </div>
            <ul className="m-0 flex list-none flex-col gap-3 p-0">
              {call.rules.map((r) => <li key={r} className="flex gap-3 text-[1rem] leading-relaxed text-ink-soft"><CircleCheck size="1.25rem" className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />{r}</li>)}
            </ul>
            <div className="flex flex-wrap gap-2.5">
              {[["Paper template", ".docx"], ["LaTeX template", ".zip"], ["Full CFP brochure", ".pdf"]].map(([f, ext]) => (
                <a key={f} href="#" data-cursor="Get" className="group inline-flex h-12 items-center gap-3 rounded-[14px] border border-border-strong bg-white pl-3 pr-4 text-sm font-semibold text-ink transition-colors hover:border-primary">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-soft text-primary"><FileText size="1rem" aria-hidden="true" /></span>{f}<span className="sc-mono text-[0.6875rem] text-ink-faint">{ext}</span><Download size="0.9375rem" className="text-ink-faint transition-transform group-hover:translate-y-0.5" aria-hidden="true" />
                </a>
              ))}
            </div>
          </section>

          {/* Publication & indexing */}
          <section id="publication" data-rise className={`flex ${SCROLL} flex-col gap-6`}>
            <SectionHead n={ids.indexOf("publication") + 1} title="Publication & indexing" />
            <p className="m-0 text-[1.0625rem] leading-[1.75] text-ink-soft">{call.publication}</p>
            <div>
              <h3 className="m-0 mb-1 text-sm font-bold text-ink">Published by</h3>
              <p className="m-0 text-[1.0625rem] font-semibold text-ink">{call.publisher.length ? call.publisher.join(" · ") : "Publisher to be announced"}</p>
            </div>
            <h3 className="m-0 -mb-3 text-sm font-bold text-ink">Indexed in</h3>
            <div className="flex flex-wrap gap-5 py-2">
              {call.indexing.map((ix, i) => (
                <span key={ix} className="flex h-[7.375rem] w-[7.375rem] flex-col items-center justify-center rounded-full border-[3px] border-double border-primary/70 text-center text-primary" style={{ transform: `rotate(${STAMP_TILT[i % STAMP_TILT.length]}deg)` }}>
                  <span className="sc-mono text-[0.5625rem] font-bold tracking-[0.2em] opacity-70">INDEXED</span>
                  <span className="sc-mono px-2 text-[0.875rem] font-bold leading-tight">{ix.toUpperCase()}</span>
                  <span className="sc-mono text-[0.5625rem] font-bold tracking-[0.2em] opacity-70">★ {call.start.slice(0, 4)} ★</span>
                </span>
              ))}
            </div>
          </section>

          {/* Fees */}
          <section id="fees" data-rise className={`flex ${SCROLL} flex-col gap-6`}>
            <SectionHead n={ids.indexOf("fees") + 1} title="Registration & fees">
              <div className="inline-flex rounded-full border border-border bg-white p-1" role="group" aria-label="Currency">
                {([["inr", "Indian (₹)"], ["usd", "Foreign ($)"]] as const).map(([k, l]) => (
                  <button key={k} type="button" aria-pressed={currency === k} onClick={() => setCurrency(k)} className={`h-9 rounded-full px-4 text-sm font-semibold transition-colors ${currency === k ? "bg-navy text-white" : "text-ink-soft"}`}>{l}</button>
                ))}
              </div>
            </SectionHead>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-semibold ${regOpen ? "bg-success-soft text-success-ink" : "bg-danger-soft text-danger-ink"}`}><span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />{regOpen ? "Registration open" : "Registration closed"}</span>
              {earlyBird && <span className="rounded-full bg-warning-soft px-3 py-1 font-semibold text-warning-ink">Early-bird rate until {shortDate(earlyBird.date)}</span>}
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2" style={{ perspective: 900 }}>
              {call.fees.map((f, i) => {
                const regular = currency === "inr" ? f.inr : f.usd;
                const early = currency === "inr" ? f.earlyInr : f.earlyUsd;
                return (
                  <div key={f.category} className={`fare flex flex-col gap-2 rounded-[18px] border bg-white p-6 ${i === 0 ? "border-primary-soft-border" : "border-border"}`}>
                    <div className="flex items-center justify-between gap-2"><span className="font-semibold">{f.category}</span>{i === 0 && <span className="sc-mono rounded bg-primary-soft px-1.5 py-0.5 text-[0.625rem] font-bold tracking-[0.1em] text-primary">MOST COMMON</span>}</div>
                    {early && earlyBird ? (
                      <div className="flex flex-wrap items-end gap-x-3">
                        <span className="sc-display text-[2.25rem] font-semibold leading-none">{early}</span>
                        <span className="pb-1 text-[0.9375rem] text-ink-faint line-through">{regular}</span>
                        <span className="sc-mono w-full pt-1 text-[0.625rem] font-bold tracking-[0.1em] text-warning-ink">EARLY BIRD · THEN {regular}</span>
                      </div>
                    ) : <span className="sc-display text-[2.25rem] font-semibold leading-none">{regular}</span>}
                    <span className="text-[0.8125rem] text-ink-soft">{f.mode}</span>
                  </div>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="m-0 text-sm text-ink-soft">{call.feeNote}</p>
              {regOpen && <a href="#" data-cursor="Register" className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-white hover:bg-primary-hover"><Ticket size="1rem" aria-hidden="true" /> Register to attend</a>}
            </div>
          </section>

          {/* Venue */}
          <section id="venue" data-rise className={`flex ${SCROLL} flex-col gap-6`}>
            <SectionHead n={ids.indexOf("venue") + 1} title="Venue" />
            <div className="grid overflow-hidden rounded-[22px] border border-border bg-white md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
              <div className="flex flex-col gap-2.5 p-7">
                <span className="sc-display text-xl font-semibold">{call.venue.name}</span>
                <span className="text-[0.9375rem] leading-relaxed text-ink-soft">{call.venue.address}</span>
                <span className="inline-flex items-center gap-1.5 text-[0.9375rem] font-semibold"><MapPin size="0.9375rem" className="text-primary" aria-hidden="true" /><span><PlaceName parts={[call.city]} country={call.country} empty="Online" /></span></span>
                <span className="text-[0.9375rem] text-ink-soft">{call.venue.note}</span>
                {call.mode !== "Online" && <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${call.venue.name}, ${call.venue.address}`)}`} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1.5 text-[0.9375rem] font-semibold text-primary hover:underline">Open in Maps <ArrowUpRight size="0.9375rem" aria-hidden="true" /></a>}
              </div>
              {/* a drawn map: streets, a river, and the pin */}
              <div aria-hidden="true" className="sc-map relative min-h-[13.75rem] overflow-hidden bg-[#eef0f7]" style={{ backgroundImage: "linear-gradient(#fff 3px, transparent 3px), linear-gradient(90deg, #fff 3px, transparent 3px)", backgroundSize: "56px 56px" }}>
                <div className="absolute -left-10 top-[58%] h-10 w-[140%] -rotate-12 bg-[#dbe4ff]" />
                <div className="absolute left-[18%] top-0 h-full w-3 rotate-[20deg] bg-white" />
                <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-full">
                  <span className="absolute left-1/2 top-full h-3 w-8 -translate-x-1/2 rounded-full bg-black/15 blur-[2px]" />
                  <span className="sc-live absolute left-1/2 top-full h-10 w-10 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/25" />
                  <MapPin size="2.75rem" className="relative fill-primary text-white drop-shadow-lg" />
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Side: deadline, reminders, quick info, organizer */}
        <aside className="flex w-full flex-col gap-5 lg:w-[21.25rem] lg:shrink-0">
          <div className="sc-night flex flex-col gap-4 rounded-[22px] p-6 text-white">
            <span className="sc-mono text-[0.6875rem] font-bold tracking-[0.16em] text-amber-300">{call.deadlineFor.toUpperCase()} DEADLINE</span>
            <div className="grid grid-cols-3 gap-2 text-center">
              {([["DAYS", countdown?.d], ["HRS", countdown?.h], ["MIN", countdown?.m]] as const).map(([k, v]) => (
                <div key={k} className="flex flex-col items-center gap-1.5 rounded-xl bg-white/5 py-3">
                  <SplitFlap text={v === undefined ? "" : String(v).padStart(2, "0")} length={2} size="md" tone={k === "DAYS" ? "amber" : "light"} />
                  <span className="sc-mono text-[0.625rem] tracking-[0.14em] text-slate-400">{k}</span>
                </div>
              ))}
            </div>
            <div className="text-sm text-slate-300">{shortDate(call.deadline)} · 23:59 {call.timeZone}</div>
            <div className="text-xs text-slate-400">Last updated {shortDate(call.updated)}{recentlyUpdated(call) ? " · recent" : ""}</div>
            <a href="#" data-cursor="Submit" className="sc-keep-light flex h-12 items-center justify-center gap-2 rounded-xl bg-white font-bold text-[var(--primary-deep)] transition-colors hover:bg-[var(--primary-soft)]"><Send size="1rem" aria-hidden="true" /> Submit via Smartconferu</a>
          </div>

          <RemindCard call={call} />

          <div className={`${CARD} px-6 py-5`}>
            <span className={LABEL}>QUICK INFO</span>
            <dl className="m-0 mt-3 grid grid-cols-[104px_1fr] gap-y-3 text-sm">
              {[["Event type", call.type], ["Format", call.mode], ["Country", call.country ? <CountryName country={call.country} /> : "Online"], ["Month", monthLabel(month)], ["Series", `${call.edition} edition`], ["Language", call.language], ["Listed", shortDate(call.listed)]].map(([k, v]) => (
                <div key={String(k)} className="contents"><dt className="text-ink-soft">{k}</dt><dd className="m-0 font-semibold">{v}</dd></div>
              ))}
            </dl>
          </div>

          <div className={`${CARD} flex flex-col gap-4 px-6 py-5`}>
            <span className={LABEL}>ORGANIZER</span>
            <div className="flex items-center gap-3">
              <span className="sc-display flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary-soft text-lg font-semibold text-primary">{call.organizer.charAt(0)}</span>
              <div className="min-w-0 flex-1"><div className="font-semibold leading-snug">{call.organizer}</div>{call.verified && <div className="inline-flex items-center gap-1 text-[0.8125rem] text-success-ink"><BadgeCheck size="0.875rem" aria-hidden="true" /> Verified</div>}</div>
            </div>
            <div className="flex flex-col gap-2 border-t border-border pt-4 text-sm">
              <span className="inline-flex items-center gap-2"><User size="0.9375rem" className="text-ink-faint" aria-hidden="true" /><span className="text-ink-soft">Contact:</span><span className="font-semibold">{call.contact.name}</span></span>
              <a href={`mailto:${call.contact.email}?subject=${encodeURIComponent(`Enquiry about ${call.acronym}`)}`} className="inline-flex min-w-0 items-center gap-2 font-semibold text-primary hover:underline"><Mail size="0.9375rem" className="shrink-0" aria-hidden="true" /><span className="truncate">{call.contact.email}</span></a>
            </div>
          </div>

          <div className="flex flex-col items-center gap-1.5 text-[0.8125rem] text-ink-soft">
            <span>Last updated {shortDate(call.updated)}</span>
            <span className="flex gap-3">
              <a href="#" className="inline-flex items-center gap-1 hover:text-primary hover:underline"><Pencil size="0.75rem" aria-hidden="true" /> Suggest an edit</a>
              <a href="#" className="inline-flex items-center gap-1 hover:text-primary hover:underline"><Flag size="0.75rem" aria-hidden="true" /> Report an issue</a>
            </span>
          </div>
        </aside>
      </main>

      {/* Keep exploring: what next, similar events, browse pages */}
      <section aria-labelledby="explore-title" className="border-t border-border bg-white">
        <div className="mx-auto flex max-w-[77.5rem] flex-col gap-10 px-6 py-14 sm:px-8">
          <div className="flex flex-col gap-1.5">
            <span className="sc-mono text-[0.6875rem] font-bold tracking-[0.16em] text-primary">KEEP EXPLORING</span>
            <h2 id="explore-title" className="sc-display m-0 text-[1.875rem] font-semibold leading-tight">Find what&apos;s next</h2>
          </div>

          <div className="flex flex-wrap gap-2.5">
            {[
              ...call.topics.slice(0, 2).map((t) => [`More on ${t}`, list({ topic: t })]),
              ...(call.city ? [[`Conferences in ${call.city}`, list({ city: call.city })]] : []),
              ...(call.country && call.country !== call.city ? [[`Conferences in ${call.country}`, list({ country: call.country }), call.country]] : []),
              [`Happening in ${monthLabel(month)}`, list({ month })],
              ["All open calls", "/smart-cfp#results"],
            ].map(([label, href, country]) => (
              <Link key={href} href={href} className="group inline-flex h-11 items-center gap-2 rounded-full border border-border-strong px-4 text-sm font-semibold transition-colors hover:border-primary hover:bg-primary-soft hover:text-primary"><span>{country ? <>Conferences in <CountryName country={country} /></> : label}</span><ArrowRight size="0.9375rem" className="transition-transform group-hover:translate-x-0.5" aria-hidden="true" /></Link>
            ))}
          </div>

          {similar.length > 0 && (
            <div className="flex flex-col gap-4">
              <h3 className="m-0 text-lg font-semibold">Similar events</h3>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                {similar.map((s) => {
                  const sl = daysLeft(s.deadline);
                  return (
                    <article key={s.slug} className="track flex flex-col gap-3 rounded-[20px] border border-border bg-canvas p-5">
                      <div className="flex items-center justify-between gap-2 text-xs font-bold">
                        <span className="rounded-md bg-white px-2 py-1 text-ink">{s.type}</span>
                        <span className={`sc-mono ${sl <= 15 ? "text-danger-ink" : "text-primary"}`}>{sl} DAYS LEFT</span>
                      </div>
                      <h4 className="sc-display m-0 line-clamp-2 text-[1.125rem] font-semibold leading-snug"><Link href={`/smart-cfp/${s.slug}`} data-cursor="View" className="hover:text-primary">{s.title}</Link></h4>
                      <div className="flex flex-col gap-1 text-[0.8125rem] text-ink-soft">
                        <span className="inline-flex items-center gap-1.5"><CalendarPlus size="0.875rem" aria-hidden="true" />{dateSpan(s)}</span>
                        <span className="inline-flex items-center gap-1.5"><MapPin size="0.875rem" aria-hidden="true" /><span><PlaceName parts={[s.city]} country={s.country} empty="Online" /></span></span>
                      </div>
                      <Link href={`/smart-cfp/${s.slug}`} className="mt-auto inline-flex h-10 items-center justify-center gap-1.5 rounded-[11px] bg-navy text-sm font-semibold text-white hover:bg-primary">View details <ArrowRight size="0.875rem" aria-hidden="true" /></Link>
                    </article>
                  );
                })}
              </div>
            </div>
          )}

        </div>
      </section>

    </div>
  );
}
