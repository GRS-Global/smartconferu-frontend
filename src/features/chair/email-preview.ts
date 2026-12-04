import { frameEmailHtml } from "@/lib/email-frame";
import { applyConditions } from "@/lib/email-conditions";
import { EMAIL_SAMPLE_VALUES } from "./email-samples";

/* The email as it will look: the template's subject and message with sample values in the merge fields (the prototype's catalog of samples), inside the
   platform's frame — shown in a sandboxed iframe (Email Templates › Preview, and "See how email looks" on the settings pages). Nothing is sent.
   A template's {{#if …}} parts follow the case picked under "Preview as" (all off when none is given). */

const CSP = "default-src 'none'; img-src 'self' https: data:; style-src 'unsafe-inline'";
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" } as Record<string, string>)[c]);

/** One case of an email's {{#if …}} parts ("Preview as"): `on` are the conditions that hold; every other one in `all` is off. */
export interface PreviewCase { on: readonly string[]; all: readonly string[] }

/** The merge fields' values: the fixed samples, except the conference's own name and acronym; a case turns its conditions on or off. */
function valuesFor(conferenceName: string, conferenceAcronym: string, preview?: PreviewCase): Record<string, string> {
  const values: Record<string, string> = { ...EMAIL_SAMPLE_VALUES, conference_name: conferenceName, conference_acronym: conferenceAcronym };
  for (const name of preview?.all ?? []) values[name] = preview!.on.includes(name) ? values[name] || "yes" : "";
  return values;
}
const OWN = new Set(["conference_name", "conference_acronym"]);

/** `title` is the heading inside the email (the subject, unless given); `soft` draws that heading light, as the prototype's preview does. */
export function emailPreviewDoc(subject: string, body: string, conferenceName: string, conferenceAcronym: string, opts: { title?: string; soft?: boolean; preview?: PreviewCase } = {}): string {
  const values = valuesFor(conferenceName, conferenceAcronym, opts.preview);
  // The samples are fixed, trusted HTML (<br>, <b>); the conference's own text is escaped.
  const fill = (t: string, html: boolean) => applyConditions(t, values, html).replace(/{{\s*(\w+)\s*}}/g, (_, k: string) => { const v = values[k] ?? ""; return html && OWN.has(k) ? esc(v) : html ? v : v.replace(/<[^>]*>/g, " "); });
  const framed = frameEmailHtml(fill(body, true), { conferenceName, conferenceAcronym, title: opts.title ?? fill(subject, false) });
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${CSP}"><base target="_blank"><style>body{margin:0;background:#F8FAFC;font-family:Arial,Helvetica,sans-serif}${opts.soft ? "h2{font-weight:400}" : ""}</style></head><body>${framed}</body></html>`;
}

/** The subject with the sample values filled in. */
export const emailSubject = (subject: string, conferenceName: string, conferenceAcronym: string, preview?: PreviewCase): string => {
  const values = valuesFor(conferenceName, conferenceAcronym, preview);
  return applyConditions(subject, values, false).replace(/{{\s*(\w+)\s*}}/g, (_, k: string) => (values[k] ?? "").replace(/<[^>]*>/g, " "));
};
