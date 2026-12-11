"use client";

import { useCallback, useEffect, useState } from "react";
import { AuthRequiredError, ServiceConfigError } from "@/services/errors";
import { getReviewerService } from "@/services/reviewer";
import type { ReviewerFacets, ReviewerPageQuery, ReviewerPaper } from "@/types/reviewer";
import { localPage } from "./local-page";

/** The reviewer's list (My Reviews, the Dashboard) read one page (50 papers) at a time: a new tab, search, filter or sort starts again at the first page;
 *  `more` reads the next one; `facets` (counts of the whole list, the calendar, the paper to review next) come with every page. Pass a `query` that only
 *  changes when it should (a debounced state value). `finished`: the conference is over (only the data sources without a server-side list need it). */
export interface ReviewerList {
  papers: ReviewerPaper[];
  total: number;
  facets: ReviewerFacets | null;
  next: ReviewerPaper | null;
  loading: boolean;
  loadingMore: boolean;
  hasMore: boolean;
  /** `auth`: the session ended. */
  error: { message: string; auth: boolean; config: boolean } | null;
  more: () => void;
  reload: () => void;
}

interface Loaded { forKey: string; papers: ReviewerPaper[]; total: number; facets: ReviewerFacets | null; next: ReviewerPaper | null; error: ReviewerList["error"] }
const EMPTY: Loaded = { forKey: "", papers: [], total: 0, facets: null, next: null, error: null };
const failure = (e: unknown): NonNullable<ReviewerList["error"]> => ({ message: e instanceof Error ? e.message : "Something went wrong.", auth: e instanceof AuthRequiredError, config: e instanceof ServiceConfigError });

async function read(slug: string, query: ReviewerPageQuery, finished: boolean, offset: number) {
  const svc = await getReviewerService();
  if (svc.listAssignmentPage) return svc.listAssignmentPage(slug, query, { offset });
  return localPage(await svc.listAssignments(slug), query, finished, { offset });
}

export function useReviewerList(slug: string, query: ReviewerPageQuery, finished: boolean, enabled = true): ReviewerList {
  const [tick, setTick] = useState(0);
  const want = `${slug}|${tick}|${JSON.stringify(query)}`;
  const [state, setState] = useState<Loaded>(EMPTY);
  const [moreFor, setMoreFor] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let current = true;
    read(slug, query, finished, 0)
      .then((r) => { if (current) setState({ forKey: want, papers: r.papers, total: r.total, facets: r.facets, next: r.next, error: null }); })
      .catch((e: unknown) => { if (current) setState((s) => ({ ...s, forKey: want, error: failure(e) })); });
    return () => { current = false; };
    // `query` is a new object every render; `want` (its JSON) says when it really changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finished, enabled, want]);

  const loading = enabled && state.forKey !== want;
  const more = useCallback(() => {
    if (loading || moreFor === want || state.papers.length >= state.total) return;
    setMoreFor(want);
    read(slug, query, finished, state.papers.length)
      .then((r) => setState((cur) => cur.forKey !== want ? cur : { ...cur, papers: [...cur.papers, ...r.papers.filter((x) => !cur.papers.some((y) => y.assignmentId === x.assignmentId))], total: r.total, facets: r.facets, next: r.next }))
      .catch((e: unknown) => setState((cur) => ({ ...cur, error: failure(e) })))
      .finally(() => setMoreFor((k) => (k === want ? null : k)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, moreFor, want, state.papers.length, state.total, finished]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { papers: state.papers, total: state.total, facets: state.facets, next: state.next, loading, loadingMore: moreFor === want, hasMore: state.papers.length < state.total, error: state.error, more, reload };
}

/** A value that follows `value` once it has stayed the same for `ms` (a search box that asks the server when the typing pauses). */
export function useDebouncedValue<T>(value: T, ms = 300): T {
  const [v, setV] = useState(value);
  useEffect(() => { const id = setTimeout(() => setV(value), ms); return () => clearTimeout(id); }, [value, ms]);
  return v;
}
