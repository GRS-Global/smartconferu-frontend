"use client";

import { useEffect, useState } from "react";
import { getChairService } from "@/services/chair";

/** The papers of the Initial Check or Plagiarism Check list in the list's own order (paper ids, "ICX-12"), for Previous / Next on one paper's page.
 *  The server works the order out and sends only the ids. `null` while it is read, or when this data source cannot give it (the page then works the order
 *  out from the papers it has). `watch` makes it read again after a change (a cleared paper moves to the end of the list); null = the page is not ready, read nothing yet. */
export function usePaperQueue(slug: string, list: "initial" | "plagiarism", watch: unknown): string[] | null {
  const [queue, setQueue] = useState<string[] | null>(null);
  useEffect(() => {
    if (watch === null) return; // the page is not ready yet
    let current = true;
    getChairService()
      .then((svc) => svc.loadPaperLabels?.(slug, { stage: "all", sort: null, dir: "asc", filters: {}, from: "", to: "", list }) ?? null)
      .then((labels) => { if (current) setQueue(labels); })
      .catch(() => { if (current) setQueue(null); });
    return () => { current = false; };
  }, [slug, list, watch]);
  return queue;
}
