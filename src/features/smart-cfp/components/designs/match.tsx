"use client";

import { ArrowRight, Laptop } from "lucide-react";
import Link from "next/link";
import { useDeferredValue, useMemo, useState, type CSSProperties } from "react";
import { PlaceName } from "@/features/smart-cfp/components/place-name";
import { callPhoto, daysLeft, shortDate, type SmartCall } from "../../sample-data";
import { dateSpan } from "../tickets";
import type { Listing } from "../use-listing";
import { FilterBar, NoCalls, SaveButton, SearchField } from "./filter-bar";
import { newsreader } from "./fonts";
import { matchCall } from "./match-score";
import { Threads } from "./threads";

/* Design 5 — Matchmaker. Opens with a sample abstract already tied to the calls that want it (threads.tsx), so the idea is seen before it is
   read. Below: every call with search and filters, the closest first. */

const VARS = { "--fb-ink": "#241046", "--fb-line": "#bcaed8", "--fb-on": "#4b1fa8", "--fb-on-ink": "#ffffff", "--fb-radius": "999px" } as CSSProperties;
const SAMPLE = "We present a federated learning method for medical imaging that trains across hospitals without moving patient data. On radiology AI benchmarks for lung segmentation it stays within one point of centralised deep learning, and it runs on the wearables and IoT devices already used in telemedicine. We discuss what this means for responsible AI and data governance.";

function CallCard({ call, words, listing }: { call: SmartCall; words: string[]; listing: Listing }) {
  const photo = callPhoto(call);
  const left = daysLeft(call.deadline);
  return (
    <li className="group relative flex flex-col gap-3">
      <span className="relative block aspect-[4/3] overflow-hidden rounded-[18px] bg-[#4b1fa8]">
        {photo
          ? <span role="img" aria-label={photo.landmark} title={photo.credit ? `${photo.landmark}, photo: ${photo.credit}, ${photo.license}` : photo.landmark} className="absolute inset-0 bg-cover bg-center transition-transform duration-700 group-hover:scale-105 motion-reduce:transition-none" style={{ backgroundImage: `url("${photo.src}")` }} />
          : <span className="absolute inset-0 flex items-center justify-center text-white"><Laptop size="5.625rem" strokeWidth={1.2} aria-hidden="true" /></span>}
        <SaveButton call={call} listing={listing} className="!absolute right-3 top-3 bg-white text-[#241046] hover:bg-[#ffe04a]" />
        {words.length > 0 && <span className="absolute bottom-3 left-3 rounded-[6px] bg-[#ffe04a] px-2.5 py-1 font-sans text-[0.9375rem] font-bold text-[#241046]">{words.length} {words.length === 1 ? "topic" : "topics"} in common</span>}
      </span>
      <span className="font-sans text-[0.9375rem] text-[#55447a]"><PlaceName parts={[call.city]} country={call.country} empty="Online" />, {dateSpan(call)}</span>
      <Link href={`/smart-cfp/${call.slug}`} className="-mt-1 text-[1.5625rem] font-medium leading-[1.14] tracking-[-0.01em] outline-none after:absolute after:inset-0 after:rounded-[18px] group-hover:underline group-hover:decoration-1 group-hover:underline-offset-4 focus-visible:after:outline-3 focus-visible:after:outline-offset-4 focus-visible:after:outline-[#4b1fa8]">{call.title}</Link>
      <span className="font-sans text-[0.9375rem] leading-relaxed text-[#55447a]">Papers by {shortDate(call.deadline)}, <b className={left <= 15 ? "text-[#b3123f]" : "text-[#241046]"}>{left === 0 ? "last day" : `${left} ${left === 1 ? "day" : "days"} left`}</b></span>
    </li>
  );
}

export function MatchDesign({ listing: l }: { listing: Listing }) {
  const [text, setText] = useState(SAMPLE);
  const slow = useDeferredValue(text);
  const matches = useMemo(() => new Map(l.open.map((c) => [c.slug, matchCall(c, slow)])), [l.open, slow]);
  const score = (c: SmartCall) => matches.get(c.slug)?.score ?? 0;
  const typed = slow.trim().length > 0;
  // Ties stay in the list's own order: closing first.
  const list = [...l.shown].sort((a, b) => score(b) - score(a));
  const top = (typed ? [...l.open].sort((a, b) => score(b) - score(a)).filter((c) => score(c) > 0) : l.open).slice(0, 4);
  return (
    <main className={`${newsreader.className} min-h-screen bg-white text-[#241046]`} style={VARS}>
      <section className="overflow-hidden bg-[#3a1590] bg-[radial-gradient(60%_90%_at_12%_0%,#7a3df0_0%,transparent_70%),radial-gradient(50%_80%_at_100%_100%,#a3258f_0%,transparent_65%)] px-4 pb-14 pt-8 text-white sm:px-8 sm:pt-9">
        <div className="mx-auto max-w-[92.5rem]">
          <h1 className="m-0 pb-8 text-[clamp(40px,4.3vw,70px)] font-medium leading-[.98] tracking-[-0.03em] sm:pb-9">Your words already know <em className="text-[#ffe04a]">where to go.</em></h1>
          <Threads calls={l.open} top={top} matches={matches} text={text} sample={text === SAMPLE} onText={setText} onSample={() => setText(SAMPLE)} />
        </div>
      </section>

      <section aria-label="Open calls" className="mx-auto max-w-[96.5rem] px-4 pb-16 pt-12 sm:px-8">
        <h2 className="m-0 pb-5 text-[2.125rem] font-medium leading-tight tracking-[-0.02em] sm:text-[2.75rem]" aria-live="polite">{list.length} open {list.length === 1 ? "call" : "calls"}, {typed && list.some((c) => score(c) > 0) ? "closest to your text first" : "closing first"}</h2>
        <div className="flex flex-col gap-3 pb-9 font-sans lg:flex-row lg:items-start">
          <SearchField listing={l} className="lg:h-11 lg:max-w-[35rem] lg:flex-1" />
          <FilterBar listing={l} className="lg:max-w-[38.75rem]" />
        </div>
        <ul className="m-0 grid list-none gap-x-6 gap-y-11 p-0 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{list.map((c) => <CallCard key={c.slug} call={c} words={matches.get(c.slug)?.words ?? []} listing={l} />)}</ul>
        {list.length === 0 && <NoCalls listing={l} />}
        <p className="m-0 flex flex-wrap items-center gap-x-5 gap-y-1 pt-12 font-sans text-[1.0625rem]">
          Looking for papers yourself?
          <Link href="/smart-cfp/post" className="inline-flex min-h-11 items-center gap-2 font-semibold underline underline-offset-4">Post your call for papers <ArrowRight size="1.125rem" aria-hidden="true" /></Link>
        </p>
      </section>
    </main>
  );
}
