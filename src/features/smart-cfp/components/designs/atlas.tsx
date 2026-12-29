"use client";

import { ArrowRight, Search, Wifi } from "lucide-react";
import Link from "next/link";
import { useMemo, useState, type CSSProperties } from "react";
import { PlaceName } from "@/features/smart-cfp/components/place-name";
import { callPhoto, daysLeft, shortDate, type SmartCall } from "../../sample-data";
import { dateSpan } from "../tickets";
import type { Listing } from "../use-listing";
import { FilterBar, NoCalls, SaveButton } from "./filter-bar";
import { bricolage } from "./fonts";
import { Globe, type Place } from "./globe";

/* Design 3 — Atlas. The calls on a globe: point at a call and the world turns to its city; press a city and its call comes up in the list.
   Sea-glass background, deep teal ink, red pins. */

const VARS = { "--fb-ink": "#062f35", "--fb-line": "#86a9ad", "--fb-on": "#062f35", "--fb-on-ink": "#ffffff", "--fb-radius": "999px" } as CSSProperties;
/** Where the cities are. (With the backend, the venue's own coordinates from its map pin.) */
const COORDS: Record<string, [number, number]> = {
  bengaluru: [12.97, 77.59], pune: [18.52, 73.86], singapore: [1.35, 103.82], london: [51.51, -0.13], dubai: [25.2, 55.27], berlin: [52.52, 13.4], tokyo: [35.68, 139.69],
};

function CallCard({ call, listing, on, onFocus }: { call: SmartCall; listing: Listing; on: boolean; onFocus: (city: string | null) => void }) {
  const photo = callPhoto(call);
  const left = daysLeft(call.deadline);
  return (
    <li
      id={`atlas-${call.slug}`} onPointerEnter={(e) => { if (e.pointerType === "mouse") onFocus(call.city || null); }} onFocus={() => onFocus(call.city || null)}
      className={`relative flex gap-4 rounded-[18px] p-3 transition-[background-color,box-shadow] sm:gap-5 ${on ? "bg-white shadow-[0_24px_50px_-28px_rgba(6,48,54,.7)]" : "hover:bg-white/60"}`}
    >
      {photo
        ? <span role="img" aria-label={photo.landmark} title={photo.credit ? `${photo.landmark}, photo: ${photo.credit}, ${photo.license}` : photo.landmark} className="h-[6.5rem] w-[5.75rem] shrink-0 rounded-[12px] bg-cover bg-center sm:h-[7.75rem] sm:w-[9.375rem]" style={{ backgroundImage: `url("${photo.src}")` }} />
        : <span className="flex h-[6.5rem] w-[5.75rem] shrink-0 items-center justify-center rounded-[12px] bg-[#0f5c63] text-white sm:h-[7.75rem] sm:w-[9.375rem]"><Wifi size="2.125rem" aria-hidden="true" /></span>}
      <span className="flex min-w-0 flex-1 flex-col justify-center gap-1">
        <span className="text-[0.9375rem] font-semibold text-[#0f5c63]"><PlaceName parts={[call.city]} country={call.country} empty="Online, from anywhere" /></span>
        <Link href={`/smart-cfp/${call.slug}`} className="text-[1.1875rem] font-bold leading-[1.2] tracking-[-0.01em] text-[#062f35] outline-none after:absolute after:inset-0 after:rounded-[18px] focus-visible:after:outline-2 focus-visible:after:outline-[#0f5c63] sm:text-[1.3125rem]">{call.title}</Link>
        <span className="text-[0.9375rem] text-[#34565b]">{dateSpan(call)}</span>
        <span className="text-[0.9375rem] text-[#34565b]">Papers by {shortDate(call.deadline)}, <b className={left <= 15 ? "text-[#b3240e]" : "text-[#062f35]"}>{left === 0 ? "closes today" : `${left} ${left === 1 ? "day" : "days"} left`}</b></span>
      </span>
      <SaveButton call={call} listing={listing} className="text-[#0f5c63] hover:bg-[#d9eaeb]" />
    </li>
  );
}

export function AtlasDesign({ listing: l }: { listing: Listing }) {
  const [focus, setFocus] = useState<string | null>(null);
  const places = useMemo<Place[]>(() => {
    const by = new Map<string, number>();
    l.shown.forEach((c) => { if (c.city) by.set(c.city, (by.get(c.city) ?? 0) + 1); });
    return [...by].flatMap(([city, count]) => { const at = COORDS[city.toLowerCase()]; return at ? [{ id: city, label: city, lat: at[0], lng: at[1], count }] : []; });
  }, [l.shown]);
  const countries = new Set(l.open.map((c) => c.country).filter(Boolean)).size;
  const toCard = (city: string) => {
    setFocus(city);
    const c = l.shown.find((x) => x.city === city);
    if (c) document.getElementById(`atlas-${c.slug}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  };
  return (
    <main className={`${bricolage.className} min-h-screen bg-[#e3f0f0] pb-16 text-[#062f35]`} style={VARS}>
      <div className="mx-auto grid max-w-[87.5rem] gap-x-10 px-4 sm:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-6 pt-10 sm:pt-14">
          <h1 className="m-0 text-[2.875rem] font-extrabold leading-[.98] tracking-[-0.035em] sm:text-[4.5rem]">Where will your paper go next?</h1>
          <p className="m-0 max-w-[32.5rem] text-lg leading-relaxed text-[#34565b]">{l.open.length} open calls for papers in {countries} countries. Pick a city on the globe, or point at a call and the world turns to it.</p>
          <label className="flex h-14 items-center gap-3 rounded-full bg-white px-5 focus-within:outline-2 focus-within:outline-[#0f5c63]">
            <Search size="1.25rem" aria-hidden="true" /><span className="sr-only">Search the calls</span>
            <input value={l.query} onChange={(e) => l.setQuery(e.target.value)} placeholder="Topic, conference, city or country" className="h-full w-full border-0 bg-transparent text-[1.0625rem] !outline-none placeholder:text-[#4d6b6f]" />
          </label>
          <FilterBar listing={l} />
        </div>

        <div className="relative lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <div className="mx-auto max-w-[21.25rem] pt-6 sm:max-w-[30rem] lg:sticky lg:top-[calc(var(--site-nav-h,4.5rem)+12px)] lg:max-w-[min(660px,calc(100vh-11.875rem))] lg:pt-6">
            <Globe places={places} focus={focus} onFocus={setFocus} onPick={toCard} />
          </div>
        </div>

        <section aria-label="Open calls" className="min-w-0 pt-8" onPointerLeave={() => setFocus(null)}>
          <div className="flex items-center justify-between gap-4 px-3 pb-2 text-[0.9375rem]">
            <span aria-live="polite"><b>{l.shown.length}</b> {l.shown.length === 1 ? "call" : "calls"}</span>
            <label className="flex items-center gap-2">Sort by
              <select value={l.sort} onChange={(e) => l.setSort(e.target.value as Listing["sort"])} className="h-11 w-44 cursor-pointer rounded-full border border-[#86a9ad] bg-transparent px-3 font-semibold">
                <option value="deadline">Closing first</option><option value="event">Happening first</option><option value="new">Newest listing</option>
              </select>
            </label>
          </div>
          <ul className="m-0 flex list-none flex-col gap-1.5 p-0">{l.shown.map((c) => <CallCard key={c.slug} call={c} listing={l} on={Boolean(c.city) && c.city === focus} onFocus={setFocus} />)}</ul>
          {l.shown.length === 0 && <NoCalls listing={l} className="px-3" />}
          <p className="m-0 mt-8 flex flex-wrap items-center gap-x-5 gap-y-1 px-3 text-[1.0625rem]">
            Hosting a conference?
            <Link href="/smart-cfp/post" className="inline-flex min-h-11 items-center gap-2 font-bold underline underline-offset-4">Put it on the map <ArrowRight size="1.125rem" aria-hidden="true" /></Link>
          </p>
        </section>
      </div>
    </main>
  );
}
