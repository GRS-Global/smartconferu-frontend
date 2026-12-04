"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useParams } from "next/navigation";
import { isPaperIdFormatLoaded, loadPaperIdFormat } from "@/lib/paper-id";

/** Holds a conference page back for a moment (the first time) until we know how the conference writes its paper ids
 *  (#12 or ISBM-12, see lib/paper-id.ts), so the ids never show in one form and then change. Pages with no conference
 *  in their address show at once. A conference we cannot read keeps the default and the page shows anyway. */
export function PaperIdGate({ children }: { children: ReactNode }) {
  const slug = (useParams<{ slug?: string }>()?.slug ?? "") as string;
  const [readyFor, setReadyFor] = useState<string>("");
  const ready = !slug || isPaperIdFormatLoaded(slug) || readyFor === slug;

  useEffect(() => {
    if (!slug || isPaperIdFormatLoaded(slug)) return;
    let cancelled = false;
    void loadPaperIdFormat(slug).then(() => { if (!cancelled) setReadyFor(slug); });
    return () => { cancelled = true; };
  }, [slug]);

  return ready ? <>{children}</> : null;
}
