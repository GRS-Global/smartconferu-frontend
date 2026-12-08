"use client";

import { useCallback, useEffect, useState } from "react";
import { getAnalyticsService } from "@/services/analytics";
import { getChairService } from "@/services/chair";
import { getConferenceService } from "@/services/conferences";
import { AuthRequiredError, ServiceConfigError } from "@/services/errors";
import type { ChairConference } from "@/types/chair";
import type { Conference, ConferenceRole } from "@/types/conference";
import type { AnalyticsData } from "./data";

export type AnalyticsPageState =
  | { status: "loading" }
  | { status: "ready"; conference: Conference; roles: ConferenceRole[]; others: Conference[]; screening: ChairConference["screening"]; data: AnalyticsData }
  /** The conference does not exist, or the account is not a chair of it. */
  | { status: "missing" }
  | { status: "auth" }
  | { status: "error"; message: string; config: boolean };

/** Everything the Analytics page needs, and nothing else: the account's conferences (for the menu and the role check), which screening steps the
 *  conference runs (for the menu) and the figures from the backend. Unlike `useChairConference` it does NOT read the conference's papers: the
 *  backend has already worked the figures out, so the page no longer downloads every paper and author. The three reads run at the same time.
 *  `retry` reads it all again. */
export function useAnalyticsPage(slug: string) {
  const [state, setState] = useState<AnalyticsPageState>({ status: "loading" });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    Promise.all([getConferenceService(), getChairService()])
      .then(async ([conferences, chair]): Promise<AnalyticsPageState> => {
        // The figures and the screening steps are asked for while the conference list loads (one round trip less). A read for a conference the
        // account does not chair simply fails and is not used: the list below decides whether this account may see the page.
        const rest = Promise.all([
          getAnalyticsService().load(slug),
          chair.loadScreeningSteps ? chair.loadScreeningSteps(slug) : chair.loadConference(slug).then((c) => c.screening),
        ]);
        rest.catch(() => undefined);
        const { source } = await conferences.loadDashboard();
        const mine = source.conferences.find((c) => c.conference.id === slug && c.roles.includes("chair"));
        if (!mine) return { status: "missing" };
        const [data, screening] = await rest;
        return { status: "ready", conference: mine.conference, roles: mine.roles, others: source.conferences.filter((c) => c.conference.id !== slug && c.roles.includes("chair")).map((c) => c.conference), screening, data };
      })
      .then((next) => { if (!cancelled) setState(next); })
      .catch((e: unknown) => {
        if (cancelled) return;
        if (e instanceof AuthRequiredError) setState({ status: "auth" });
        else setState({ status: "error", message: e instanceof Error ? e.message : "Something went wrong.", config: e instanceof ServiceConfigError });
      });
    return () => { cancelled = true; };
  }, [slug, tick]);

  const retry = useCallback(() => { setState({ status: "loading" }); setTick((t) => t + 1); }, []);
  /** Reads the figures again without the loading screen (after the chair saved something that changes them). */
  const refresh = useCallback(async () => {
    const data = await getAnalyticsService().load(slug);
    setState((s) => (s.status === "ready" ? { ...s, data } : s));
  }, [slug]);
  return { state, retry, refresh };
}
