"use client";

import { useCallback, useState } from "react";
import type { LogPage } from "@/types/chair";

/** A log read newest first, one page at a time: the first page comes with the screen, "Load older" adds the next ones (the server hands out a cursor).
 *  Starts over when `first` is a different page (another conference, a retry). */
export function useOlderRows<T>(first: LogPage<T> | null, fetchPage: (cursor: string) => Promise<LogPage<T>>) {
  const [st, setSt] = useState<{ base: LogPage<T> | null; extra: T[]; next: string | null }>({ base: null, extra: [], next: null });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const cur = st.base === first ? st : { base: first, extra: [] as T[], next: first?.next ?? null };
  const load = useCallback(async () => {
    if (!cur.next || loading) return;
    setLoading(true);
    setError("");
    try {
      const page = await fetchPage(cur.next);
      setSt({ base: first, extra: [...cur.extra, ...page.rows], next: page.next });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't load more.");
    } finally {
      setLoading(false);
    }
  }, [cur.next, cur.extra, loading, fetchPage, first]);
  return { rows: first ? [...first.rows, ...cur.extra] : [], hasMore: cur.next !== null, loading, error, load };
}
