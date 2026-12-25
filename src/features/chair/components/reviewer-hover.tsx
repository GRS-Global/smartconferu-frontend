"use client";

import { Mail } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

/* The basic details of a reviewer, opened when the chair rests the mouse on their name in a list (or tabs to it): who they are, how to reach them and
   where they stand on this paper. It floats above the page (fixed, in the body), so the table's own scrolling never cuts it off. */

export interface ReviewerInfo {
  name: string;
  email: string;
  /** Their institution ("" or absent when unknown, e.g. invited by e-mail without an account). */
  affiliation?: string;
  tracks?: string[];
  /** Where they stand on the committee. */
  committee?: string;
  /** Papers they hold in this conference. */
  papers?: number;
  /** Where they stand on this paper ("Accepted · reviewing", "Review submitted" …). */
  state?: string;
  /** Their deadline for this paper, as written. */
  due?: string;
}

const WIDTH = 288;

export function ReviewerHover({ info, children }: { info: ReviewerInfo; children: ReactNode }) {
  const [rect, setRect] = useState<DOMRect | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const show = (el: HTMLElement) => { clearTimeout(timer.current); timer.current = setTimeout(() => setRect(el.getBoundingClientRect()), 220); };
  const hide = () => { clearTimeout(timer.current); timer.current = setTimeout(() => setRect(null), 140); };
  const keep = () => clearTimeout(timer.current);
  const row = (label: string, value: ReactNode) => (
    <div className="flex gap-2 text-[0.75rem] leading-snug"><dt className="w-[4.875rem] shrink-0 font-semibold text-ink-faint">{label}</dt><dd className="min-w-0 flex-1 font-medium text-ink [overflow-wrap:anywhere]">{value}</dd></div>
  );
  const left = rect ? Math.min(Math.max(8, rect.left), window.innerWidth - WIDTH - 8) : 0;
  const below = rect ? rect.bottom + 8 + 230 < window.innerHeight : true;
  return (
    <span className="inline-flex min-w-0" onMouseEnter={(e) => show(e.currentTarget)} onMouseLeave={hide} onFocus={(e) => show(e.currentTarget)} onBlur={hide}>
      {children}
      {rect && typeof document !== "undefined" && createPortal(
        <div
          role="tooltip" onMouseEnter={keep} onMouseLeave={hide}
          style={{ position: "fixed", left, width: WIDTH, zIndex: 60, border: "1px solid var(--border)", boxShadow: "0 12px 32px rgba(15,23,42,0.16)", ...(below ? { top: rect.bottom + 8 } : { bottom: window.innerHeight - rect.top + 8 }) }}
          className="rounded-xl bg-white p-3.5"
        >
          <div className="flex items-center gap-2.5">
            <span aria-hidden="true" className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-bold text-primary">{info.name.split(/\s+/).map((p) => p[0]).join("").slice(0, 2).toUpperCase()}</span>
            <div className="min-w-0">
              <div className="truncate text-[0.8438rem] font-bold text-navy">{info.name}</div>
              <a href={`mailto:${info.email}`} className="flex min-w-0 items-center gap-1 text-[0.75rem] font-semibold text-primary hover:underline"><Mail size="0.6875rem" aria-hidden="true" className="shrink-0" /><span className="truncate">{info.email}</span></a>
            </div>
          </div>
          <dl className="mt-3 space-y-1.5 border-t border-line pt-3">
            {row("Institution", info.affiliation || <span className="text-ink-faint">Not given</span>)}
            {info.committee && row("Committee", info.committee)}
            {info.tracks && row("Tracks", info.tracks.length ? info.tracks.join(", ") : "All tracks")}
            {info.papers !== undefined && row("Papers", `${info.papers} in this conference`)}
            {info.state && row("This paper", info.state)}
            {info.due && row("Due", info.due)}
          </dl>
        </div>,
        document.body,
      )}
    </span>
  );
}
