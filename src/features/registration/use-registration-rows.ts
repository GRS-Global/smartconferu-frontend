"use client";

import { useCallback, useEffect, useState } from "react";
import { AuthRequiredError } from "@/services/errors";
import { registrations } from "@/services/registrations";
import type { PaperRows, RegistrationFacets, RegistrationRecord, RegistrationRowsQuery } from "@/types/registration";

/** Registration › Authors & Payments, read from the server 25 papers at a time (each with all its authors): a new search or filter starts at the
 *  first page, `more` reads the next one. `facets` are the figures of the whole conference (the tiles). Pass a `query` that only changes when it
 *  should (a debounced value). */
export interface PagedRegistrationRows {
  papers: PaperRows[];
  total: number;
  facets: RegistrationFacets | null;
  loading: boolean;
  loadingMore: boolean;
  hasMore: boolean;
  error: string | null;
  more: () => void;
  /** Puts a saved record in place (or adds it) in the loaded papers, and reads the tile figures again. */
  putRecord: (r: RegistrationRecord) => void;
  /** Starts again from the first page (after an import). */
  reload: () => void;
}

interface Loaded { forKey: string; papers: PaperRows[]; total: number; facets: RegistrationFacets | null; error: string | null }
const EMPTY: Loaded = { forKey: "", papers: [], total: 0, facets: null, error: null };

export function useRegistrationRows(slug: string, query: RegistrationRowsQuery, enabled: boolean): PagedRegistrationRows {
  const [tick, setTick] = useState(0);
  const want = `${slug}|${tick}|${JSON.stringify(query)}`;
  const [state, setState] = useState<Loaded>(EMPTY);
  const [moreFor, setMoreFor] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let current = true;
    registrations.rowsPage(slug, query, 0)
      .then((r) => { if (current) setState({ forKey: want, papers: r.papers, total: r.total, facets: r.facets, error: null }); })
      .catch((e: unknown) => { if (current) setState((s) => ({ ...s, forKey: want, error: e instanceof AuthRequiredError ? "Your session ended. Please sign in again." : e instanceof Error ? e.message : "Something went wrong." })); });
    return () => { current = false; };
  }, [slug, query, enabled, want]);

  const loading = enabled && state.forKey !== want;
  const loadingMore = moreFor === want;
  const more = useCallback(() => {
    if (loading || moreFor === want || state.papers.length >= state.total) return;
    setMoreFor(want);
    registrations.rowsPage(slug, query, state.papers.length)
      .then((r) => setState((cur) => cur.forKey !== want ? cur : { ...cur, papers: [...cur.papers, ...r.papers.filter((x) => !cur.papers.some((y) => y.submissionId === x.submissionId))], total: r.total, facets: r.facets }))
      .catch((e: unknown) => setState((cur) => ({ ...cur, error: e instanceof Error ? e.message : "Something went wrong." })))
      .finally(() => setMoreFor((k) => (k === want ? null : k)));
  }, [loading, moreFor, want, state.papers.length, state.total, slug, query]);

  const putRecord = useCallback((rec: RegistrationRecord) => {
    const patch = (rows: PaperRows["all"]) => rows.map((r) => (r.submissionId === rec.submissionId && rec.email && r.email.toLowerCase() === rec.email.toLowerCase() ? { ...r, record: rec } : r));
    setState((cur) => ({ ...cur, papers: cur.papers.map((p) => (p.submissionId === rec.submissionId ? { ...p, all: patch(p.all), shown: patch(p.shown) } : p)) }));
    // The tiles count the whole conference: read them again (one paper is enough to get them).
    registrations.rowsPage(slug, query, 0, 1).then((r) => setState((cur) => ({ ...cur, facets: r.facets }))).catch(() => undefined);
  }, [slug, query]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { papers: state.papers, total: state.total, facets: state.facets, loading, loadingMore, hasMore: state.papers.length < state.total, error: state.error, more, putRecord, reload };
}
