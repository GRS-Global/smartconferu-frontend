"use client";

import { useCallback, useEffect, useState } from "react";
import { getChairService } from "@/services/chair";
import { AuthRequiredError } from "@/services/errors";
import type { ChairPaper, InitialFacets, PlagFacets, PeerFacets, PaperFacets, PaperQuery, ReviewBoard, ScreeningFile } from "@/types/chair";

/** The chair's paper list read from the server one page (50 papers) at a time: a new stage, filter or sort starts again at the first
 *  page; `more` reads the next one. The stage counts and dropdown options (`facets`) come with the first page of each query.
 *  Pass a `query` that only changes when it should (a state value, not one built on every render). */
export interface PagedPapers {
  papers: ChairPaper[];
  /** The page's papers' uploaded versions by paper label, and their reviewers (when asked for). */
  files: Record<string, ScreeningFile[]>;
  board: ReviewBoard | null;
  /** Papers that match the query, and every paper of the conference. */
  total: number;
  all: number;
  facets: PaperFacets | null;
  /** The Initial Check list's counts (query `list: "initial"`). */
  initial: InitialFacets | null;
  /** The Plagiarism Check list's counts (query `list: "plagiarism"`). */
  plag: PlagFacets | null;
  /** The Peer Review list's counts and side lists (query `list: "peer"`). */
  peer: PeerFacets | null;
  /** The first page is on its way (the list shows the previous result, or nothing, until it arrives). */
  loading: boolean;
  /** A next page is on its way. */
  loadingMore: boolean;
  hasMore: boolean;
  error: string | null;
  auth: boolean;
  more: () => void;
  /** Reads the list again from the first page (after a change). */
  reload: () => void;
}

interface Loaded {
  /** Which request (conference, query, reload count, reviewers on or off) this is the answer to. */
  forKey: string;
  papers: ChairPaper[];
  files: Record<string, ScreeningFile[]>;
  board: ReviewBoard | null;
  total: number;
  all: number;
  facets: PaperFacets | null;
  initial: InitialFacets | null;
  plag: PlagFacets | null;
  peer: PeerFacets | null;
  error: string | null;
  auth: boolean;
}
const EMPTY: Loaded = { forKey: "", papers: [], files: {}, board: null, total: 0, all: 0, facets: null, initial: null, plag: null, peer: null, error: null, auth: false };

export function usePagedPapers(slug: string, query: PaperQuery, { board = false, enabled = true }: { board?: boolean; enabled?: boolean } = {}): PagedPapers {
  const [tick, setTick] = useState(0);
  const want = `${slug}|${tick}|${board}|${JSON.stringify(query)}`;
  const [state, setState] = useState<Loaded>(EMPTY);
  const [moreFor, setMoreFor] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let current = true;
    getChairService()
      .then((svc) => svc.loadPaperPage!(slug, query, { offset: 0, facets: true, board }))
      .then((r) => { if (current) setState({ forKey: want, papers: r.papers, files: r.files, board: r.board, total: r.total, all: r.all, facets: r.facets, initial: r.initial, plag: r.plag, peer: r.peer, error: null, auth: false }); })
      .catch((e: unknown) => { if (current) setState((s) => ({ ...s, forKey: want, error: e instanceof Error ? e.message : "Something went wrong.", auth: e instanceof AuthRequiredError })); });
    return () => { current = false; };
  }, [slug, query, board, enabled, want]);

  const loading = enabled && state.forKey !== want;
  const loadingMore = moreFor === want;
  const more = useCallback(() => {
    if (loading || moreFor === want || state.papers.length >= state.total) return;
    setMoreFor(want);
    getChairService()
      .then((svc) => svc.loadPaperPage!(slug, query, { offset: state.papers.length, board }))
      .then((r) => {
        setState((cur) => cur.forKey !== want ? cur : ({
          ...cur, papers: [...cur.papers, ...r.papers.filter((p) => !cur.papers.some((x) => x.dbId === p.dbId))], files: { ...cur.files, ...r.files },
          board: r.board ? { ...(cur.board ?? r.board), papers: { ...(cur.board?.papers ?? {}), ...r.board.papers } } : cur.board, total: r.total, all: r.all,
        }));
      })
      .catch((e: unknown) => setState((cur) => ({ ...cur, error: e instanceof Error ? e.message : "Something went wrong.", auth: e instanceof AuthRequiredError })))
      .finally(() => setMoreFor((k) => (k === want ? null : k)));
  }, [loading, moreFor, want, state.papers.length, state.total, slug, query, board]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { papers: state.papers, files: state.files, board: state.board, total: state.total, all: state.all, facets: state.facets, initial: state.initial, plag: state.plag, peer: state.peer, loading, loadingMore, hasMore: state.papers.length < state.total, error: state.error, auth: state.auth, more, reload };
}
