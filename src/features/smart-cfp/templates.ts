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

const contrast = (a: Rgb, b: Rgb) => { const [x, y] = [luminance(a), luminance(b)]; return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

/** The colour as it will be used: darkened just enough that white text on it, and the colour as text on the page background, stay easy
 *  to read (contrast 4.5 : 1). */
export function readableColour(hex: string, background = "#ffffff"): { hex: string; darkened: boolean } {
  const base = toRgb(hex);
  const page = toRgb(background) ?? WHITE;
  if (!base) return { hex: "#7c3aed", darkened: false };
  let c = base;
  let steps = 0;
  while (Math.min(contrast(c, WHITE), contrast(c, page)) < 4.5 && steps < 40) { c = mix(base, BLACK, ++steps * 0.025).map(Math.round) as Rgb; }
  return { hex: toHex(c), darkened: steps > 0 };
}

/* ---------- the organizer's own background ---------- */

/** Each look's own page background (used when the organizer keeps "Look's background"). */
export const LOOK_BACKGROUND: Record<TemplateId, string> = {
  boarding: "#f8fafc", spotlight: "#f8fafc", classic: "#faf7f0", tech: "#070b16", life: "#f3faf8", editorial: "#ffffff",
};

/** Ready-made light backgrounds; any other colour is softened to a light tint. */
export const BACKGROUND_PRESETS: { name: string; hex: string }[] = [
  { name: "White", hex: "#ffffff" }, { name: "Ivory", hex: "#faf7f0" }, { name: "Sand", hex: "#f7f1e5" }, { name: "Pale blue", hex: "#eaf2ff" },
  { name: "Mint", hex: "#e8f6ef" }, { name: "Lavender", hex: "#f1edfd" }, { name: "Blush", hex: "#fdeef0" }, { name: "Light grey", hex: "#f1f3f6" },
];

/** Tech Grid is dark by design, so it keeps its own background. */
export const canChangeBackground = (look: TemplateId) => look !== "tech";

/** The background as it will be used: mixed with white until it is a light tint that dark text reads well on. */
export function softBackground(hex: string): { hex: string; softened: boolean } {
  const base = toRgb(hex);
  if (!base) return { hex: "#ffffff", softened: false };
  let c = base;
  let steps = 0;
  while ((Math.min(...c) < 224 || luminance(c) < 0.8) && steps < 40) { c = mix(base, WHITE, ++steps * 0.025).map(Math.round) as Rgb; }
  return { hex: toHex(c), softened: steps > 0 };
}

/** The background a page really gets: the organizer's (softened), or the look's own. */
export function pageBackground(background: string | null | undefined, look: TemplateId): string {
  return background && toRgb(background) && canChangeBackground(look) ? softBackground(background).hex : LOOK_BACKGROUND[look];
}

/** The look's quieter text colours, deepened when the chosen background needs it. */
const LOOK_INKS: Record<TemplateId, { soft: string; faint: string }> = {
  boarding: { soft: "#475569", faint: "#5f6f86" }, spotlight: { soft: "#475569", faint: "#5f6f86" }, classic: { soft: "#4a4f5e", faint: "#5d6170" },
  tech: { soft: "#a7b3c8", faint: "#8a96ad" }, life: { soft: "#3f5d5b", faint: "#506e6b" }, editorial: { soft: "#4b4b4b", faint: "#5e5e5e" },
};

/** All CSS variables for the organizer's choices: the background with text and borders that suit it, then the page colour. Cards stay
 *  white and the dark or photo banners are not touched. */
export function pageVars(accent: string | null | undefined, background: string | null | undefined, look: TemplateId): Record<string, string> {
  if (!background || !toRgb(background) || !canChangeBackground(look)) return colourVars(accent, look);
  const page = pageBackground(background, look);
  const bg = toRgb(page) as Rgb;
  const own = readableColour(LOOK_COLOUR[look], page);
  return {
    "--canvas": page,
    "--border": toHex(mix(bg, BLACK, 0.09)),
    "--border-strong": toHex(mix(bg, BLACK, 0.2)),
    "--ink-soft": readableColour(LOOK_INKS[look].soft, page).hex,
    "--ink-faint": readableColour(LOOK_INKS[look].faint, page).hex,
    "--page-light": toHex(mix(bg, WHITE, 0.5)), // the ticket stub, and the top of the Classic and Life Sciences banners
    "--page-glow": "rgba(255, 255, 255, .35)", // the Life Sciences banner's soft lights
    // the look's own colour, only when it has to be deeper on this background
    ...(own.darkened ? { "--primary": own.hex, "--primary-hover": toHex(mix(toRgb(own.hex) as Rgb, BLACK, 0.18)) } : {}),
    ...colourVars(accent, look, page),
  };
}

/** CSS variables that re-colour a look with the organizer's colour (every shade is worked out from the one colour). */
function colourVars(hex: string | null | undefined, look: TemplateId, background?: string): Record<string, string> {
  if (!hex || !toRgb(hex)) return {};
  const p = toRgb(readableColour(hex, background).hex) as Rgb;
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
