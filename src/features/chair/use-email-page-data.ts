"use client";

import { useEffect, useState } from "react";
import { getChairService } from "@/services/chair";

/** How many people each Send Email audience holds, and the chosen ones together, worked out by the server (the browser does not read every paper).
 *  `null` until it answers, or when this data source cannot (the page then counts from the papers it has). */
export function useEmailAudiences(slug: string, picked: string[], enabled: boolean): { counts: Record<string, number>; total: number } | null {
  const [answer, setAnswer] = useState<{ key: string; counts: Record<string, number>; total: number } | null>(null);
  const key = `${slug}|${picked.join(",")}`;
  useEffect(() => {
    if (!enabled) return;
    let current = true;
    getChairService()
      .then((svc) => svc.loadEmailAudiences?.(slug, picked) ?? null)
      .then((r) => { if (current && r) setAnswer({ key, ...r }); })
      .catch(() => undefined);
    return () => { current = false; };
    // `picked` is read through `key`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, enabled]);
  return answer ? { counts: answer.counts, total: answer.key === key ? answer.total : 0 } : null;
}

export interface SentEmailGroup { subject: string; at: string; people: number; failed: number; template: string }

/** The emails the chair sent from Email Communication, grouped by subject and minute (the server groups them; `watch` reads again after a send). */
export function useSentEmails(slug: string, enabled: boolean, watch: unknown): SentEmailGroup[] | null {
  const [groups, setGroups] = useState<SentEmailGroup[] | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let current = true;
    getChairService()
      .then((svc) => svc.loadSentEmails?.(slug) ?? null)
      .then((r) => { if (current) setGroups(r); })
      .catch(() => { if (current) setGroups([]); });
    return () => { current = false; };
  }, [slug, enabled, watch]);
  return groups;
}
