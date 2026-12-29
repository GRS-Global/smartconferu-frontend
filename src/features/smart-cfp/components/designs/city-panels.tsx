"use client";

import { ArrowUpRight, Laptop, Pause, Play } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { PlaceName } from "@/features/smart-cfp/components/place-name";
import { callPhoto, daysLeft, type SmartCall } from "../../sample-data";
import { useReducedMotion } from "../motion";
import { dateSpan } from "../tickets";

/* Explorer's opening: the conference cities as tall photo panels. The open one is wide and tells its call; the light behind the whole header is
   its photo, blurred. It moves on by itself until someone points at it, focuses it or pauses it. On phones it is a strip to swipe. */

export function CityPanels({ calls, title, line }: { calls: SmartCall[]; title: string; line: string }) {
  const [at, setAt] = useState(-1);
  const [held, setHeld] = useState(false);
  const [paused, setPaused] = useState(false);
  const reduce = useReducedMotion();
  const still = held || paused || reduce || calls.length < 2;
  useEffect(() => {
    if (still) return undefined;
    const t = setInterval(() => setAt((i) => ((i < 0 ? calls.length - 1 : i) + 1) % calls.length), 4500);
    return () => clearInterval(t);
  }, [still, calls.length]);
  // Opens on the last to close: the one with the most time left.
  const open = at < 0 ? calls.length - 1 : at % calls.length;
  return (
    <section className="relative isolate overflow-hidden bg-[#060b22] text-white">
      <div aria-hidden="true" className="absolute inset-0 -z-10">
        {calls.map((c, i) => {
          const p = callPhoto(c);
          return <div key={c.slug} className={`absolute -inset-24 bg-cover bg-center blur-[70px] saturate-150 transition-opacity duration-1000 ${i === open ? "opacity-80" : "opacity-0"}`} style={p ? { backgroundImage: `url("${p.src}")` } : { background: "linear-gradient(120deg,#1140d6,#5b2be0)" }} />;
        })}
        <div className="absolute inset-0 bg-[#060b22]/45" />
      </div>

      <div className="mx-auto max-w-[110rem] px-4 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-3 pb-7 pt-9 sm:pb-9 sm:pt-12">
          <h1 className="m-0 text-[clamp(42px,5.6vw,96px)] font-extrabold leading-[.96] tracking-[-0.045em]">{title}</h1>
          <div className="flex items-center gap-4 pb-1">
            <p className="m-0 max-w-[18.75rem] text-lg leading-snug">{line}</p>
            {!reduce && <button type="button" aria-label={paused ? "Play the city photos" : "Pause the city photos"} onClick={() => setPaused(!paused)} className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/50 hover:bg-white/15 max-md:hidden">{paused ? <Play size="1.125rem" aria-hidden="true" /> : <Pause size="1.125rem" aria-hidden="true" />}</button>}
          </div>
        </div>

        <ul
          aria-label="Where the next conferences are" onPointerEnter={(e) => { if (e.pointerType === "mouse") setHeld(true); }} onPointerLeave={() => setHeld(false)} onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}
          className="m-0 flex h-[23.75rem] list-none gap-2.5 overflow-hidden p-0 max-md:-mx-4 max-md:snap-x max-md:snap-mandatory max-md:scroll-px-4 max-md:overflow-x-auto max-md:px-4 md:h-[clamp(360px,46vh,520px)]"
        >
          {calls.map((c, i) => {
            const p = callPhoto(c), on = i === open, left = daysLeft(c.deadline);
            return (
              <li
                key={c.slug} onPointerEnter={(e) => { if (e.pointerType === "mouse") setAt(i); }} onFocus={() => setAt(i)} style={{ flexGrow: on ? 7 : 1 }}
                className="group relative min-w-0 basis-0 snap-start overflow-hidden rounded-[22px] transition-[flex-grow] duration-700 ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none max-md:!grow-0 max-md:shrink-0 max-md:basis-[80%] md:rounded-b-none md:rounded-t-[26px]"
              >
                {p
                  ? <span role="img" aria-label={p.landmark} title={p.credit ? `${p.landmark}, photo: ${p.credit}, ${p.license}` : p.landmark} className={`absolute inset-0 bg-cover bg-center transition-[filter] duration-700 ${on ? "" : "md:brightness-[.62]"}`} style={{ backgroundImage: `url("${p.src}")` }} />
                  : <span className="absolute inset-0 flex items-start justify-end bg-[linear-gradient(150deg,#2f63ff,#5b2be0)] p-7"><Laptop aria-hidden="true" strokeWidth={1.2} className={`h-28 w-28 transition-opacity ${on ? "" : "md:opacity-0"}`} /></span>}
                <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-[#060b22] via-[#060b22]/45 via-40% to-transparent" />
                <span aria-hidden="true" className={`absolute bottom-[4.75rem] left-1/2 hidden -translate-x-1/2 rotate-180 whitespace-nowrap text-[1.375rem] font-bold tracking-[-0.01em] [writing-mode:vertical-rl] transition-opacity duration-300 md:block ${on ? "opacity-0" : ""}`}>{c.city || "Online"}</span>
                <span className={`absolute inset-x-0 bottom-0 flex flex-col gap-1.5 p-6 pb-[4.125rem] transition-opacity duration-500 md:w-[min(620px,58vw)] md:p-9 md:pb-[4.875rem] ${on ? "md:delay-200" : "md:opacity-0"}`}>
                  <span className="text-lg font-semibold"><PlaceName parts={[c.city]} country={c.country} empty="Online, from anywhere" /></span>
                  <Link href={`/smart-cfp/${c.slug}`} className="text-[1.5625rem] font-extrabold leading-[1.08] tracking-[-0.02em] outline-none after:absolute after:inset-0 focus-visible:underline focus-visible:underline-offset-4 md:text-[2.125rem]">{c.title} <ArrowUpRight aria-hidden="true" className="inline h-[.8em] w-[.8em]" /></Link>
                  <span className="text-base md:text-lg">{dateSpan(c)}. <b>{left === 0 ? "Last day to submit" : `${left} ${left === 1 ? "day" : "days"} left to submit`}</b></span>
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
