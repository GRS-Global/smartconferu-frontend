"use client";

import { ArrowRight, Heart, MapPin } from "lucide-react";
import Link from "next/link";
import type { CSSProperties } from "react";
import { PlaceName } from "@/features/smart-cfp/components/place-name";
import { callPhoto, daysLeft, monthDay, shortDate, type SmartCall } from "../sample-data";
import { dateSpan } from "./tickets";

/* A listing card: the venue city's photo on top (a colour wash for online events), the event date as a calendar chip, a "closes in"
   flag when the deadline is near, then the title, place, deadline, topics and indexing. */

const TOPICS_SHOWN = 2;

export function EventCard({ call, saved, onSave }: { call: SmartCall; saved: boolean; onSave: () => void }) {
  const photo = callPhoto(call);
  const left = daysLeft(call.deadline);
  const hot = left <= 15;
  const { mon, day } = monthDay(call.start);
  const more = call.topics.length - TOPICS_SHOWN;
  return (
    <article id={`t-${call.slug}`} className="lp-ev group relative flex flex-col overflow-hidden rounded-[24px] border border-border bg-white">
      <div className="relative h-[11.5rem] overflow-hidden">
        {photo
          ? <div className="lp-photo absolute inset-0" style={{ backgroundImage: `url("${photo.src}")` } as CSSProperties} role="img" aria-label={photo.landmark} title={photo.credit ? `${photo.landmark} · photo: ${photo.credit}, ${photo.license}` : photo.landmark} />
          : <div className="lp-online lp-photo absolute inset-0" aria-hidden="true" />}
        <div className="lp-tile-shade absolute inset-0" aria-hidden="true" />
        <div className="absolute left-4 top-4 flex w-[3.25rem] flex-col overflow-hidden rounded-[14px] bg-white text-center shadow-lg">
          <span className="bg-primary py-0.5 text-[0.625rem] font-bold tracking-[0.12em] text-white">{mon}</span>
          <span className="py-1 text-[1.25rem] font-extrabold leading-none text-ink">{day}</span>
        </div>
        <button type="button" onClick={onSave} aria-pressed={saved} aria-label={saved ? `Remove ${call.acronym} from saved` : `Save ${call.acronym}`} className={`absolute right-4 top-4 z-[1] flex h-10 w-10 items-center justify-center rounded-full backdrop-blur transition-colors ${saved ? "bg-white text-rose-600" : "bg-white/20 text-white hover:bg-white hover:text-rose-600"}`}>
          <Heart size="1.125rem" fill={saved ? "currentColor" : "none"} aria-hidden="true" />
        </button>
        <div className="absolute bottom-3.5 left-4 right-4 flex flex-wrap items-center gap-1.5 text-[0.75rem] font-semibold">
          <span className="rounded-full bg-white/20 px-2.5 py-1 text-white backdrop-blur">{call.mode}</span>
          <span className="rounded-full bg-white/20 px-2.5 py-1 text-white backdrop-blur">{call.type}</span>
          {call.featured && <span className="rounded-full bg-amber-300 px-2.5 py-1 text-amber-950">★ Promoted</span>}
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex items-center justify-between gap-3">
          <span className="sc-mono truncate text-[0.75rem] font-bold tracking-[0.08em] text-primary">{call.acronym}</span>
          <span className={`shrink-0 rounded-full px-2.5 py-1 text-[0.75rem] font-bold ${hot ? "lp-hot bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-700"}`}>
            {left === 0 ? "Closes today" : `${left} ${left === 1 ? "day" : "days"} left`}
          </span>
        </div>
        <h3 className="m-0 line-clamp-2 text-[1.125rem] font-bold leading-snug tracking-[-0.01em]">
          <Link href={`/smart-cfp/${call.slug}`} data-cursor="Open" className="after:absolute after:inset-0 after:content-['']">{call.title}</Link>
        </h3>
        <div className="flex flex-col gap-1 text-[0.875rem] text-ink-soft">
          <span className="inline-flex items-center gap-1.5"><MapPin size="0.9375rem" className="shrink-0 text-ink-faint" aria-hidden="true" /><span><PlaceName parts={[call.city]} country={call.country} empty="Online" /> · {dateSpan(call)}</span></span>
          <span>Paper deadline <b className="font-semibold text-ink">{shortDate(call.deadline)}</b></span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {call.topics.slice(0, TOPICS_SHOWN).map((t) => <span key={t} className="rounded-full bg-muted px-2.5 py-1 text-[0.75rem] font-medium text-ink-soft">{t}</span>)}
          {more > 0 && <span className="rounded-full px-1.5 py-1 text-[0.75rem] font-medium text-ink-faint">+{more} more</span>}
        </div>
        <div className="mt-auto flex items-center justify-between gap-3 border-t border-border pt-3.5">
          <span className="truncate text-[0.75rem] text-ink-faint">{call.indexing.length ? `Indexed in ${call.indexing.slice(0, 2).join(" · ")}` : call.organizer}</span>
          <span className="lp-go flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary" aria-hidden="true"><ArrowRight size="1.0625rem" /></span>
        </div>
      </div>
    </article>
  );
}
