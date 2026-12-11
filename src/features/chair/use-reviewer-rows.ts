"use client";

import { useCallback, useEffect, useState } from "react";
import { getChairService } from "@/services/chair";
import type { ReviewerRow, ReviewerRowsQuery } from "@/types/chair";

/** The Reviewers page read from the server one page (50 reviewers) at a time: a new search, filter or sort starts again at the first page;
 *  `more` reads the next one. Pass a `query` that only changes when it should (a debounced state value). */
export interface PagedReviewerRows {
  rows: ReviewerRow[];
  total: number;
  all: number;
  /** Some paper can take a reviewer (the "Add & assign papers" button). */
  canAssign: boolean;
  loading: boolean;
  loadingMore: boolean;
  hasMore: boolean;
  error: string | null;
  more: () => void;
  reload: () => void;
}

interface Loaded { forKey: string; rows: ReviewerRow[]; total: number; all: number; canAssign: boolean; error: string | null }
const EMPTY: Loaded = { forKey: "", rows: [], total: 0, all: 0, canAssign: false, error: null };

export function useReviewerRows(slug: string, query: ReviewerRowsQuery, enabled: boolean): PagedReviewerRows {
  const [tick, setTick] = useState(0);
  const want = `${slug}|${tick}|${JSON.stringify(query)}`;
  const [state, setState] = useState<Loaded>(EMPTY);
  const [moreFor, setMoreFor] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let current = true;
    getChairService()
      .then((svc) => svc.loadReviewerRows!(slug, query, { offset: 0 }))
      .then((r) => { if (current) setState({ forKey: want, rows: r.rows, total: r.total, all: r.all, canAssign: r.canAssign, error: null }); })
      .catch((e: unknown) => { if (current) setState((s) => ({ ...s, forKey: want, error: e instanceof Error ? e.message : "Something went wrong." })); });
    return () => { current = false; };
  }, [slug, query, enabled, want]);

  const loading = enabled && state.forKey !== want;
  const loadingMore = moreFor === want;
  const more = useCallback(() => {
    if (loading || moreFor === want || state.rows.length >= state.total) return;
    setMoreFor(want);
    getChairService()
      .then((svc) => svc.loadReviewerRows!(slug, query, { offset: state.rows.length }))
      .then((r) => setState((cur) => cur.forKey !== want ? cur : { ...cur, rows: [...cur.rows, ...r.rows.filter((x) => !cur.rows.some((y) => y.memberId === x.memberId))], total: r.total, all: r.all }))
      .catch((e: unknown) => setState((cur) => ({ ...cur, error: e instanceof Error ? e.message : "Something went wrong." })))
      .finally(() => setMoreFor((k) => (k === want ? null : k)));
  }, [loading, moreFor, want, state.rows.length, state.total, slug, query]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { rows: state.rows, total: state.total, all: state.all, canAssign: state.canAssign, loading, loadingMore, hasMore: state.rows.length < state.total, error: state.error, more, reload };
}
