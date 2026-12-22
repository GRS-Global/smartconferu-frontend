/* The looks an organizer can pick for their call's details page. Every look shows the same information; only the layout and the
   colours change, so switching never loses anything. */

import type { Attendance, TemplateId } from "./sample-data";

export interface TemplateInfo {
  id: TemplateId;
  name: string;
  blurb: string;
  bestFor: string;
}

export const TEMPLATES: TemplateInfo[] = [
  { id: "boarding", name: "Boarding Pass", blurb: "Navy and violet, with a boarding-pass ticket and a flip-board countdown.", bestFor: "Any international event" },
  { id: "spotlight", name: "City Spotlight", blurb: "A full-width photo of your venue city opens the page.", bestFor: "In-person and hybrid events" },
  { id: "classic", name: "Classic Academic", blurb: "Ivory paper, serif type and formal rules, like a journal.", bestFor: "Universities and societies" },
  { id: "tech", name: "Tech Grid", blurb: "A dark page with glowing grid lines and code-style labels.", bestFor: "Computer science, AI, engineering" },
  { id: "life", name: "Life Sciences", blurb: "Calm teal and white with soft, rounded shapes.", bestFor: "Medical and health events" },
  { id: "editorial", name: "Editorial", blurb: "A magazine layout: huge title, columns and lots of white space.", bestFor: "Social sciences and humanities" },
];

export function templateInfo(id: TemplateId): TemplateInfo {
  return TEMPLATES.find((t) => t.id === id) ?? TEMPLATES[0];
}

/** The look we suggest first, from the subject and the attendance mode. */
export function suggestTemplate(subject: string, mode: Attendance | string, hasPhoto: boolean): TemplateId {
  if (/Medical|Health|Life|Bio|Pharma|Nursing/i.test(subject)) return "life";
  if (/Social|Humanities|Arts|History|Literature/i.test(subject)) return "editorial";
  if (/Business|Economics|Law|Education|Management/i.test(subject)) return "classic";
  if (/Computer|Engineering|Technology|\bIT\b|AI|Data|Robot/i.test(subject)) return "tech";
  if (mode !== "Online" && hasPhoto) return "spotlight";
  return "boarding";
}
