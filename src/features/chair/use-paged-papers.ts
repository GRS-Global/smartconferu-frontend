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
  /** Peer Review list only: after a change to some papers, re-reads just those papers and the counts and swaps them in place — the list,
   *  the pages already scrolled in and the scroll position stay as they are (a changed paper stays where it is even if it no longer matches). */
  patch: (ids: string[]) => Promise<void>;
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
  /** Loaded papers that no longer match the query (kept in place by `patch`): the server's offsets don't count them. */
  stale: number;
}
const EMPTY: Loaded = { forKey: "", papers: [], files: {}, board: null, total: 0, all: 0, facets: null, initial: null, plag: null, peer: null, error: null, auth: false, stale: 0 };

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
      .then((r) => { if (current) setState({ forKey: want, papers: r.papers, files: r.files, board: r.board, total: r.total, all: r.all, facets: r.facets, initial: r.initial, plag: r.plag, peer: r.peer, error: null, auth: false, stale: 0 }); })
      .catch((e: unknown) => { if (current) setState((s) => ({ ...s, forKey: want, error: e instanceof Error ? e.message : "Something went wrong.", auth: e instanceof AuthRequiredError })); });
    return () => { current = false; };
  }, [slug, query, board, enabled, want]);

  const loading = enabled && state.forKey !== want;
  const loadingMore = moreFor === want;
  const more = useCallback(() => {
    if (loading || moreFor === want || state.papers.length - state.stale >= state.total) return;
    setMoreFor(want);
    getChairService()
      .then((svc) => svc.loadPaperPage!(slug, query, { offset: state.papers.length - state.stale, board }))
      .then((r) => {
        setState((cur) => cur.forKey !== want ? cur : ({
          ...cur, papers: [...cur.papers, ...r.papers.filter((p) => !cur.papers.some((x) => x.dbId === p.dbId))], files: { ...cur.files, ...r.files },
          board: r.board ? { ...(cur.board ?? r.board), papers: { ...(cur.board?.papers ?? {}), ...r.board.papers } } : cur.board, total: r.total, all: r.all,
        }));
      })
      .catch((e: unknown) => setState((cur) => ({ ...cur, error: e instanceof Error ? e.message : "Something went wrong.", auth: e instanceof AuthRequiredError })))
      .finally(() => setMoreFor((k) => (k === want ? null : k)));
  }, [loading, moreFor, want, state.papers.length, state.stale, state.total, slug, query, board]);

  const reload = useCallback(() => setTick((t) => t + 1), []);

  const patch = useCallback(async (ids: string[]) => {
    const changed = [...new Set(ids)];
    if (!changed.length || !enabled || query.list !== "peer" || !query.peer) { setTick((t) => t + 1); return; }
    const peer = query.peer;
    try {
      const svc = await getChairService();
      const load = svc.loadPaperPage!;
      const fresh: ChairPaper[] = []; let files: Record<string, ScreeningFile[]> = {}; let board2 = null as ReviewBoard | null;
      for (let i = 0; i < changed.length; i += 50) {
        const r = await load(slug, { ...query, peer: { ...peer, keep: [], only: changed.slice(i, i + 50) } }, { offset: 0, limit: 50, board });
        fresh.push(...r.papers); files = { ...files, ...r.files };
        if (r.board) board2 = { ...(board2 ?? r.board), papers: { ...((board2 as ReviewBoard | null)?.papers ?? {}), ...r.board.papers } };
      }
      // The counts (and the "does it still match" answer) for the same query, without the changed papers' bypass.
      const [head, matching] = await Promise.all([
        load(slug, query, { offset: 0, limit: 1, facets: true }),
        svc.loadPaperIds ? svc.loadPaperIds(slug, { ...query, peer: { ...peer, only: undefined } }) : Promise.resolve(null),
      ]);
      setState((cur) => {
        if (cur.forKey !== want) return cur;
        const byId = new Map(fresh.map((p) => [p.dbId, p]));
        const papers = cur.papers.map((p) => byId.get(p.dbId) ?? p);
        const set = matching ? new Set(matching) : null;
        const stale = set ? papers.filter((p) => !set.has(p.dbId)).length : 0;
        return {
          ...cur, papers, files: { ...cur.files, ...files }, stale,
          board: board2 ? { ...(cur.board ?? board2), papers: { ...(cur.board?.papers ?? {}), ...board2.papers } } : cur.board,
          total: head.total, all: head.all, facets: head.facets ?? cur.facets, peer: head.peer ?? cur.peer,
        };
      });
    } catch { setTick((t) => t + 1); }
  }, [enabled, query, slug, board, want]);
  return { papers: state.papers, files: state.files, board: state.board, total: state.total + state.stale, all: state.all, facets: state.facets, initial: state.initial, plag: state.plag, peer: state.peer, loading, loadingMore, hasMore: state.papers.length - state.stale < state.total, error: state.error, auth: state.auth, more, reload, patch };
}
