"use client";

import { ArrowLeft, ArrowRight, BarChart3, BookOpen, CreditCard, FileUp, Globe, Plus, Rocket, SearchCheck, ShieldCheck, Sparkles, Users, Workflow } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from "react";
import { authService } from "@/features/auth/auth-service";
import { AUTH_CONFIGURED, DATA_SOURCE } from "@/lib/config";
import { loadOpenCalls, type OpenCall } from "../open-calls";
import { AiShowcase } from "./ai-showcase";
import { SiteHeader } from "@/components/layout/site-header";
import "./home.css";

/* The public home page: "Every conference tells a story". A 3D book whose chapters are the conferences with an open Call for Papers,
   a bookshelf of the same conferences, how it works, who it is for, and a closing call to action. Colours are the sign-in page's:
   navy under the same photo, violet buttons. */

/** Loaded on its own, after the page: it brings every country's flag, which the home page itself doesn't need. */
const PlaceName = dynamic(() => import("@/components/ui/country-name").then((m) => m.PlaceName));

/** At most this many conferences get a page in the book (soonest deadline first); the shelf shows more. */
const BOOK_CHAPTERS = 3;
const SHELF_SPINES = 8;
const ROMAN = ["I", "II", "III", "IV", "V"];
const SPINE_COLORS = ["#7c3aed", "#2e1065", "#4c1d95", "#1e293b", "#5b21b6", "#312e81"];
const SPINE_SIZES = [{ w: 84, h: 300 }, { w: 74, h: 270 }, { w: 70, h: 285 }, { w: 66, h: 250 }, { w: 72, h: 265 }, { w: 68, h: 290 }, { w: 76, h: 255 }, { w: 70, h: 280 }];

const PRIMARY_BTN = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3 text-[0.9375rem] font-semibold text-white transition-all hover:bg-primary-hover hover:shadow-[0_0_30px_rgba(124,58,237,0.35)]";
const GHOST_BTN = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/25 px-6 py-3 text-[0.9375rem] font-medium text-white transition-colors hover:bg-white/10";
const KICKER = "text-[0.8125rem] font-semibold uppercase tracking-[0.08em]";

function ArrowButton({ dir, onClick, label, tone = "light", hidden }: { dir: "next" | "prev"; onClick: () => void; label: string; tone?: "light" | "accent"; hidden: boolean }) {
  return (
    <button
      type="button" onClick={onClick} aria-label={label} tabIndex={hidden ? -1 : undefined}
      className="hb-turn" style={{ [dir === "next" ? "right" : "left"]: 14, ...(tone === "accent" ? { background: "var(--primary)", borderColor: "var(--primary)", color: "#fff" } : {}) }}
    >
      {dir === "next" ? <ArrowRight size="1.125rem" aria-hidden="true" /> : <ArrowLeft size="1.125rem" aria-hidden="true" />}
    </button>
  );
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <span className="text-ink-muted">{label}</span>
      <span className="min-w-0 break-words">{children}</span>
    </>
  );
}

/** Dashboard / Log out for a visitor who is already signed in, else Log in. */
function useSignedIn(): [boolean, () => Promise<void>] {
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    if (DATA_SOURCE !== "api" || !AUTH_CONFIGURED) return undefined;
    let live = true;
    void authService().then((a) => a.isSignedIn()).then((ok) => { if (live) setSignedIn(ok); }).catch(() => undefined);
    return () => { live = false; };
  }, []);
  const signOut = async () => {
    await (await authService()).signOut().catch(() => undefined);
    setSignedIn(false);
  };
  return [signedIn, signOut];
}

/** `fontClass` sets --font-fraunces, the display serif (loaded by the page). */
export function HomePage({ fontClass }: { fontClass: string }) {
  const [calls, setCalls] = useState<OpenCall[] | null>(null);
  const [page, setPage] = useState(0); // how many leaves are turned: 0 = closed on the cover
  const touched = useRef(false);
  const root = useRef<HTMLDivElement>(null);

  // Sections fade up as they scroll into view. Content is only hidden once this has run (class hb-js), so it never stays invisible.
  useEffect(() => {
    const el = root.current;
    if (!el || typeof IntersectionObserver === "undefined") return undefined;
    el.classList.add("hb-js");
    const seen = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) { e.target.classList.add("hb-in"); seen.unobserve(e.target); }
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    el.querySelectorAll("[data-reveal]").forEach((n) => seen.observe(n));
    return () => seen.disconnect();
  }, [calls]);

  // The page's own links (#open-calls, #ai, …) glide to their section instead of jumping. Done here, not with CSS scroll-behavior on <html>:
  // the app keeps this page alive (hidden) after you leave it, and that rule would then make every other screen scroll smoothly too.
  const glide = (e: MouseEvent<HTMLDivElement>) => {
    const link = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="#"]');
    const id = link?.getAttribute("href")?.slice(1);
    const target = id ? document.getElementById(id) : null;
    if (!target || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    target.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" });
    window.history.replaceState(window.history.state, "", `#${id}`);
  };
  const [signedIn] = useSignedIn();

  useEffect(() => {
    const ctrl = new AbortController();
    void loadOpenCalls(ctrl.signal).then((list) => {
      if (ctrl.signal.aborted) return;
      setCalls(list);
      // Open the book on the first conference, unless the visitor is already turning pages.
      if (list.length > 0 && !touched.current) setPage(1);
    });
    return () => ctrl.abort();
  }, []);

  const chapters = (calls ?? []).slice(0, BOOK_CHAPTERS);
  const leaves = 1 + chapters.length; // the cover, then one leaf per conference; the last right-hand page is "your conference"
  const go = (n: number) => { touched.current = true; setPage(Math.max(0, Math.min(leaves, n))); };
  const next = () => go(page + 1);
  const prev = () => go(page - 1);
  // Only the two pages facing the reader can be used (Tab skips the rest).
  const frontHidden = (i: number) => page !== i;
  const backHidden = (i: number) => page !== i + 1;
  const leafStyle = (i: number) => ({ transform: i < page ? "rotateY(-180deg)" : "rotateY(0deg)", zIndex: i < page ? i + 1 : 20 - i });
  const tabs = [{ label: "Cover", n: 0 }, ...chapters.map((c, i) => ({ label: c.acronym, n: i + 1 })), { label: "Your chapter", n: leaves }];

  return (
    <div ref={root} onClick={glide} className={`${fontClass} hb-home min-h-screen bg-canvas text-ink`}>
      <SiteHeader overlay />

      {/* Hero: the sign-in page's backdrop (photo under a navy scrim). It starts under the sticky header (pulled up by its height). */}
      <section className="relative -mt-[var(--hb-nav-h,84px)] overflow-hidden bg-navy pb-20 pt-[var(--hb-nav-h,84px)] text-slate-100">
        <div aria-hidden="true" className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: "url(/auth-bg.webp)" }}>
          <div className="absolute inset-0" style={{ background: "var(--auth-scrim)" }} />
        </div>

        <div className="relative mx-auto flex max-w-[77.5rem] flex-wrap items-center gap-14 px-6 pt-12 sm:px-8">
          <div className="flex min-w-0 flex-[1_1_26.25rem] flex-col gap-6">
            <span className={`${KICKER} self-start rounded-full border border-violet-300/40 px-3 py-1.5 font-medium text-violet-300`}>Conference management platform</span>
            <h1 className="hb-display m-0 text-[2.5rem] font-semibold leading-[1.06] tracking-[-0.01em] text-white sm:text-[3.75rem]">Every conference tells a story. Keep it in one book.</h1>
            <p className="m-0 max-w-[31.25rem] text-lg leading-relaxed text-slate-300">Submissions, peer review, registration and publishing, connected in one platform, with built-in AI that takes care of the busywork. And every conference you run becomes a chapter your community can flip back through.</p>
            <div className="mt-1 flex flex-wrap gap-3">
              <Link href="/create-conference" className={PRIMARY_BTN}>Create a conference</Link>
              <Link href="/register" className={GHOST_BTN}>Sign up as an author</Link>
            </div>
            <div className="mt-2 flex flex-wrap gap-2" aria-label="Book chapters">
              {tabs.map((t) => (
                <button
                  key={t.n} type="button" onClick={() => go(t.n)} aria-pressed={page === t.n}
                  className={`hb-tab min-h-11 rounded-full border px-4 text-sm transition-colors ${page === t.n ? "border-primary bg-primary text-white" : "border-white/25 text-slate-300 hover:border-white/50 hover:text-white"}`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="hb-stage hb-stage-zoom flex min-w-0 flex-[1_1_40rem] flex-col items-center gap-7">
            <div className="relative flex h-[27.5rem] w-[40rem] items-center justify-center">
              <div aria-hidden="true" className="absolute inset-x-[3.75rem] bottom-1.5 h-10 rounded-[50%] bg-black/55 blur-[18px]" />
              <div className="hb-book" style={{ transform: `rotateX(16deg) rotateZ(-3deg) translateX(${page === 0 ? "-150px" : "0px"})` }}>
                {/* The last right-hand page, under every leaf: the visitor's own conference. */}
                <div
                  inert={page !== leaves}
                  className="hb-dark absolute left-[18.75rem] top-0 flex h-[25rem] w-[18.75rem] flex-col justify-center gap-3.5 rounded-r-md p-7"
                  style={{ boxShadow: "3px 3px 0 #e2e8f0, 6px 6px 0 #cbd5e1, 9px 9px 0 #0b1020" }}
                >
                  <span className={`${KICKER} text-[0.75rem] text-violet-300`}>Next chapter</span>
                  <p className="hb-display m-0 text-[1.75rem] font-semibold leading-[1.15]">Your conference could be the next chapter.</p>
                  <p className="m-0 text-sm leading-relaxed text-slate-300">Set up submissions, reviewers and registration in an afternoon. Your conference&apos;s story builds itself as you go.</p>
                  <Link href="/create-conference" className="mt-1.5 self-start rounded-[10px] bg-primary px-[1.125rem] py-3 text-sm font-semibold text-white hover:bg-primary-hover">Create a conference</Link>
                </div>

                {/* One leaf per conference, last one at the bottom of the pile. */}
                {chapters.map((c, k) => {
                  const i = k + 1;
                  return (
                    <div key={c.slug} className="hb-leaf" style={leafStyle(i)}>
                      <div className="hb-face hb-front" inert={frontHidden(i)}>
                        <span className="self-start rounded-full bg-primary px-2.5 py-1 text-[0.75rem] font-semibold uppercase tracking-[0.08em] text-white">Call for papers open</span>
                        <h3 className="hb-display m-0 mt-1 truncate text-[2rem] font-semibold text-navy" title={c.acronym}>{c.acronym}</h3>
                        <p className="hb-clamp-2 m-0 text-sm text-ink-soft">{c.title}</p>
                        <div className="mt-1.5 grid grid-cols-[88px_1fr] gap-x-2.5 gap-y-2 text-[0.8125rem] leading-snug">
                          {c.dates && <Detail label="Dates">{c.dates}</Detail>}
                          {c.where && <Detail label="Where">{c.country ? <PlaceName parts={[c.city]} country={c.country} /> : c.where}</Detail>}
                          {c.areas[0] && <Detail label="Area">{c.areas[0]}</Detail>}
                          {c.deadline && <Detail label="Submissions">Close {c.deadline}</Detail>}
                        </div>
                        <div className="mt-auto flex gap-2 pb-12">
                          <Link href={c.href} className="rounded-[9px] bg-navy px-3.5 py-3 text-[0.8125rem] font-semibold text-white hover:bg-primary">{c.hasPage ? "Read the call" : "Submit a paper"}</Link>
                          {c.hasPage && <Link href={`/submit/${encodeURIComponent(c.slug)}`} className="rounded-[9px] border border-line-strong px-3.5 py-3 text-[0.8125rem] font-semibold text-navy hover:border-primary hover:text-primary">Submit a paper</Link>}
                        </div>
                        <ArrowButton dir="next" onClick={next} label="Turn to the next page" hidden={frontHidden(i)} />
                      </div>
                      <div className="hb-face hb-back" inert={backHidden(i)}>
                        <span className={`${KICKER} text-[0.75rem] text-primary-hover`}>Chapter {ROMAN[k]} · About</span>
                        <p className="hb-display m-0 truncate text-2xl font-semibold text-navy">{c.acronym}</p>
                        <p className="hb-clamp m-0 text-sm leading-relaxed text-ink-soft">{c.about || `${c.title}. The full details are in the call for papers.`}</p>
                        {c.areas.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {c.areas.map((a) => <span key={a} className="rounded-full bg-primary-soft px-2.5 py-1 text-[0.75rem] font-medium text-primary-hover">{a}</span>)}
                          </div>
                        )}
                        <Link href={c.href} className="mb-12 mt-auto self-start text-sm font-semibold text-primary-hover hover:underline">{c.hasPage ? "Read the full call →" : "Go to the submission page →"}</Link>
                        <ArrowButton dir="prev" onClick={prev} label="Turn to the previous page" hidden={backHidden(i)} />
                      </div>
                    </div>
                  );
                })}

                {/* The cover; its back is the contents. */}
                <div className="hb-leaf" style={leafStyle(0)}>
                  <div className="hb-face hb-front hb-dark p-[1.125rem]" inert={frontHidden(0)}>
                    <div className="flex flex-1 flex-col items-center justify-center gap-3.5 rounded border-[1.5px] border-violet-300/70 p-5 text-center">
                      <BookOpen size="2.75rem" strokeWidth={1.4} className="text-violet-300" aria-hidden="true" />
                      <p className="m-0 text-[0.6875rem] uppercase tracking-[0.2em] text-violet-300">Smartconferu</p>
                      <p className="hb-display m-0 text-[1.875rem] font-semibold leading-[1.1]">The Book of Conferences</p>
                      <p className="m-0 text-[0.8125rem] text-slate-300">Every conference. Every paper.</p>
                    </div>
                    <ArrowButton dir="next" onClick={next} label="Open the book" tone="accent" hidden={frontHidden(0)} />
                  </div>
                  <div className="hb-face hb-back" inert={backHidden(0)}>
                    <p className={`${KICKER} hb-display m-0 text-primary-hover`}>Contents</p>
                    <p className="hb-display m-0 mb-1.5 text-2xl font-semibold leading-tight text-navy">Open calls for papers</p>
                    {calls === null && <p className="m-0 text-sm text-ink-muted">Loading conferences…</p>}
                    {[...chapters.map((c, k) => ({ num: ROMAN[k], label: c.acronym, tag: c.deadline ? `Closes ${c.deadline}` : "Open", n: k + 1 })), { num: ROMAN[chapters.length], label: "Your conference", tag: "Next", n: leaves }].map((row) => (
                      <button
                        key={row.n} type="button" onClick={() => go(row.n)}
                        className="flex min-h-11 w-full items-baseline justify-between gap-2 border-b border-dashed border-line-strong py-2 text-left text-sm text-ink hover:text-primary"
                      >
                        <span className="min-w-0 truncate"><span className="hb-display mr-2 text-primary-hover">{row.num}</span>{row.label}</span>
                        <span className="shrink-0 text-[0.75rem] text-ink-muted">{row.tag}</span>
                      </button>
                    ))}
                    <ArrowButton dir="prev" onClick={prev} label="Close the book" hidden={backHidden(0)} />
                  </div>
                </div>
              </div>
            </div>
            <p className="m-0 text-sm text-slate-400">Use the arrows on a page, or pick a chapter, to turn the pages.</p>
          </div>
        </div>
      </section>

      {/* The bookshelf: every conference with an open Call for Papers. */}
      <section id="open-calls" className="scroll-mt-[calc(var(--hb-nav-h,4.5rem)+12px)] px-6 py-24 sm:px-8">
        <div className="mx-auto flex max-w-[77.5rem] flex-wrap items-end gap-14">
          <div data-reveal="" className="flex min-w-0 flex-[1_1_22.5rem] flex-col gap-4 pb-6">
            <span className={`${KICKER} text-primary-hover`}>Open calls for papers</span>
            <h2 className="hb-display m-0 text-[2.25rem] font-semibold leading-[1.1] text-navy sm:text-[2.75rem]">Every conference, on one shelf.</h2>
            <p className="m-0 text-[1.0625rem] leading-relaxed text-ink-soft">
              {calls !== null && calls.length === 0
                ? "No calls for papers are open right now. Yours could be the first book on the shelf."
                : "Conferences on Smartconferu that are taking papers right now. Hover a spine to pull it off the shelf, then open it to read the call for papers."}
            </p>
            <div className="flex flex-wrap gap-x-7 gap-y-2">
              <Link href="/smart-cfp" className="self-start border-b-2 border-primary py-1.5 font-semibold text-navy hover:text-primary">See every open call →</Link>
              <Link href="/create-conference" className="self-start border-b-2 border-border-strong py-1.5 font-semibold text-ink-soft hover:border-primary hover:text-primary">Add your conference →</Link>
            </div>
          </div>
          <div data-reveal="" className="min-w-0 flex-[1_1_38.75rem]" style={{ perspective: 1400, "--hb-delay": "120ms" } as CSSProperties}>
            <div className="flex items-end gap-2.5 overflow-x-auto border-b-[14px] border-navy px-6 pt-8 shadow-[0_18px_30px_-12px_rgba(15,23,42,0.35)]">
              {(calls ?? []).slice(0, SHELF_SPINES).map((c, i) => {
                const size = SPINE_SIZES[i % SPINE_SIZES.length];
                return (
                  <Link
                    key={c.slug} href={c.href} aria-label={`${c.acronym}: ${c.hasPage ? "read the call for papers" : "submit a paper"}`}
                    className="hb-spine flex shrink-0 flex-col items-center justify-between rounded-t py-4 text-white"
                    style={{ width: size.w, height: size.h, background: SPINE_COLORS[i % SPINE_COLORS.length], boxShadow: "inset -8px 0 0 rgba(0,0,0,.18)" }}
                  >
                    <span className="text-[0.625rem] font-semibold uppercase tracking-[0.1em]">{i === 0 ? "Closing first" : "Open"}</span>
                    <span className="hb-display hb-vertical text-[1.25rem] font-semibold">{c.acronym}</span>
                    <span className="text-[0.6875rem] text-violet-200">{c.year}</span>
                  </Link>
                );
              })}
              {calls === null && SPINE_SIZES.slice(0, 4).map((s, i) => <div key={i} aria-hidden="true" className="shrink-0 animate-pulse rounded-t bg-slate-200" style={{ width: s.w, height: s.h }} />)}
              <Link
                href="/create-conference"
                className="hb-spine flex h-[15rem] w-[5.25rem] shrink-0 flex-col items-center justify-center gap-3 rounded-t border-2 border-b-0 border-dashed border-violet-400 text-primary-hover hover:bg-primary-soft"
              >
                <Plus size="1.375rem" aria-hidden="true" />
                <span className="hb-vertical text-sm font-semibold">Add your conference</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section id="how-it-works" className="scroll-mt-[calc(var(--hb-nav-h,4.5rem)+12px)] px-6 pb-24 pt-6 sm:px-8">
        <div className="mx-auto flex max-w-[77.5rem] flex-col gap-10">
          <div data-reveal="" className="flex max-w-[40rem] flex-col gap-3">
            <span className={`${KICKER} text-primary-hover`}>How it works</span>
            <h2 className="hb-display m-0 text-[2.25rem] font-semibold leading-[1.1] text-navy sm:text-[2.75rem]">From call for papers to proceedings.</h2>
          </div>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(15.625rem,1fr))] gap-5">
            {[
              { n: "01", icon: FileUp, title: "Submit", text: "Custom submission forms with versioned files, so every revision is kept.", ai: "Smart Fill completes the form from the PDF" },
              { n: "02", icon: SearchCheck, title: "Review", text: "Blind review, automatic conflict-of-interest checks, bidding and load balancing.", ai: "Ask the paper questions, polish the review" },
              { n: "03", icon: CreditCard, title: "Register", text: "Online payments in USD or INR, plus presentation slot booking.", ai: "" },
              { n: "04", icon: BookOpen, title: "Publish", text: "Camera-ready collection, proceedings export and certificates.", ai: "" },
            ].map(({ n, icon: Icon, title, text, ai }, i) => (
              <div key={n} data-reveal="" style={{ "--hb-delay": `${i * 90}ms` } as CSSProperties} className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-7 transition-shadow hover:shadow-[0_10px_26px_rgba(15,23,42,0.08)]">
                <span className="hb-display text-[0.9375rem] text-primary-hover">{n}</span>
                <Icon size="1.75rem" strokeWidth={1.7} className="text-navy" aria-hidden="true" />
                <h3 className="m-0 text-xl font-semibold text-navy">{title}</h3>
                <p className="m-0 text-[0.9375rem] leading-relaxed text-ink-soft">{text}</p>
                {ai && (
                  <a href="#ai" className="mt-auto inline-flex items-center gap-1.5 self-start rounded-full bg-primary-soft px-2.5 py-1 text-[0.75rem] font-semibold text-primary-hover hover:bg-primary-soft-hover">
                    <Sparkles size="0.75rem" aria-hidden="true" /> {ai}
                  </a>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      <AiShowcase />

      <section id="roles" className="scroll-mt-[calc(var(--hb-nav-h,4.5rem)+12px)] px-6 py-24 sm:px-8">
        <div className="mx-auto grid max-w-[77.5rem] grid-cols-[repeat(auto-fit,minmax(18.75rem,1fr))] gap-5">
          <div data-reveal="" className="hb-dark flex flex-col gap-2.5 rounded-2xl p-8">
            <span className={`${KICKER} text-violet-300`}>For authors</span>
            <h3 className="hb-display m-0 text-[1.625rem] font-semibold">Track every submission</h3>
            <p className="m-0 text-[0.9375rem] leading-relaxed text-slate-300">Upload your PDF and Smart Fill completes the form. Then follow status, reviews and decisions in one place.</p>
          </div>
          <div data-reveal="" style={{ "--hb-delay": "90ms" } as CSSProperties} className="flex flex-col gap-2.5 rounded-2xl border border-line bg-white p-8">
            <span className={`${KICKER} text-primary-hover`}>For reviewers</span>
            <h3 className="hb-display m-0 text-[1.625rem] font-semibold text-navy">A clear review queue</h3>
            <p className="m-0 text-[0.9375rem] leading-relaxed text-ink-soft">Bid on papers, ask questions about each one, and polish your wording with Smart Assist. Never review a conflict.</p>
          </div>
          <div data-reveal="" style={{ "--hb-delay": "180ms" } as CSSProperties} className="flex flex-col gap-2.5 rounded-2xl border border-line bg-white p-8">
            <span className={`${KICKER} text-primary-hover`}>For chairs</span>
            <h3 className="hb-display m-0 text-[1.625rem] font-semibold text-navy">Run it from one console</h3>
            <p className="m-0 text-[0.9375rem] leading-relaxed text-ink-soft">Set up from your website, let AI draft emails and check new papers, then decide with analytics dashboards.</p>
          </div>
        </div>
      </section>

      {/* Why Smartconferu: the old home page's six reasons, in this page's style. */}
      <section id="why-smartconferu" className="scroll-mt-[calc(var(--hb-nav-h,4.5rem)+12px)] px-6 pb-24 sm:px-8">
        <div className="mx-auto flex max-w-[77.5rem] flex-col gap-10">
          <div data-reveal="" className="flex max-w-[42.5rem] flex-col gap-3">
            <span className={`${KICKER} text-primary-hover`}>Why Smartconferu</span>
            <h2 className="hb-display m-0 text-[2.25rem] font-semibold leading-[1.1] text-navy sm:text-[2.75rem]">The platform serious conferences choose.</h2>
            <p className="m-0 text-[1.0625rem] leading-relaxed text-ink-soft">Built by academics, for academics. Every feature is designed around how real conferences actually work.</p>
          </div>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(18.75rem,1fr))] gap-5">
            {[
              { icon: Rocket, title: "Launch in minutes", text: "Create your conference, set up your call for papers, and go live — all in under 10 minutes. AI can fill the setup from your website." },
              { icon: ShieldCheck, title: "Enterprise-grade security", text: "SOC 2 compliant infrastructure with end-to-end encryption and role-based access control." },
              { icon: Users, title: "Built for collaboration", text: "Authors, reviewers, chairs, and attendees — everyone works in one unified platform." },
              { icon: BarChart3, title: "Powerful analytics", text: "Real-time dashboards for submission trends, reviewer performance, and registration metrics." },
              { icon: Globe, title: "Global scale", text: "Trusted by researchers across 60+ countries. Multi-language, multi-timezone, multi-currency." },
              { icon: Workflow, title: "End-to-end workflow", text: "From the first submission to published proceedings — no third-party tools required." },
            ].map(({ icon: Icon, title, text }, i) => (
              <div key={title} data-reveal="" style={{ "--hb-delay": `${(i % 3) * 90}ms` } as CSSProperties} className="flex gap-4 rounded-2xl border border-line bg-white p-7 transition-shadow hover:shadow-[0_10px_26px_rgba(15,23,42,0.08)]">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary-hover"><Icon size="1.375rem" strokeWidth={1.8} aria-hidden="true" /></span>
                <div className="flex min-w-0 flex-col gap-1.5">
                  <h3 className="m-0 text-lg font-semibold text-navy">{title}</h3>
                  <p className="m-0 text-[0.9375rem] leading-relaxed text-ink-soft">{text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="px-6 pb-16 sm:px-8">
        <div data-reveal="" className="hb-dark mx-auto flex max-w-[77.5rem] flex-wrap items-center justify-between gap-8 rounded-3xl px-8 py-14 sm:px-12">
          <div className="flex min-w-0 flex-[1_1_30rem] flex-col gap-3">
            <h2 className="hb-display m-0 text-[2rem] font-semibold leading-[1.1] text-white sm:text-[2.625rem]">Write your conference&apos;s next chapter.</h2>
            <p className="m-0 text-[1.0625rem] text-slate-300">Submissions, review, registration and publishing — in one place.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/create-conference" className={PRIMARY_BTN}>Create a conference</Link>
            <Link href={signedIn ? "/dashboard" : "/login"} className={GHOST_BTN}>{signedIn ? "Go to dashboard" : "Log in"}</Link>
          </div>
        </div>
      </section>

      <footer className="mx-auto flex max-w-[77.5rem] flex-wrap justify-between gap-4 px-6 pb-10 text-sm text-ink-muted sm:px-8">
        <span>© Smartconferu</span>
        <div className="flex gap-6">
          <a href="/privacy" className="tap hover:text-primary">Privacy</a>
          <a href="/terms" className="tap hover:text-primary">Terms</a>
        </div>
      </footer>
    </div>
  );
}
