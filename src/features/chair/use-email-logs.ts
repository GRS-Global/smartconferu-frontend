"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getChairService } from "@/services/chair";
import { getConferenceService } from "@/services/conferences";
import { AuthRequiredError, ServiceConfigError } from "@/services/errors";
import type { ChairEmailLog, ConferenceSmtp, LogPage } from "@/types/chair";
import type { Conference, ConferenceRole } from "@/types/conference";
import type { Screening } from "./stage";

export type EmailLogsState =
  | { status: "loading" }
  | { status: "ready"; conference: Conference; roles: ConferenceRole[]; others: Conference[]; screening: Screening; first: LogPage<ChairEmailLog>; /** The conference's own mail server when it is switched on (its From shows in the email dialog), else null. */ smtp: ConferenceSmtp | null }
  /** The conference does not exist, or the account is not a chair of it. */
  | { status: "missing" }
  | { status: "auth" }
  | { status: "error"; message: string; config: boolean };

/** Loads the conference frame and the newest page of the emails its chairs may read (Settings › Email Logs); older pages come with `useOlderRows`. */
export function useEmailLogs(slug: string) {
  const [state, setState] = useState<EmailLogsState>({ status: "loading" });
  const [tick, setTick] = useState(0);
  /** A refresh reads everything again but keeps the screen (filters, open page) as it is; a failed refresh keeps the old rows. */
  const quiet = useRef(false);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState("");
  useEffect(() => {
    let cancelled = false;
    Promise.all([getConferenceService(), getChairService()])
      .then(async ([conferences, chair]): Promise<EmailLogsState> => {
        const { source } = await conferences.loadDashboard();
        const mine = source.conferences.find((c) => c.conference.id === slug && c.roles.includes("chair"));
        if (!mine) return { status: "missing" };
        const [data, first] = await Promise.all([(chair.loadConferenceLite ? chair.loadConferenceLite(slug) : chair.loadConference(slug)), chair.loadEmailLogPage ? chair.loadEmailLogPage(slug) : chair.loadEmailLogs(slug, 3).then((rows) => ({ rows, next: null }))]);
        const smtp = chair.loadSmtp ? await chair.loadSmtp(slug).then((s) => (s.enabled ? s : null), () => null) : null;
        return { status: "ready", conference: mine.conference, roles: mine.roles, others: source.conferences.filter((c) => c.conference.id !== slug && c.roles.includes("chair")).map((c) => c.conference), screening: data.screening, first, smtp };
      })
      .then((next) => { if (cancelled) return; quiet.current = false; setRefreshing(false); setState(next); })
      .catch((e: unknown) => {
        if (cancelled) return;
        if (quiet.current) { quiet.current = false; setRefreshing(false); setRefreshError(e instanceof Error ? e.message : "Couldn't refresh."); return; }
        if (e instanceof AuthRequiredError) setState({ status: "auth" });
        else setState({ status: "error", message: e instanceof Error ? e.message : "Something went wrong.", config: e instanceof ServiceConfigError });
      });
    return () => { cancelled = true; };
  }, [slug, tick]);
  const retry = useCallback(() => { setState({ status: "loading" }); setTick((t) => t + 1); }, []);
  const refresh = useCallback(() => { quiet.current = true; setRefreshing(true); setRefreshError(""); setTick((t) => t + 1); }, []);
  return { state, retry, refresh, refreshing, refreshError };
}
