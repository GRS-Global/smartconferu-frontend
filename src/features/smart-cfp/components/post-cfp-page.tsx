"use client";

import { Check, Link2, Loader2, Sparkles, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { PlaceName } from "@/features/smart-cfp/components/place-name";
import { CountrySelect } from "@/components/ui/country-select";
import { SAMPLE_CALLS, photoOptions, shortDate, type Attendance, type PlacePhoto, type SmartCall, type TemplateId } from "../sample-data";
import { suggestTemplate, templateInfo } from "../templates";
import { BackgroundPicker, ColourPicker } from "./colour-picker";
import { LookPicker, LookPreview, PhotoPicker } from "./look-picker";
import { SmartCfpHeader } from "./smart-cfp-header";
import { SplitFlap } from "./split-flap";
import { MiniPass } from "./tickets";
import "./smart-cfp.css";

/* "Post a CFP" — the ticket printer. The organizer pastes their conference website; while the AI reads it, the printer's display
   flips through the pages it reads and the listing's ticket slides out of the slot. Then they review the pre-filled form; the
   ticket beside it changes as they type, and they pick the venue photo and the page look (with a full preview of the real page).
   DESIGN PREVIEW — no AI call yet: the reading is a short animation and the form holds sample answers (fields marked AI / Check /
   Missing). Save and Submit do nothing yet. */

type Phase = "link" | "fetching" | "review";
type Mark = "ai" | "check" | "missing" | undefined;

const STEPS = ["Paste link", "AI extracts", "Review & pick a look", "Submit"];
const PAGES_READ = ["Home page", "Call for papers", "Important dates", "Registration & fees", "Committee", "Venue"];
const CARD = "rounded-[18px] border border-border bg-white";
const H2 = "sc-display m-0 text-xl font-semibold";

function Badge({ mark, children }: { mark: Exclude<Mark, undefined>; children?: ReactNode }) {
  const tone = mark === "ai" ? "bg-primary-soft text-primary" : mark === "check" ? "bg-warning-soft text-warning-ink" : "bg-danger-soft text-danger-ink";
  return <span className={`ml-1.5 rounded-md px-1.5 py-0.5 align-[1px] text-[0.6875rem] font-bold ${tone}`}>{children ?? (mark === "ai" ? "✦ AI" : mark === "check" ? "Check" : "Missing")}</span>;
}

const fieldClass = (mark: Mark) => `sc-field ${mark === "ai" ? "sc-ai" : mark === "check" ? "sc-check" : mark === "missing" ? "sc-missing" : ""}`;

function Field({ label, mark, note, children }: { label: string; mark?: Mark; note?: string; children: ReactNode }) {
  return (
    <label className="flex min-w-0 flex-col gap-1.5 text-sm font-semibold text-ink">
      <span>{label}{mark && <Badge mark={mark} />}</span>
      {children}
      {note && <span className="text-xs font-medium text-warning-ink">{note}</span>}
    </label>
  );
}

const Input = ({ mark, ...p }: { mark?: Mark } & React.InputHTMLAttributes<HTMLInputElement>) => <input className={fieldClass(mark)} {...p} />;

function rangeLabel(start: string, end: string): string {
  if (!start) return "";
  if (!end || end === start) return shortDate(start);
  return `${shortDate(start)} – ${shortDate(end)}`;
}

export function PostCfpPage({ fontClass }: { fontClass: string }) {
  const [phase, setPhase] = useState<Phase>("link");
  const [read, setRead] = useState(0); // how many of the site's pages the AI has read (the printer's display)
  const [title, setTitle] = useState("International Conference on Artificial Intelligence and Data Science");
  const [acronym, setAcronym] = useState("ICAIDS 2027");
  const [city, setCity] = useState("New York");
  const [country, setCountry] = useState("United States");
  const [start, setStart] = useState("2027-03-18");
  const [end, setEnd] = useState("2027-03-20");
  const [deadline, setDeadline] = useState("2027-01-15");
  const [url, setUrl] = useState("https://icaids2027.org/call-for-papers");
  const [mode, setMode] = useState("Hybrid");
  const [topics, setTopics] = useState(["Machine learning", "Deep learning", "NLP", "Large language models", "Computer vision", "Big data", "MLOps", "Responsible AI", "Healthcare AI"]);
  const [topicDraft, setTopicDraft] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [subject, setSubject] = useState("Computer Science & IT");
  const [lookPick, setLookPick] = useState<TemplateId | null>(null); // null = follow the suggestion
  const [photoPick, setPhotoPick] = useState<PlacePhoto | null | undefined>(undefined); // undefined = the photo found for the city
  const [preview, setPreview] = useState<TemplateId | null>(null);
  const [accent, setAccent] = useState<string | null>(null); // null = the look's own colour
  const [background, setBackground] = useState<string | null>(null); // null = the look's own background
  const closePreview = useCallback(() => setPreview(null), []);
  const timer = useRef<ReturnType<typeof setInterval>>(undefined);
  useEffect(() => () => clearInterval(timer.current), []);

  const fetchAI = () => {
    setPhase("fetching");
    setRead(0);
    clearInterval(timer.current);
    let n = 0;
    timer.current = setInterval(() => {
      n += 1;
      setRead(n);
      if (n > PAGES_READ.length) { clearInterval(timer.current); setPhase("review"); }
    }, 480);
  };
  const place = mode === "Online" ? "Online" : <PlaceName parts={[city]} country={country} />;
  const options = mode === "Online" ? [] : photoOptions(city, country);
  const photo = photoPick === undefined ? (options[0] ?? null) : photoPick;
  const suggested = suggestTemplate(subject, mode, !!photo);
  const look = lookPick ?? suggested;
  // The details page as researchers would see it, from what has been entered so far (the rest is sample content for the preview).
  const previewCall: SmartCall = useMemo(() => ({
    ...SAMPLE_CALLS[0], title, acronym, subject, start, end, deadline,
    mode: (mode === "On-site" ? "In person" : mode) as Attendance,
    city: mode === "Online" ? "" : city, country: mode === "Online" ? "" : country,
    topics: topics.slice(0, 4), look, photo, accent, background,
  }), [title, acronym, subject, start, end, deadline, mode, city, country, topics, look, photo, accent, background]);
  const pass = <MiniPass acronym={acronym} title={title} place={place} dates={rangeLabel(start, end)} deadline={deadline ? `Full paper · ${shortDate(deadline)}` : ""} mode={mode} />;
  const display = phase === "link" ? "READY" : phase === "fetching" ? (read < PAGES_READ.length ? PAGES_READ[read] : "PRINTING") : "PRINTED";
  const stepIdx = phase === "link" ? 0 : phase === "fetching" ? 1 : 2;
  let host = "the website";
  try { host = new URL(url).host; } catch { /* not a full address yet */ }

  const addTopic = () => {
    const t = topicDraft.trim();
    if (t && !topics.includes(t)) setTopics([...topics, t]);
    setTopicDraft("");
  };

  return (
    <div className={`${fontClass} min-h-screen bg-canvas text-ink`}>
      <SmartCfpHeader />

      {/* Hero: steps, the link box, a floating 3D stack of pages */}
      <section className="sc-night overflow-hidden text-white">
        <div className="mx-auto flex max-w-[77.5rem] flex-wrap items-start gap-10 px-6 pb-4 pt-11 sm:px-8">
          <div className="flex min-w-0 flex-[999_1_35rem] flex-col gap-[1.125rem]">
            <ol className="m-0 flex list-none flex-wrap gap-2 p-0 text-[0.8125rem] font-semibold">
              {STEPS.map((s, i) => {
                const done = i < stepIdx, cur = i === stepIdx;
                return (
                  <li key={s} aria-current={cur ? "step" : undefined} className={`inline-flex items-center gap-2 rounded-full py-1.5 pl-1.5 pr-3.5 ${cur ? "bg-white text-ink" : `bg-white/10 ${done ? "text-violet-200" : "text-slate-400"}`}`}>
                    <span className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs ${done || cur ? "bg-primary text-white" : "bg-white/10 text-slate-300"}`}>{done ? <Check size="0.8125rem" aria-hidden="true" /> : i + 1}</span>{s}
                  </li>
                );
              })}
            </ol>
            <h1 className="sc-display m-0 text-[2.125rem] font-semibold leading-[1.1] tracking-[-0.01em] sm:text-[2.625rem]">Paste your conference link.<br />We&apos;ll draft the CFP for you.</h1>
            <p className="m-0 max-w-[38.75rem] text-[1.0625rem] leading-relaxed text-slate-300">Our AI reads the website and its CFP pages, then pre-fills every field. Fields marked <b className="text-amber-300">Check</b> were unclear — please confirm them before you submit.</p>
            <form onSubmit={(e) => { e.preventDefault(); fetchAI(); }} className="flex max-w-[47.5rem] flex-wrap gap-2 rounded-[18px] bg-white p-2">
              <label className="flex flex-[1_1_20rem] items-center gap-2.5 px-3.5 text-ink-faint">
                <Link2 size="1.25rem" aria-hidden="true" /><span className="sr-only">Conference website</span>
                <input type="url" required value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://your-conference.org" className="h-[3.125rem] w-full border-0 bg-transparent text-base text-ink outline-none" />
              </label>
              <button type="submit" disabled={phase === "fetching"} className="inline-flex h-[3.375rem] items-center gap-2.5 rounded-xl bg-primary px-6 text-base font-semibold text-white hover:bg-primary-hover disabled:opacity-80">
                {phase === "fetching" ? <Loader2 size="1.125rem" className="sc-spinner" aria-hidden="true" /> : <Sparkles size="1.125rem" aria-hidden="true" />}
                {phase === "fetching" ? "Reading…" : phase === "review" ? "Fetch again" : "Fetch with AI"}
              </button>
            </form>
            <div className="text-sm text-slate-400">No website? <button type="button" onClick={() => setPhase("review")} className="text-violet-200 hover:underline">Upload a CFP brochure (PDF)</button> or <button type="button" onClick={() => setPhase("review")} className="text-violet-200 hover:underline">fill the form manually</button>.</div>
          </div>
          {/* the ticket printer */}
          <div className="hidden w-[22.5rem] shrink-0 md:block">
            <div className="rounded-[26px] border border-white/10 bg-gradient-to-b from-[#1a2140] to-[#0e1328] p-4 shadow-[0_40px_70px_-30px_rgba(0,0,0,.9)]">
              <div className="mb-3 flex items-center justify-between gap-3 rounded-xl bg-black/40 px-3 py-2.5">
                <SplitFlap text={display} length={14} size="sm" tone={phase === "review" ? "green" : "amber"} fromBlank={false} />
                <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${phase === "fetching" ? "pr-led bg-amber-400 shadow-[0_0_10px_#fbbf24]" : phase === "review" ? "bg-emerald-400 shadow-[0_0_10px_#34d399]" : "bg-slate-600"}`} aria-hidden="true" />
              </div>
              <div className="pr-slot" aria-hidden="true" />
            </div>
            <div className="pr-window" aria-hidden={phase === "link"}>
              <div className="pr-ticket" data-out={phase !== "link"}>{pass}</div>
            </div>
          </div>
        </div>
      </section>

      {phase === "link" && (
        <div className="mx-auto max-w-[77.5rem] px-6 py-12 sm:px-8">
          <div className="grid gap-4 md:grid-cols-3">
            {[["1", "Paste your link", "Your conference website or its Call for Papers page."], ["2", "AI drafts the listing", "Dates, topics, venue, fees and indexing — read from your pages."], ["3", "Review and submit", "Fix anything marked Check, add what's missing, then submit for review."]].map(([n, t, d]) => (
              <div key={n} className={`${CARD} flex flex-col gap-2 p-6`}>
                <span className="sc-display flex h-10 w-10 items-center justify-center rounded-full bg-primary-soft text-lg font-semibold text-primary">{n}</span>
                <span className="font-semibold">{t}</span>
                <span className="text-sm leading-relaxed text-ink-soft">{d}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {phase === "fetching" && (
        <div className="mx-auto max-w-[77.5rem] px-6 py-7 sm:px-8">
          <div className={`${CARD} flex flex-wrap items-center gap-7 px-6 py-7 sm:px-8`} role="status">
            <Loader2 size="2.75rem" className="sc-spinner text-primary" aria-hidden="true" />
            <div className="flex flex-[1_1_25rem] flex-col gap-2.5">
              <div className="sc-display text-xl font-semibold">Reading {host}…</div>
              <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
                {PAGES_READ.map((p, i) => <span key={p} className={i < read ? "text-success-ink" : i === read ? "font-semibold text-primary" : "text-ink-faint"}>{i < read ? "✓" : "◌"} {p}</span>)}
              </div>
              <div className="h-2 overflow-hidden rounded bg-muted"><div className="h-full rounded bg-primary transition-[width] duration-500" style={{ width: `${Math.min(100, (read / PAGES_READ.length) * 100)}%` }} /></div>
            </div>
          </div>
        </div>
      )}

      {phase === "review" && (
        <>
          <main className="mx-auto flex max-w-[77.5rem] flex-wrap items-start gap-7 px-6 pb-12 pt-7 sm:px-8">
            <div className="flex min-w-0 flex-[999_1_38.75rem] flex-col gap-5">
              <div className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-2xl border border-primary-soft-border bg-primary-soft px-5 py-4 text-[0.9375rem]">
                <span className="inline-flex items-center gap-2 font-bold text-primary"><Sparkles size="1.125rem" aria-hidden="true" /> AI filled 31 of 34 fields</span>
                <span className="text-ink-soft"><Badge mark="ai" /> found on site</span>
                <span className="text-ink-soft"><Badge mark="check" /> 4 fields need your review</span>
                <span className="text-ink-soft"><Badge mark="missing" /> 3 fields not found</span>
              </div>

              <section className={`${CARD} flex flex-col gap-[1.125rem] px-6 py-7 sm:px-8`}>
                <h2 className={H2}>1 · Basic information</h2>
                <Field label="Conference title" mark="ai"><Input mark="ai" value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
                <div className="grid gap-4 sm:grid-cols-3">
                  <Field label="Acronym" mark="ai"><Input mark="ai" value={acronym} onChange={(e) => setAcronym(e.target.value)} /></Field>
                  <Field label="Edition" mark="ai"><Input mark="ai" defaultValue="5th" /></Field>
                  <Field label="Event type" mark="ai"><select className={fieldClass("ai")} defaultValue="Conference"><option>Conference</option><option>Workshop</option><option>Symposium</option><option>Webinar</option></select></Field>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Subject area" mark="ai"><select className={fieldClass("ai")} value={subject} onChange={(e) => setSubject(e.target.value)}><option>Computer Science &amp; IT</option><option>Engineering &amp; Technology</option><option>Medical &amp; Health Sciences</option><option>Business &amp; Economics</option><option>Social Sciences &amp; Humanities</option></select></Field>
                  <Field label="Organizer" mark="ai"><Input mark="ai" defaultValue="Columbia University" /></Field>
                </div>
                <label className="flex flex-col gap-1.5 text-sm font-semibold text-ink">
                  <span>About / description<Badge mark="ai">✦ AI summary</Badge></span>
                  <textarea className={`${fieldClass("ai")} h-[6.875rem] resize-y py-3 leading-relaxed`} defaultValue="ICAIDS 2027 brings together researchers, practitioners and industry leaders to present original work in artificial intelligence, machine learning and data science, with keynotes, peer-reviewed sessions and tutorials." />
                </label>
                <div className="flex flex-wrap items-center gap-4">
                  <div className="flex h-24 w-24 items-center justify-center rounded-[14px] bg-muted text-xs text-ink-soft">Logo</div>
                  <span className="text-[0.8125rem] text-ink-soft">The venue photo and the page&apos;s look are chosen in step 7.</span>
                </div>
              </section>

              <section className={`${CARD} flex flex-col gap-[1.125rem] px-6 py-7 sm:px-8`}>
                <h2 className={H2}>2 · Important dates</h2>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <Field label="Abstract deadline" mark="ai"><Input mark="ai" type="date" defaultValue="2026-12-15" /></Field>
                  <Field label="Full paper deadline" mark="ai"><Input mark="ai" type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} /></Field>
                  <Field label="Acceptance notification" mark="ai"><Input mark="ai" type="date" defaultValue="2027-02-10" /></Field>
                  <Field label="Camera-ready" mark="check" note="Two dates found on site (20 Feb, 25 Feb) — latest used."><Input mark="check" type="date" defaultValue="2027-02-25" /></Field>
                  <Field label="Conference starts" mark="ai"><Input mark="ai" type="date" value={start} onChange={(e) => setStart(e.target.value)} /></Field>
                  <Field label="Conference ends" mark="ai"><Input mark="ai" type="date" value={end} onChange={(e) => setEnd(e.target.value)} /></Field>
                </div>
                <div className="max-w-[20rem]"><Field label="Deadline time zone" mark="ai"><select className={fieldClass("ai")} defaultValue="IST"><option value="IST">IST (UTC+05:30)</option><option value="AoE">AoE (UTC−12)</option><option value="GMT">GMT (UTC+00:00)</option></select></Field></div>
              </section>

              <section className={`${CARD} flex flex-col gap-[1.125rem] px-6 py-7 sm:px-8`}>
                <h2 className={H2}>3 · Location</h2>
                <fieldset className="m-0 border-0 p-0">
                  <legend className="mb-2 text-sm font-semibold">Attendance mode<Badge mark="ai" /></legend>
                  <div className="inline-grid grid-cols-3 gap-1 rounded-xl bg-muted p-1">
                    {["On-site", "Online", "Hybrid"].map((m) => (
                      <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)} className={`h-10 rounded-[9px] px-5 text-sm ${mode === m ? "bg-white font-semibold text-ink shadow-sm" : "text-ink-soft"}`}>{m}</button>
                    ))}
                  </div>
                </fieldset>
                {mode !== "Online" && (
                  <div className="grid gap-4 sm:grid-cols-3">
                    <Field label="Venue" mark="check"><Input mark="check" defaultValue="Low Memorial Library, Columbia University" /></Field>
                    <Field label="City" mark="ai"><Input mark="ai" value={city} onChange={(e) => setCity(e.target.value)} /></Field>
                    {/* Not a <Field>: that is a <label>, and a click inside the open list would press its button again. */}
                    <div className="flex min-w-0 flex-col gap-1.5 text-sm">
                      <span className="font-semibold text-ink">Country<Badge mark="ai" /></span>
                      <CountrySelect value={country} onChange={setCountry} ariaLabel="Country" className={fieldClass("ai")} />
                    </div>
                  </div>
                )}
              </section>

              <section className={`${CARD} flex flex-col gap-[1.125rem] px-6 py-7 sm:px-8`}>
                <h2 className={H2}>4 · Tracks &amp; topics</h2>
                <div className="flex flex-wrap items-center gap-2 rounded-xl border border-primary-soft-border bg-[#faf8ff] p-2.5">
                  {topics.map((t) => (
                    <span key={t} className="inline-flex items-center gap-1 rounded-full border border-primary-soft-hover bg-white py-1 pl-3 pr-1 text-sm">
                      {t}
                      <button type="button" aria-label={`Remove topic ${t}`} onClick={() => setTopics(topics.filter((x) => x !== t))} className="inline-flex h-6 w-6 items-center justify-center rounded-full text-ink-soft hover:bg-muted"><X size="0.875rem" aria-hidden="true" /></button>
                    </span>
                  ))}
                  <label className="flex-[1_1_10rem]"><span className="sr-only">Add topic</span>
                    <input value={topicDraft} onChange={(e) => setTopicDraft(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addTopic(); } }} placeholder="Add a topic and press Enter…" className="h-[2.125rem] w-full border-0 bg-transparent text-sm outline-none" />
                  </label>
                </div>
                <div className="text-[0.8125rem] text-ink-soft">AI also found 4 tracks: Machine Learning · Language &amp; Vision · Data Engineering · AI for Society — <button type="button" className="font-semibold text-primary hover:underline">edit tracks</button></div>
              </section>

              <section className={`${CARD} flex flex-col gap-[1.125rem] px-6 py-7 sm:px-8`}>
                <h2 className={H2}>5 · Submission &amp; publication</h2>
                <div className="grid gap-4 sm:grid-cols-3">
                  <Field label="Paper types" mark="ai"><Input mark="ai" defaultValue="Full, Short, Poster" /></Field>
                  <Field label="Page limit" mark="ai"><Input mark="ai" defaultValue="8 pages" /></Field>
                  <Field label="Review process" mark="ai"><select className={fieldClass("ai")} defaultValue="Double-blind"><option>Double-blind</option><option>Single-blind</option><option>Open</option></select></Field>
                </div>
                <fieldset className="m-0 flex flex-col gap-2.5 border-0 p-0">
                  <legend className="mb-2 text-sm font-semibold">How authors submit</legend>
                  <label className="flex items-center gap-2.5 rounded-xl border border-border px-3.5 py-3 text-[0.9375rem] has-[:checked]:border-primary has-[:checked]:bg-[#faf8ff]"><input type="radio" name="sc-sub" defaultChecked className="h-[1.125rem] w-[1.125rem] accent-[var(--primary)]" /><span><b>Through Smartconferu</b> — collect papers, reviews and plagiarism reports here</span></label>
                  <label className="flex items-center gap-2.5 rounded-xl border border-border px-3.5 py-3 text-[0.9375rem] has-[:checked]:border-primary has-[:checked]:bg-[#faf8ff]"><input type="radio" name="sc-sub" className="h-[1.125rem] w-[1.125rem] accent-[var(--primary)]" /><span>External link (EasyChair, CMT, email…)</span></label>
                </fieldset>
                <fieldset className="m-0 border-0 p-0">
                  <legend className="mb-2 text-sm font-semibold">Indexing &amp; publisher<Badge mark="ai" /></legend>
                  <div className="flex flex-wrap gap-x-5 gap-y-2.5 text-[0.9375rem]">
                    {[["Scopus", true], ["IEEE Xplore", true], ["DBLP", true], ["Springer", false], ["Web of Science", false], ["UGC-CARE", false]].map(([n, on]) => (
                      <label key={n as string} className="flex min-h-7 items-center gap-2"><input type="checkbox" defaultChecked={on as boolean} className="h-[1.125rem] w-[1.125rem] accent-[var(--primary)]" />{n}</label>
                    ))}
                  </div>
                </fieldset>
              </section>

              <section className={`${CARD} flex flex-col gap-[1.125rem] px-6 py-7 sm:px-8`}>
                <div className="flex flex-wrap items-center justify-between gap-2"><h2 className={H2}>6 · Registration fees<Badge mark="check" /></h2><button type="button" className="text-sm font-semibold text-primary hover:underline">+ Add category</button></div>
                <div className="overflow-x-auto">
                  <div className="flex min-w-[30rem] flex-col gap-2.5">
                    <div className="grid grid-cols-[2fr_1fr_1fr_2.75rem] gap-2.5 text-[0.8125rem] font-bold text-ink-soft"><span>Category</span><span>INR</span><span>USD</span><span /></div>
                    {[["Student author", "6,000", "150", false], ["Academic / Researcher", "9,000", "250", true], ["Industry professional", "12,000", "350", true]].map(([c, inr, usd, chk]) => (
                      <div key={c as string} className="grid grid-cols-[2fr_1fr_1fr_2.75rem] items-center gap-2.5">
                        <Input mark="ai" aria-label="Category" defaultValue={c as string} />
                        <Input mark="ai" aria-label={`${c} fee in INR`} defaultValue={inr as string} />
                        <Input mark={chk ? "check" : "ai"} aria-label={`${c} fee in USD`} defaultValue={usd as string} />
                        <button type="button" aria-label={`Remove ${c}`} className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-ink-soft hover:bg-muted"><X size="1.125rem" aria-hidden="true" /></button>
                      </div>
                    ))}
                  </div>
                </div>
                <span className="text-xs text-warning-ink">USD amounts were converted from a 2026 fee table — confirm they are current.</span>
              </section>

              <section id="look" className={`${CARD} flex scroll-mt-[calc(var(--site-nav-h,4.5rem)+24px)] flex-col gap-[1.125rem] px-6 py-7 sm:px-8`}>
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <div className="flex flex-col gap-1">
                    <h2 className={H2}>7 · Page look</h2>
                    <span className="text-[0.8125rem] text-ink-soft">Every look shows the same details; only the style changes. You can change it later.</span>
                  </div>
                  <button type="button" onClick={() => setPreview(look)} className="text-sm font-semibold text-primary hover:underline">Preview your page ↗</button>
                </div>
                {mode !== "Online" && <PhotoPicker city={city} options={options} value={photo} onChange={setPhotoPick} />}
                <LookPicker value={look} suggested={suggested} photo={photo} accent={accent} background={background} onChange={setLookPick} onPreview={setPreview} />
                <div className="flex flex-col gap-3 rounded-[16px] border border-border bg-canvas px-5 py-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-sm font-semibold">Page colour</span>
                    <span className="text-[0.75rem] text-ink-soft">Buttons, links and highlights in your look use this colour. Match your conference logo.</span>
                  </div>
                  <ColourPicker value={accent} background={background} look={look} onChange={setAccent} />
                </div>
                <div className="flex flex-col gap-3 rounded-[16px] border border-border bg-canvas px-5 py-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-sm font-semibold">Page background</span>
                    <span className="text-[0.75rem] text-ink-soft">Light backgrounds only. Text and borders adjust for you; cards stay white.</span>
                  </div>
                  <BackgroundPicker value={background} look={look} onChange={setBackground} />
                </div>
              </section>

              <section className={`${CARD} flex flex-col gap-[1.125rem] px-6 py-7 sm:px-8`}>
                <h2 className={H2}>8 · Contact</h2>
                <div className="grid gap-4 sm:grid-cols-3">
                  <Field label="Contact email" mark="ai"><Input mark="ai" type="email" defaultValue="icaids2027@columbia.edu" /></Field>
                  <Field label="Phone" mark="missing"><Input mark="missing" type="tel" placeholder="+91" /></Field>
                  <Field label="Contact person" mark="missing"><Input mark="missing" placeholder="Full name" /></Field>
                </div>
                <label className="flex items-start gap-2.5 text-sm leading-normal text-ink-soft"><input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="mt-0.5 h-[1.125rem] w-[1.125rem] accent-[var(--primary)]" />I confirm I am authorised to list this event and that the details above are accurate.</label>
              </section>
            </div>

            <aside className="flex w-full flex-col gap-5 lg:sticky lg:top-[calc(var(--site-nav-h,4.5rem)+24px)] lg:w-[22.5rem] lg:shrink-0">
              <div className={`${CARD} flex flex-col gap-3.5 px-6 py-[1.375rem]`}>
                <div className="flex items-center justify-between"><span className="sc-display text-[1.0625rem] font-semibold">Your ticket</span><button type="button" onClick={() => setPreview(look)} className="text-sm font-semibold text-primary hover:underline">Full page ↗</button></div>
                <div className="text-[0.8125rem] text-ink-soft">Updates as you edit the form.</div>
                {pass}
                <a href="#look" className="flex items-center justify-between rounded-xl border border-border px-3.5 py-2.5 text-sm hover:border-primary"><span className="text-ink-soft">Page look</span><span className="flex items-center gap-2 font-semibold">{accent && <span className="h-3.5 w-3.5 rounded-full" style={{ background: accent }} aria-hidden="true" />}{templateInfo(look).name} →</span></a>
              </div>

              <div className={`${CARD} flex flex-col gap-3.5 px-6 py-[1.375rem]`}>
                <span className="sc-display text-[1.0625rem] font-semibold">Completeness</span>
                <div className="flex items-center gap-4">
                  <div className="flex h-[4.75rem] w-[4.75rem] shrink-0 items-center justify-center rounded-full" style={{ background: "conic-gradient(var(--primary) 0 91%, var(--border) 91% 100%)" }} role="img" aria-label="91% complete">
                    <div className="sc-display flex h-[3.625rem] w-[3.625rem] items-center justify-center rounded-full bg-white text-lg font-semibold">91%</div>
                  </div>
                  <div className="text-sm leading-relaxed text-ink-soft">Resolve <b className="text-ink">4 checks</b> and <b className="text-ink">3 missing</b> fields before submitting.</div>
                </div>
                <ul className="m-0 flex list-none flex-col gap-2 p-0 text-sm">
                  {[["Camera-ready date", "Review"], ["Venue", "Review"], ["Fees (USD)", "Review"], ["Contact person & phone", "Add"]].map(([k, a]) => (
                    <li key={k} className="flex justify-between"><span>{k}</span><span className="font-semibold text-primary">{a}</span></li>
                  ))}
                </ul>
              </div>

              <div className="rounded-[18px] border border-dashed border-primary-soft-border bg-[#faf8ff] px-[1.375rem] py-5 text-sm leading-relaxed text-ink-soft">
                <b className="text-ink">Source pages read</b><br />/ · /call-for-papers · /important-dates · /registration · /venue
                <div className="mt-2"><button type="button" onClick={fetchAI} className="font-semibold text-primary hover:underline">Re-fetch from website</button></div>
              </div>
            </aside>
          </main>

          <div className="sticky bottom-0 z-10 border-t border-border bg-white/95 shadow-[0_-8px_24px_-12px_rgba(11,16,32,.18)] backdrop-blur">
            <div className="mx-auto flex max-w-[77.5rem] flex-wrap items-center gap-3 px-6 py-3.5 sm:px-8">
              <span className="flex-1 text-sm text-ink-soft">Draft saved automatically</span>
              <button type="button" className="h-12 rounded-xl border border-border-strong bg-white px-5 text-[0.9375rem] font-semibold hover:bg-muted">Save draft</button>
              <button type="button" onClick={() => setPreview(look)} className="inline-flex h-12 items-center rounded-xl border border-border-strong px-5 text-[0.9375rem] font-semibold hover:bg-muted">Preview page</button>
              <button type="button" disabled={!confirmed} title={confirmed ? undefined : "Tick the confirmation in Contact first"} className="h-12 rounded-xl bg-primary px-6 text-[0.9375rem] font-semibold text-white hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50">Submit for review</button>
            </div>
          </div>
        </>
      )}

      {preview && <LookPreview call={previewCall} look={preview} chosen={look} onLook={setPreview} onUse={(t) => { setLookPick(t); setPreview(null); }} onClose={closePreview} onColour={setAccent} onBackground={setBackground} />}
    </div>
  );
}
