"use client";

import { useCallback, useEffect, useState } from "react";
import { getChairService } from "@/services/chair";
import { AuthRequiredError } from "@/services/errors";
import type { ReviewRow, ReviewRowsQuery } from "@/types/chair";

/** Peer Review › Manage › Reviews read from the server one page (50 rows) at a time: a new search, status, reviewer or sort starts again at
 *  the first page; `more` reads the next one. Pass a `query` that only changes when it should (a debounced state value). */
export interface PagedReviewRows {
  rows: ReviewRow[];
  total: number;
  all: number;
  /** Every reviewer's name (the Reviewer filter), from the first page. */
  reviewers: string[];
  loading: boolean;
  loadingMore: boolean;
  hasMore: boolean;
  /** With a date range: the reviews sent in it, the reviewers who sent them and the papers they were on. */
  sent: { reviews: number; reviewers: number; papers: number } | null;
  error: string | null;
  more: () => void;
  reload: () => void;
}

interface Loaded { forKey: string; rows: ReviewRow[]; total: number; all: number; reviewers: string[]; sent: { reviews: number; reviewers: number; papers: number } | null; error: string | null }
const EMPTY: Loaded = { forKey: "", rows: [], total: 0, all: 0, reviewers: [], sent: null, error: null };

export function useReviewRows(slug: string, query: ReviewRowsQuery, enabled: boolean): PagedReviewRows {
  const [tick, setTick] = useState(0);
  const want = `${slug}|${tick}|${JSON.stringify(query)}`;
  const [state, setState] = useState<Loaded>(EMPTY);
  const [moreFor, setMoreFor] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let current = true;
    getChairService()
      .then((svc) => svc.loadReviewRows!(slug, query, { offset: 0, facets: true }))
      .then((r) => { if (current) setState({ forKey: want, rows: r.rows, total: r.total, all: r.all, reviewers: r.reviewers ?? [], sent: r.sent ?? null, error: null }); })
      .catch((e: unknown) => { if (current) setState((s) => ({ ...s, forKey: want, error: e instanceof AuthRequiredError ? "Your session ended. Please sign in again." : e instanceof Error ? e.message : "Something went wrong." })); });
    return () => { current = false; };
  }, [slug, query, enabled, want]);

  const loading = enabled && state.forKey !== want;
  const loadingMore = moreFor === want;
  const more = useCallback(() => {
    if (loading || moreFor === want || state.rows.length >= state.total) return;
    setMoreFor(want);
    getChairService()
      .then((svc) => svc.loadReviewRows!(slug, query, { offset: state.rows.length }))
      .then((r) => setState((cur) => cur.forKey !== want ? cur : { ...cur, rows: [...cur.rows, ...r.rows.filter((x) => !cur.rows.some((y) => y.key === x.key))], total: r.total, all: r.all }))
      .catch((e: unknown) => setState((cur) => ({ ...cur, error: e instanceof Error ? e.message : "Something went wrong." })))
      .finally(() => setMoreFor((k) => (k === want ? null : k)));
  }, [loading, moreFor, want, state.rows.length, state.total, slug, query]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { rows: state.rows, total: state.total, all: state.all, reviewers: state.reviewers, loading, loadingMore, hasMore: state.rows.length < state.total, sent: state.sent, error: state.error, more, reload };
}
