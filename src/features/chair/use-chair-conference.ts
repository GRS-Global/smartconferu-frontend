"use client";

import { useCallback, useEffect, useState } from "react";
import { getChairService } from "@/services/chair";
import { getConferenceService } from "@/services/conferences";
import { AuthRequiredError, ServiceConfigError } from "@/services/errors";
import { getAuthorSubmissionService } from "@/services/author-submissions";
import type { ChairConference, ChairDashboard, ChairEmailLog, ConferenceInfo, ConferenceSettings, ReviewBoard, ReviewerPool, ReviewSetup, ScreeningFile } from "@/types/chair";
import type { ConferenceDetails } from "@/types/author-submission";
import type { Conference, ConferenceRole } from "@/types/conference";
import { summaryFromPapers } from "./dashboard-summary";

export type ChairConferenceState =
  | { status: "loading" }
  | { status: "ready"; conference: Conference; roles: ConferenceRole[]; others: Conference[]; data: ChairConference; board: ReviewBoard | null; pool: ReviewerPool | null; details: ConferenceDetails | null; files: Record<string, ScreeningFile[]> | null; setup: ReviewSetup | null; info: ConferenceInfo | null; settings: ConferenceSettings | null; logs: ChairEmailLog[] | null; dashboard: ChairDashboard | null }
  /** The conference does not exist, or the account is not a chair of it. */
  | { status: "missing" }
  | { status: "auth" }
  | { status: "error"; message: string; config: boolean };

/** Loads the conference (with the account's roles in it) and what its chair works with: the submitted papers, the decision types and
 *  the screening steps (and, with `withBoard`, every paper's reviewers). The conference comes from the same read that builds My
 *  Conferences, so its name, dates and "archived" state read the same on both screens. `reload` reads it again after a change
 *  without clearing the page. */
export function useChairConference(slug: string, { board: withBoard = false, pool: withPool = false, details: withDetails = false, files: withFiles = false, setup: withSetup = false, info: withInfo = false, settings: withSettings = false, logs: withLogs = false, dashboard: withDashboard = false, lite: withoutPapers = false, paper: onlyPaper }: { /** Only this paper ("ICX-12") is read, not the conference's papers: for the page of one paper. */ paper?: string; /** The Dashboard's figures (the server works them out, no paper is read; the own backend only). */ dashboard?: boolean; /** The papers are read a page at a time elsewhere (`usePagedPapers`): `data.papers` is empty. */ lite?: boolean; board?: boolean; pool?: boolean; details?: boolean; files?: boolean; setup?: boolean; info?: boolean; settings?: boolean; logs?: boolean } = {}) {
  const [state, setState] = useState<ChairConferenceState>({ status: "loading" });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    Promise.all([getConferenceService(), getChairService()])
      .then(async ([conferences, chair]): Promise<ChairConferenceState> => {
        // What the page shows is read at the same time as the account's list of conferences (one round trip less); the list only decides whether this
        // account may see it. A read for a conference the account does not chair simply fails and is not used.
        const summarised = withDashboard && chair.loadDashboard !== undefined;
        const rest = Promise.all([(withoutPapers || summarised) && chair.loadConferenceLite ? chair.loadConferenceLite(slug) : chair.loadConference(slug, onlyPaper ? { paper: onlyPaper } : undefined), withBoard && !summarised ? chair.loadReviewBoard(slug) : Promise.resolve(null), withPool ? chair.loadReviewerPool(slug) : Promise.resolve(null), withDetails ? getAuthorSubmissionService().then((a) => a.conferenceDetails(slug)) : Promise.resolve(null), withFiles ? chair.loadScreeningFiles(slug, onlyPaper ? { paper: onlyPaper } : undefined) : Promise.resolve(null), withSetup ? chair.loadReviewSetup(slug) : Promise.resolve(null), withInfo ? chair.loadInfo(slug) : Promise.resolve(null), withSettings ? chair.loadSettings(slug) : Promise.resolve(null), withLogs ? chair.loadEmailLogs(slug) : Promise.resolve(null), summarised ? chair.loadDashboard!(slug) : Promise.resolve(null)]);
        rest.catch(() => undefined);
        const { source } = await conferences.loadDashboard();
        const mine = source.conferences.find((c) => c.conference.id === slug && c.roles.includes("chair"));
        if (!mine) return { status: "missing" };
        const [data, board, pool, details, files, setup, info, settings, logs, served] = await rest;
        // Without a server summary (mock / Supabase) the figures come from every paper, read here.
        const dashboard = withDashboard ? served ?? summaryFromPapers(data, board ?? await chair.loadReviewBoard(slug)) : null;
        return { status: "ready", conference: mine.conference, roles: mine.roles, others: source.conferences.filter((c) => c.conference.id !== slug && c.roles.includes("chair")).map((c) => c.conference), data, board, pool, details, files, setup, info, settings, logs, dashboard };
      })
      .then((next) => { if (!cancelled) setState(next); })
      .catch((e: unknown) => {
        if (cancelled) return;
        if (e instanceof AuthRequiredError) setState({ status: "auth" });
        else setState({ status: "error", message: e instanceof Error ? e.message : "Something went wrong.", config: e instanceof ServiceConfigError });
      });
    return () => { cancelled = true; };
  }, [slug, tick, onlyPaper, withoutPapers, withBoard, withPool, withDetails, withFiles, withSetup, withInfo, withSettings, withLogs, withDashboard]);

  const retry = useCallback(() => { setState({ status: "loading" }); setTick((t) => t + 1); }, []);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { state, retry, reload };
}
