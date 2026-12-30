"use client";

import { Bookmark, Building2, CalendarDays, MapPin, Star } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { PlaceName } from "@/features/smart-cfp/components/place-name";
import { daysLeft, shortDate, type SmartCall } from "../sample-data";
import { useTilt } from "./motion";
import { SplitFlap } from "./split-flap";

/** "18–20 Mar 2027" or "22 Jan 2027". */
export function dateSpan(c: Pick<SmartCall, "start" | "end">): string {
  return c.end && c.end !== c.start ? `${shortDate(c.start)} – ${shortDate(c.end)}` : shortDate(c.start);
}

/** One open call in the listing: a ticket that leans toward the pointer, with a tear-off stub holding the deadline. */
export function TicketCard({ call, saved, onSave, highlighted, onHover }: {
  call: SmartCall;
  saved: boolean;
  onSave: () => void;
  highlighted: boolean;
  onHover: (slug: string | null) => void;
}) {
  const tilt = useTilt<HTMLElement>(5);
  const left = daysLeft(call.deadline);
  const urgent = left <= 15;
  const href = `/smart-cfp/${call.slug}`;
  // The fade-in sits on a wrapper: it animates transform too, and would otherwise cancel the tilt.
  return (
    <div data-rise>
    <article
      id={`t-${call.slug}`}
      onPointerMove={tilt.onPointerMove}
      onPointerEnter={() => onHover(call.slug)} onPointerLeave={(e) => { tilt.onPointerLeave(e); onHover(null); }}
      className={`tk scroll-mt-[calc(var(--site-nav-h,4.5rem)+110px)] ${highlighted ? "tk-on" : ""}`}
    >
      <span className="tk-glare" aria-hidden="true" />
      <div className="flex min-w-0 flex-col gap-3 p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
          <span className="sc-mono rounded-md bg-navy px-2 py-1 tracking-[0.08em] text-violet-200">{call.acronym.toUpperCase()}</span>
          <span className="rounded-md bg-muted px-2 py-1 text-ink">{call.type}</span>
          <span className="rounded-md bg-success-soft px-2 py-1 text-success-ink">{call.mode}</span>
          {call.featured && <span className="inline-flex items-center gap-1 rounded-md bg-warning-soft px-2 py-1 text-warning-ink"><Star size="0.75rem" fill="currentColor" aria-hidden="true" /> Promoted</span>}
        </div>
        <h3 className="m-0">
          <Link href={href} data-cursor="View" className="sc-display text-[1.3125rem] font-semibold leading-snug text-ink transition-colors hover:text-primary">{call.title}</Link>
        </h3>
        <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-ink-soft">
          <span className="inline-flex items-center gap-1.5"><MapPin size="0.9375rem" aria-hidden="true" /><span><PlaceName parts={[call.city]} country={call.country} empty="Online" /></span></span>
          <span className="inline-flex items-center gap-1.5"><CalendarDays size="0.9375rem" aria-hidden="true" />{dateSpan(call)}</span>
          <span className="inline-flex items-center gap-1.5"><Building2 size="0.9375rem" aria-hidden="true" />{call.organizer}</span>
        </div>
        <div className="mt-auto flex flex-wrap gap-1.5 pt-1">
          {call.topics.map((t) => <span key={t} className="rounded-full border border-border px-2.5 py-1 text-[0.8125rem] text-ink">{t}</span>)}
          {call.indexing.map((i) => <span key={i} className="rounded-full bg-primary-soft px-2.5 py-1 text-[0.8125rem] font-semibold text-primary">{i}</span>)}
        </div>
      </div>

      <div className={`tk-stub flex flex-col justify-between gap-4 p-5 ${urgent ? "bg-[#fff5f6]" : "bg-[#faf8ff]"}`}>
        <div>
          <div className={`sc-mono text-[0.6875rem] font-bold tracking-[0.14em] ${urgent ? "text-danger-ink" : "text-primary"}`}>{urgent ? "CLOSING SOON" : "CLOSES IN"}</div>
          <div className="mt-2 flex items-end gap-2">
            <SplitFlap text={String(left).padStart(2, "0")} length={Math.max(2, String(left).length)} size="lg" tone={urgent ? "red" : "violet"} />
            <span className="pb-1 text-sm font-semibold text-ink-soft">{left === 1 ? "day" : "days"}</span>
          </div>
          <div className="mt-2 text-[0.8125rem] text-ink-soft">{call.deadlineFor} · <b className="font-semibold text-ink">{shortDate(call.deadline)}</b></div>
        </div>
        <div className="flex gap-2">
          <Link href={href} data-cursor="Open" className="inline-flex h-11 flex-1 items-center justify-center rounded-[11px] bg-navy text-sm font-semibold text-white transition-colors hover:bg-primary">View call</Link>
          <button
            type="button" aria-pressed={saved} aria-label={saved ? `Remove ${call.acronym} from saved` : `Save ${call.acronym}`} onClick={onSave}
            className={`inline-flex h-11 w-11 items-center justify-center rounded-[11px] border transition-colors ${saved ? "border-primary bg-primary text-white" : "border-border-strong bg-white text-ink hover:border-primary hover:text-primary"}`}
          >
            <Bookmark size="1.125rem" fill={saved ? "currentColor" : "none"} aria-hidden="true" />
          </button>
        </div>
      </div>
    </article>
    </div>
  );
}

/** A small ticket: the printer's output on "Post a CFP" and its live preview. */
export function MiniPass({ acronym, title, place, dates, deadline, mode }: { acronym: string; title: string; place: ReactNode; dates: string; deadline: string; mode: string }) {
  return (
    <div className="overflow-hidden rounded-[18px] bg-white text-ink shadow-[0_24px_40px_-20px_rgba(0,0,0,.6)]">
      <div className="flex items-center justify-between gap-3 px-4 py-3 text-white" style={{ background: "var(--gradient-header)" }}>
        <span className="sc-mono truncate text-[0.9375rem] font-bold tracking-[0.08em]">{(acronym || "YOUR CFP").toUpperCase()}</span>
        <span className="sc-mono shrink-0 rounded bg-white/15 px-1.5 py-0.5 text-[0.625rem] font-bold tracking-[0.1em]">{mode.toUpperCase()}</span>
      </div>
      <div className="flex flex-col gap-2.5 px-4 py-3.5">
        <div className="sc-display line-clamp-2 text-[0.9375rem] font-semibold leading-snug">{title || "Your conference title"}</div>
        <div className="grid grid-cols-2 gap-2 text-[0.75rem]">
          <div><div className="sc-mono text-[0.625rem] font-bold tracking-[0.12em] text-ink-faint">WHERE</div><div className="truncate font-semibold">{place || "—"}</div></div>
          <div><div className="sc-mono text-[0.625rem] font-bold tracking-[0.12em] text-ink-faint">WHEN</div><div className="truncate font-semibold">{dates || "—"}</div></div>
        </div>
      </div>
      <div className="flex items-center justify-between gap-3 border-t-2 border-dashed border-border px-4 py-3">
        <div><div className="sc-mono text-[0.625rem] font-bold tracking-[0.12em] text-ink-faint">NEXT DEADLINE</div><div className="text-[0.8125rem] font-bold text-warning-ink">{deadline || "—"}</div></div>
        <div className="bp-bars w-20 !h-8" aria-hidden="true" />
      </div>
    </div>
  );
}
