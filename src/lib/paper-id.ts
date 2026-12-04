/* How a paper's id is written on screen. The backend always builds "ISBM-12"; the chair picks in Conference Settings >
   Submissions > Submission Identifier Format whether people see it as "#12" (numeric, the default) or "ISBM-12" (prefixed).
   Only the label changes: links, URLs and the id itself stay "ISBM-12".
   The format of each conference is kept here, by the id's prefix ("ISBM"), so a plain function can format an id anywhere
   (tables, titles, toasts) without the page passing the conference down. `PaperIdGate` fills it before a conference page shows. */

import { DATA_SOURCE } from "@/lib/config";

export type PaperIdFormat = "numeric" | "prefixed";

const formats = new Map<string, PaperIdFormat>();
const loaded = new Set<string>();
const loading = new Map<string, Promise<void>>();

/** "ISBM 2026-27" → "ISBM": the prefix of a conference's paper ids (as the backend builds them). */
export const paperPrefix = (acronym: string): string => (acronym.split(/\s+/)[0] || "PAPER").replace(/[^A-Za-z0-9]/g, "").toUpperCase() || "PAPER";

const prefixOf = (id: string): string => /^(.*)-\d+\s*$/.exec(id)?.[1]?.toUpperCase() ?? "";

/** Remember how a conference writes its paper ids (called when its settings are read or saved). */
export function setPaperIdFormat(acronym: string, format: PaperIdFormat): void {
  formats.set(paperPrefix(acronym), format);
}

/** The format used for this id (numeric until the conference's setting is known). */
export const paperIdFormatFor = (id: string): PaperIdFormat => formats.get(prefixOf(id)) ?? "numeric";

/** The number of an id: "ISBM-12" → "12". An id without a number is shown as it is. */
const numberOf = (id: string): string => /(\d+)\s*$/.exec(id)?.[1] ?? id;

/** What a table's ID column shows: "12" (numeric) or "ISBM-12" (prefixed). */
export const paperNo = (id: string): string => (paperIdFormatFor(id) === "prefixed" ? id : numberOf(id));

/** What titles, chips, dialogs and messages show: "#12" (numeric) or "ISBM-12" (prefixed). */
export const showPaperId = (id: string): string => (paperIdFormatFor(id) === "prefixed" || numberOf(id) === id ? id : `#${numberOf(id)}`);

/** Reads the conference's setting once (own backend only; every role of the conference may read it). Never throws: a conference
 *  we cannot read keeps the default. */
export function loadPaperIdFormat(slug: string): Promise<void> {
  if (DATA_SOURCE !== "api" || loaded.has(slug)) return Promise.resolve();
  const running = loading.get(slug);
  if (running) return running;
  const job = import("@/lib/api-client")
    .then(({ api }) => api<{ acronym: string; paperIdFormat?: PaperIdFormat }>(`/conferences/${encodeURIComponent(slug)}`))
    .then((c) => { if (c.acronym) setPaperIdFormat(c.acronym, c.paperIdFormat === "prefixed" ? "prefixed" : "numeric"); })
    .catch(() => undefined)
    .finally(() => { loaded.add(slug); loading.delete(slug); });
  loading.set(slug, job);
  return job;
}

export const isPaperIdFormatLoaded = (slug: string): boolean => DATA_SOURCE !== "api" || loaded.has(slug);
