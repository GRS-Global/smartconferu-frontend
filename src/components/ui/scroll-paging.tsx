"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Loader2 } from "lucide-react";

/** Paging by scrolling: a list draws its first 50 rows and the next 50 as you scroll near its end. Changing what is listed
 *  (`resetKey`: filters, search, sort, tab) starts again from the first 50. */
export const LIST_PAGE_SIZE = 50;

export function useScrollPaging<T>(rows: T[], resetKey: string, size = LIST_PAGE_SIZE) {
  const [state, setState] = useState({ count: size, key: resetKey });
  const count = state.key === resetKey ? state.count : size;
  const more = useCallback(() => setState({ count: count + size, key: resetKey }), [count, resetKey, size]);
  return { rows: rows.length > count ? rows.slice(0, count) : rows, total: rows.length, shown: Math.min(count, rows.length), hasMore: count < rows.length, more };
}

/** The end of a list: loads the next rows when it scrolls into view (the button is there for keyboards too).
 *  If a load ends and the list did not grow (the request failed, or came back with nothing new), it stops loading by itself and offers
 *  "Try again": the end marker is still in view, so without this it would ask for the same rows again and again. */
export function ListScrollEnd({ paging, noun = "rows", colSpan }: { paging: { shown: number; total: number; hasMore: boolean; more: () => void; /** The next rows are on their way (a spinner shows). */ busy?: boolean }; noun?: string; colSpan?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const { shown, total, hasMore, more, busy = false } = paging;
  /** Where the list stood (rows / total) when a load ended without growing it. */
  const [stalledAt, setStalledAt] = useState<string | null>(null);
  const stalled = stalledAt === `${shown}|${total}`;
  /** The row count when the last load was asked for; cleared once that load has ended. */
  const asked = useRef<number | null>(null);
  const ask = useCallback(() => { asked.current = shown; more(); }, [shown, more]);
  useEffect(() => {
    if (busy || asked.current === null) return;
    if (shown === asked.current) setStalledAt(`${shown}|${total}`);
    asked.current = null;
  }, [busy, shown, total]);
  useEffect(() => {
    const el = ref.current;
    if (!el || !hasMore || busy || stalled) return;
    const io = new IntersectionObserver((entries) => { if (entries[0]?.isIntersecting) ask(); }, { rootMargin: "400px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [hasMore, busy, stalled, ask, shown]);
  if (total === 0) return null;
  const n = (v: number) => v.toLocaleString("en-US");
  const end = (
    <div ref={ref} className="flex items-center justify-center gap-3 px-6 py-4 text-[0.8125rem]" style={{ borderTop: "1px solid var(--border)", color: "var(--text-muted)" }}>
      {hasMore ? (
        <button type="button" onClick={() => { setStalledAt(null); ask(); }} disabled={busy} aria-busy={busy} className="inline-flex cursor-pointer items-center gap-2 font-semibold disabled:cursor-default" style={{ color: "var(--primary)" }}>
          <Loader2 size={busy ? 18 : 14} className={busy ? "animate-spin" : ""} aria-hidden="true" />
          {busy ? "Loading more…" : stalled ? `Couldn't load more ${noun} · try again` : `Showing ${n(shown)} of ${n(total)} ${noun} · load more`}
        </button>
      ) : (
        <span>{total > LIST_PAGE_SIZE ? `All ${n(total)} ${noun} shown` : `${n(total)} ${noun}`}</span>
      )}
    </div>
  );
  return colSpan ? <tr><td colSpan={colSpan} className="p-0">{end}</td></tr> : end;
}

/** Draws a list's rows 50 at a time inside a table body (or any container): `children` gets the rows drawn so far. The "load more"
 *  line follows the rows. It owns the count, so a page can use it after its early returns. */
export function PagedRows<T>({ rows, resetKey, noun, colSpan, children }: { rows: T[]; resetKey: string; noun: string; colSpan?: number; children: (rows: T[]) => ReactNode }) {
  const paging = useScrollPaging(rows, resetKey);
  return (
    <>
      {children(paging.rows)}
      <ListScrollEnd paging={paging} noun={noun} colSpan={colSpan} />
    </>
  );
}
