"use client";

import { ExternalLink, FileSearch } from "lucide-react";
import { useEffect, useState } from "react";
import { DATA_SOURCE } from "@/lib/config";
import { api, apiBlob } from "@/lib/api-client";
import { CARD } from "./screening-ui";

/* The plagiarism (iThenticate) reports kept with a paper, on the screens where a chair or a reviewer writes a review. Each report opens in a new tab.
   Own backend only (GET submissions/:id/plagiarism-reports). It shows nothing while it loads, when the paper has no report, or when the person may not
   see them (for example a double-blind review), so a review page never breaks because of it. */

interface ReportFile { fileName: string; path: string; kind: "similarity" | "ai" | "other" }
const KIND_LABEL = { similarity: "Similarity report", ai: "AI writing report", other: "Report" } as const;

/** Opens a stored report in a new tab. The tab is opened first (a click may open a window, a later callback may not), then pointed at the file. */
async function openReport(path: string, setError: (m: string) => void) {
  const tab = window.open("", "_blank");
  try {
    const blob = await apiBlob("/files", { query: { path } });
    const pdf = new Blob([blob], { type: "application/pdf" });
    const url = URL.createObjectURL(pdf);
    setTimeout(() => URL.revokeObjectURL(url), 10 * 60 * 1000);
    if (tab) tab.location.href = url; else window.open(url, "_blank");
  } catch (e) {
    tab?.close();
    setError(e instanceof Error ? e.message : "Couldn't open the report.");
  }
}

export function PlagiarismReportsCard({ paperDbId, compact = false }: { paperDbId: string; compact?: boolean }) {
  const [reports, setReports] = useState<ReportFile[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (DATA_SOURCE !== "api" || !/^[0-9a-f-]{36}$/i.test(paperDbId)) return undefined;
    let live = true;
    api<{ reports: ReportFile[] }>(`/submissions/${paperDbId}/plagiarism-reports`).then((r) => { if (live) setReports(r.reports); }, () => { if (live) setReports([]); });
    return () => { live = false; };
  }, [paperDbId]);
  if (!reports?.length) return null;
  return (
    <section aria-label="Plagiarism reports" style={CARD} className={`rounded-2xl bg-white px-6 ${compact ? "mb-4 py-3.5" : "mb-5 py-5"}`}>
      <h3 className="mb-2 flex items-center gap-1.5 text-[0.6875rem] font-bold uppercase tracking-wider text-ink-faint"><FileSearch size="0.75rem" aria-hidden="true" /> Plagiarism reports</h3>
      <ul className="flex flex-wrap gap-2">
        {reports.map((r) => (
          <li key={r.path}>
            <button type="button" onClick={() => { setError(""); void openReport(r.path, setError); }} title={`${r.fileName} — opens in a new tab`} className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-1.5 text-xs font-semibold text-primary hover:bg-canvas">
              {KIND_LABEL[r.kind]} <ExternalLink size="0.75rem" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
      {error && <p role="alert" className="mt-2 text-xs font-semibold text-danger-ink">{error}</p>}
    </section>
  );
}
