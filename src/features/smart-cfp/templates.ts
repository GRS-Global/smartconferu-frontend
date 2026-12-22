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

/* ---------- the organizer's own colour ---------- */

/** Each look's own colour (used when the organizer keeps "Look's colour"). */
export const LOOK_COLOUR: Record<TemplateId, string> = {
  boarding: "#7c3aed", spotlight: "#7c3aed", classic: "#8b1e3f", tech: "#7c3aed", life: "#0f766e", editorial: "#c2410c",
};

/** Ready-made colours to pick from; any other colour comes from the colour picker. */
export const COLOUR_PRESETS: { name: string; hex: string }[] = [
  { name: "Violet", hex: "#7c3aed" }, { name: "Indigo", hex: "#4338ca" }, { name: "Royal blue", hex: "#1d4ed8" }, { name: "Sky", hex: "#0284c7" },
  { name: "Teal", hex: "#0f766e" }, { name: "Green", hex: "#15803d" }, { name: "Burgundy", hex: "#8b1e3f" }, { name: "Crimson", hex: "#be123c" },
  { name: "Orange", hex: "#c2410c" }, { name: "Gold", hex: "#a16207" }, { name: "Pink", hex: "#be185d" }, { name: "Slate", hex: "#334155" },
];

type Rgb = [number, number, number];
const toRgb = (hex: string): Rgb | null => {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const toHex = (c: Rgb) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const luminance = (c: Rgb) => {
  const [r, g, b] = c.map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const WHITE: Rgb = [255, 255, 255];
const BLACK: Rgb = [0, 0, 0];

/** The colour as it will be used: darkened just enough that white text on it stays easy to read (contrast 4.5 : 1). */
export function readableColour(hex: string): { hex: string; darkened: boolean } {
  const base = toRgb(hex);
  if (!base) return { hex: "#7c3aed", darkened: false };
  let c = base;
  let steps = 0;
  while (1.05 / (luminance(c) + 0.05) < 4.5 && steps < 40) { c = mix(base, BLACK, ++steps * 0.025); }
  return { hex: toHex(c), darkened: steps > 0 };
}

/** CSS variables that re-colour a look with the organizer's colour (every shade is worked out from the one colour). */
export function colourVars(hex: string | null | undefined, look: TemplateId): Record<string, string> {
  if (!hex || !toRgb(hex)) return {};
  const p = toRgb(readableColour(hex).hex) as Rgb;
  const dark = look === "tech";
  const page: Rgb = dark ? [7, 11, 22] : WHITE;
  return {
    "--primary": toHex(p),
    "--primary-hover": toHex(dark ? mix(p, WHITE, 0.15) : mix(p, BLACK, 0.18)),
    "--primary-soft": toHex(mix(p, page, dark ? 0.8 : 0.92)),
    "--primary-soft-hover": toHex(mix(p, page, dark ? 0.72 : 0.86)),
    "--primary-soft-border": toHex(mix(p, page, dark ? 0.55 : 0.72)),
    "--primary-light": toHex(mix(p, WHITE, 0.55)),
    "--primary-deep": toHex(mix(p, BLACK, 0.6)),
    "--primary-rgb": p.join(", "),
    "--gradient-header": `linear-gradient(135deg, ${toHex(mix(p, BLACK, 0.62))} 0%, ${toHex(p)} 100%)`,
  };
}
