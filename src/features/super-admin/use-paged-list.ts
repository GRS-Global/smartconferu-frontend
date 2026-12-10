"use client";

import { useCallback, useEffect, useState } from "react";
import type { Sort } from "./components/ui";

/** A Super Admin list read from the server one page at a time (the server searches, filters, sorts and counts). `key` names what is listed (tab, search,
 *  sort): when it changes the list starts again at the first page; `more` reads the next page. `extra` is whatever else the server sends beside the
 *  rows (tab counts), refreshed with every page. `patch` changes the rows already read (after a save) without a new request. */
export interface PagedList<T, X> {
  rows: T[];
  total: number;
  extra: X | null;
  loading: boolean;
  loadingMore: boolean;
  hasMore: boolean;
  error: unknown;
  more: () => void;
  reload: () => void;
  patch: (fn: (rows: T[]) => T[]) => void;
}

interface Loaded<T, X> { forKey: string; rows: T[]; total: number; extra: X | null; error: unknown }

export function usePagedList<T, X = undefined>(key: string, load: (offset: number) => Promise<{ rows: T[]; total: number; extra?: X }>, enabled = true): PagedList<T, X> {
  const [tick, setTick] = useState(0);
  const want = `${tick}|${key}`;
  const [state, setState] = useState<Loaded<T, X>>({ forKey: "", rows: [], total: 0, extra: null, error: null });
  const [moreFor, setMoreFor] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let current = true;
    load(0).then(
      (r) => { if (current) setState({ forKey: want, rows: r.rows, total: r.total, extra: r.extra ?? null, error: null }); },
      (error: unknown) => { if (current) setState((s) => ({ ...s, forKey: want, error })); },
    );
    return () => { current = false; };
    // `load` is a new function every render; the key says when what is listed changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [want, enabled]);

  const loading = enabled && state.forKey !== want;
  const more = useCallback(() => {
    if (loading || moreFor === want || state.rows.length >= state.total) return;
    setMoreFor(want);
    load(state.rows.length)
      .then((r) => setState((cur) => (cur.forKey !== want ? cur : { ...cur, rows: [...cur.rows, ...r.rows.filter((x) => !cur.rows.some((y) => (y as { id?: string }).id === (x as { id?: string }).id))], total: r.total, extra: r.extra ?? cur.extra })))
      .catch((error: unknown) => setState((cur) => ({ ...cur, error })))
      .finally(() => setMoreFor((k) => (k === want ? null : k)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, moreFor, want, state.rows.length, state.total]);

  return {
    rows: state.rows, total: state.total, extra: state.extra, loading, loadingMore: moreFor === want, hasMore: state.rows.length < state.total,
    error: state.error, more, reload: useCallback(() => setTick((t) => t + 1), []),
    patch: useCallback((fn: (rows: T[]) => T[]) => setState((s) => ({ ...s, rows: fn(s.rows) })), []),
  };
}

/** Which column a server-sorted table is sorted by. A click on the same column flips the direction; a new column starts ascending, or descending for the
 *  keys in `firstDesc` (counts). */
export function useServerSort(initial: Sort<string>, firstDesc: readonly string[] = []) {
  const [sort, setSort] = useState<Sort<string>>(initial);
  const toggle = useCallback((k: string) => setSort((s) => (s.key === k ? { key: k, dir: s.dir === "asc" ? "desc" : "asc" } : { key: k, dir: firstDesc.includes(k) ? "desc" : "asc" })), [firstDesc]);
  return { sort, toggle };
}

/** A value that follows `value` after it has stayed the same for `ms` (a search box that asks the server once the typing pauses). */
export function useDebounced<T>(value: T, ms = 300): T {
  const [v, setV] = useState(value);
  useEffect(() => { const id = setTimeout(() => setV(value), ms); return () => clearTimeout(id); }, [value, ms]);
  return v;
}
