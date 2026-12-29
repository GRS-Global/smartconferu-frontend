"use client";

import { ArrowRight, Bookmark, Laptop, Undo2, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { PlaceName } from "@/features/smart-cfp/components/place-name";
import { callPhoto, daysLeft, shortDate, type SmartCall } from "../../sample-data";
import { useReducedMotion } from "../motion";
import { dateSpan } from "../tickets";
import type { Listing } from "../use-listing";
import { FilterBar, NoCalls, SaveButton, SearchField } from "./filter-bar";
import { figtree } from "./fonts";

/* Design 4 — One by one. One conference at a time on a big card, and one question: skip it or save it (buttons, arrow keys, or a swipe).
   The row underneath shows every call, so nothing is hidden behind the cards; at the end the saved ones are the shortlist. */

const VARS = { "--fb-ink": "#3d0a20", "--fb-line": "#c98ba1", "--fb-on": "#3d0a20", "--fb-on-ink": "#ffffff", "--fb-radius": "999px" } as CSSProperties;
const END = "end";
const FAR = 110; // px a card is dragged before it counts

const leftText = (n: number) => (n === 0 ? "last day" : `${n} ${n === 1 ? "day" : "days"} left`);

function Photo({ call, className, big }: { call: SmartCall; className: string; big?: boolean }) {
  const p = callPhoto(call);
  return p
    ? <span role="img" aria-label={p.landmark} title={p.credit ? `${p.landmark}, photo: ${p.credit}, ${p.license}` : p.landmark} className={`block bg-cover bg-center ${className}`} style={{ backgroundImage: `url("${p.src}")` }} />
    : <span className={`flex flex-col items-center justify-center gap-3 bg-[#3d0a20] text-[#ffc2d4] ${className}`}><Laptop className="h-2/5 w-2/5 max-w-[9.375rem]" strokeWidth={1.5} aria-hidden="true" />{big && <span className="text-xl font-bold sm:text-2xl">Join from home</span>}</span>;
}

function CardFace({ call }: { call: SmartCall }) {
  return (
    <div className="grid h-full overflow-hidden rounded-[28px] bg-white shadow-[0_40px_80px_-40px_rgba(61,10,32,.6)] lg:grid-cols-[1.15fr_1fr]">
      <Photo call={call} big className="h-[10rem] sm:h-[17.5rem] lg:h-full" />
      <div className="flex flex-col justify-center gap-4 p-6 sm:p-9">
        <h2 className="m-0 text-[1.75rem] font-extrabold leading-[1.1] tracking-[-0.02em] sm:text-[2.125rem]">{call.title}</h2>
        <dl className="m-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-5 gap-y-2 text-[1.0625rem] leading-snug sm:text-lg">
          <dt className="text-[#7a4a5b]">Where</dt><dd className="m-0 font-semibold"><PlaceName parts={[call.city]} country={call.country} empty="Online" /></dd>
          <dt className="text-[#7a4a5b]">When</dt><dd className="m-0 font-semibold">{dateSpan(call)}</dd>
          <dt className="text-[#7a4a5b]">About</dt><dd className="m-0 font-semibold">{call.topics.join(", ")}</dd>
          <dt className="text-[#7a4a5b]">Send by</dt><dd className="m-0 font-semibold">{shortDate(call.deadline)}, <span className="text-[#b80f45]">{leftText(daysLeft(call.deadline))}</span></dd>
        </dl>
        <Link href={`/smart-cfp/${call.slug}`} draggable={false} className="inline-flex min-h-11 w-fit items-center gap-2 text-[1.0625rem] font-bold underline underline-offset-4">Read the full call <ArrowRight size="1.125rem" aria-hidden="true" /></Link>
      </div>
    </div>
  );
}

export function OneByOneDesign({ listing: l }: { listing: Listing }) {
  const [at, setAt] = useState("");
  const [drag, setDrag] = useState<number | null>(null);
  const [leaving, setLeaving] = useState<-1 | 0 | 1>(0);
  const from = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const reduce = useReducedMotion();
  useEffect(() => () => clearTimeout(timer.current), []);

  const list = l.shown;
  const done = at === END;
  // A call that a filter took away falls back to the first one.
  const i = done ? list.length : Math.max(0, list.findIndex((c) => c.slug === at));
  const call = list[i];
  const next = list[i + 1];
  const picked = list.filter((c) => l.saved.includes(c.slug));

  const decide = (save: boolean) => {
    if (!call || leaving) return;
    l.setSaved(save ? [...new Set([...l.saved, call.slug])] : l.saved.filter((s) => s !== call.slug));
    const go = () => { setAt(next?.slug ?? END); setLeaving(0); setDrag(null); };
    if (reduce) { go(); return; }
    setLeaving(save ? 1 : -1);
    timer.current = setTimeout(go, 260);
  };
  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (leaving || e.button !== 0 || (e.target as Element).closest("a,button")) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    from.current = e.clientX;
    setDrag(0);
  };
  const up = () => {
    if (drag === null) return;
    if (Math.abs(drag) > FAR) decide(drag > 0); else setDrag(null);
  };
  const x = leaving ? leaving * 1100 : drag ?? 0;
  const lean = leaving || (drag !== null && Math.abs(drag) > 30 ? Math.sign(drag) : 0);

  return (
    <main className={`${figtree.className} min-h-screen overflow-x-clip bg-[#ffd3df] pb-20 text-[#3d0a20]`} style={VARS}>
      <div className="mx-auto max-w-[73.75rem] px-4 sm:px-8">
        <div className="pb-6 pt-7 sm:pt-9">
          <h1 className="m-0 text-[2rem] font-extrabold leading-[1.02] tracking-[-0.03em] sm:text-[2.875rem]">Would you present here?</h1>
          <div className="mt-4 flex flex-col gap-3 lg:flex-row lg:items-start">
            <SearchField listing={l} className="lg:h-11 lg:flex-1" />
            <FilterBar listing={l} className="lg:max-w-[38.75rem]" />
          </div>
        </div>

        {list.length === 0 ? <NoCalls listing={l} /> : (
          <section aria-label="Open calls, one at a time" onKeyDown={(e) => { if (e.key === "ArrowRight") decide(true); if (e.key === "ArrowLeft") decide(false); }}>
            {call ? (
              <>
                <div className="relative lg:h-[26.25rem]">
                  {next && <div key={next.slug} aria-hidden="true" inert className={`absolute inset-0 origin-bottom transition-transform duration-300 ${leaving ? "" : "translate-y-4 scale-[.955]"}`}><CardFace call={next} /></div>}
                  <div
                    key={call.slug} onPointerDown={down} onPointerMove={(e) => { if (drag !== null && !leaving) setDrag(e.clientX - from.current); }} onPointerUp={up} onPointerCancel={() => { if (!leaving) setDrag(null); }}
                    className={`relative h-full cursor-grab touch-pan-y select-none active:cursor-grabbing ${drag !== null && !leaving ? "" : "transition-transform duration-300 ease-out"}`}
                    style={{ transform: `translateX(${x}px) rotate(${Math.max(-14, Math.min(14, x / 45))}deg)` }}
                  >
                    <CardFace call={call} />
                    {lean !== 0 && <span aria-hidden="true" className={`absolute top-6 rounded-[12px] px-5 py-2 text-[1.75rem] font-extrabold text-white ${lean > 0 ? "left-6 bg-[#c2134d]" : "right-6 bg-[#3d0a20]"}`}>{lean > 0 ? "Save" : "Skip"}</span>}
                  </div>
                </div>
                <div className="sticky bottom-[5.5rem] z-10 mt-8 flex items-center justify-center gap-2 rounded-full bg-[#ffd3df] p-2 max-sm:shadow-[0_12px_30px_-10px_rgba(61,10,32,.5)] sm:gap-4 lg:static">
                  <button type="button" disabled={i === 0} onClick={() => setAt(list[i - 1].slug)} aria-label="Go back one" className="flex h-14 w-14 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 border-[#3d0a20] disabled:invisible max-sm:disabled:hidden"><Undo2 size="1.375rem" aria-hidden="true" /></button>
                  <button type="button" onClick={() => decide(false)} className="inline-flex h-14 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full bg-white sm:h-16 text-xl font-bold transition-transform active:scale-95 sm:w-[11.875rem] sm:flex-none"><X size="1.5rem" aria-hidden="true" />Skip</button>
                  <button type="button" onClick={() => decide(true)} className="inline-flex h-14 flex-1 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-full bg-[#c2134d] sm:h-16 text-xl font-bold text-white transition-transform active:scale-95 sm:w-[11.875rem] sm:flex-none"><Bookmark size="1.375rem" aria-hidden="true" />Save it</button>
                  <span className="w-14 shrink-0 text-center text-[1.0625rem] font-semibold tabular-nums" aria-live="polite"><span className="sr-only">{call.title}, </span>{i + 1} of {list.length}</span>
                </div>
              </>
            ) : (
              <div className="rounded-[28px] bg-white p-7 sm:p-12">
                <h2 className="m-0 text-[2rem] font-extrabold leading-tight tracking-[-0.02em] sm:text-[2.75rem]">{picked.length === 0 ? "You've seen them all" : picked.length === 1 ? "You saved 1 conference" : `You saved ${picked.length} conferences`}</h2>
                {picked.length === 0 ? <p className="m-0 mt-3 text-lg">Nothing saved this time. Have another look, or change the filters.</p> : (
                  <ul className="m-0 mt-6 list-none p-0">
                    {picked.map((c) => (
                      <li key={c.slug} className="relative flex items-center gap-4 border-t border-[#f3d3dd] py-4">
                        <Photo call={c} className="h-16 w-16 shrink-0 rounded-[14px] sm:w-24" />
                        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                          <Link href={`/smart-cfp/${c.slug}`} className="text-lg font-bold leading-snug outline-none after:absolute after:inset-0 hover:underline focus-visible:underline sm:text-xl">{c.title}</Link>
                          <span className="text-base text-[#7a4a5b]">Send by {shortDate(c.deadline)}, {leftText(daysLeft(c.deadline))}</span>
                        </span>
                        <SaveButton call={c} listing={l} className="text-[#c2134d] hover:bg-[#ffe9ef]" />
                      </li>
                    ))}
                  </ul>
                )}
                <button type="button" onClick={() => setAt("")} className="mt-6 inline-flex h-14 cursor-pointer items-center gap-2.5 rounded-full bg-[#c2134d] px-7 text-lg font-bold text-white"><Undo2 size="1.25rem" aria-hidden="true" />Look again</button>
              </div>
            )}

            <h2 className="m-0 pb-4 pt-14 text-2xl font-extrabold tracking-[-0.01em]">Or pick from all {list.length}</h2>
            <ul className="m-0 grid list-none grid-cols-2 gap-x-4 gap-y-6 p-0 sm:grid-cols-4">
              {list.map((c) => {
                const on = c.slug === call?.slug;
                const kept = l.saved.includes(c.slug);
                return (
                  <li key={c.slug}>
                    <button type="button" aria-pressed={on} onClick={() => { setAt(c.slug); window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" }); }} className="flex w-full cursor-pointer flex-col gap-2 text-left">
                      <span className={`relative block w-full rounded-[18px] ${on ? "outline-4 outline-offset-2 outline-[#c2134d]" : ""}`}>
                        <Photo call={c} className="aspect-[4/3] w-full rounded-[18px]" />
                        {kept && <span className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-[#c2134d] text-white"><Bookmark size="1rem" fill="currentColor" aria-hidden="true" /><span className="sr-only">Saved</span></span>}
                      </span>
                      <span className="text-base font-bold leading-snug">{c.title}</span>
                      <span className="text-[0.9375rem]"><PlaceName parts={[c.city]} country={c.country} empty="Online" /></span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        <p className="m-0 flex flex-wrap items-center gap-x-5 gap-y-1 pt-12 text-lg">
          Running a conference?
          <Link href="/smart-cfp/post" className="inline-flex min-h-11 items-center gap-2 font-bold underline underline-offset-4">Post your call for papers <ArrowRight size="1.125rem" aria-hidden="true" /></Link>
        </p>
      </div>
    </main>
  );
}
