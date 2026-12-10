"use client";

import { useCallback, useEffect, useState } from "react";
import { DATA_SOURCE } from "@/lib/config";
import { getChairService } from "@/services/chair";
import type { ReviewerPool } from "@/types/chair";

/** The conference's reviewer committee, read only when it is needed (a dialog that picks reviewers opens, or the list is first pointed at), not with
 *  every visit to the page: a conference can have hundreds of reviewers. `ensure()` asks for it (once); `pool` is null until it arrives.
 *  Another data source than the own backend reads it with the page (`eager`), as before. */
export function useReviewerPool(slug: string, eager: boolean): { pool: ReviewerPool | null; ensure: () => void } {
  const [want, setWant] = useState(false);
  const [pool, setPool] = useState<{ slug: string; value: ReviewerPool } | null>(null);
  const ensure = useCallback(() => setWant(true), []);
  const needed = want || eager || DATA_SOURCE !== "api";
  useEffect(() => {
    if (!needed) return;
    let current = true;
    getChairService().then((s) => s.loadReviewerPool(slug)).then((v) => { if (current) setPool({ slug, value: v }); }).catch(() => undefined);
    return () => { current = false; };
  }, [slug, needed]);
  return { pool: pool && pool.slug === slug ? pool.value : null, ensure };
}
