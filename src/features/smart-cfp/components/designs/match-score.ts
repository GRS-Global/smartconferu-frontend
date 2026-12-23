import type { SmartCall } from "../../sample-data";

/* Matchmaker's matching: which of a call's own words (topics, tracks, title) are in the text. Runs in the browser; nothing is sent anywhere. */

/** Other ways people write the same thing. */
const ALSO: Record<string, string[]> = {
  nlp: ["natural language processing"], "large language models": ["llm", "language model"], "llm safety": ["llm", "language model", "ai safety"], iot: ["internet of things"],
  "machine learning": ["neural network"], "deep learning": ["neural network"], "embedded ml": ["tinyml", "on-device"], "medical imaging": ["radiology", "ct scan", "mri"], "computer vision": ["image recognition", "object detection"],
  "health informatics": ["electronic health record", "clinical data"], "digital health": ["telemedicine", "wearable"], robotics: ["robot"], education: ["classroom", "student", "teacher"], evaluation: ["benchmark"],
};
const DULL = new Set(["international", "conference", "symposium", "workshop", "congress", "world", "systems", "science", "sciences", "engineering", "technology", "computing", "large", "things"]);

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const finder = (word: string) => new RegExp(`(?<![a-z0-9])${esc(word)}(?:s|es)?(?![a-z0-9])`, "gi");

export interface Match { score: number; words: string[] }

/** A call's words with their weight: a topic counts most, a word of the title least. */
function wordsOf(c: SmartCall): Map<string, { name: string; weight: number }> {
  const m = new Map<string, { name: string; weight: number }>();
  const add = (w: string, weight: number) => { const k = w.toLowerCase(); if ((m.get(k)?.weight ?? 0) < weight) m.set(k, { name: w, weight }); };
  c.topics.forEach((t) => add(t, 3));
  c.tracks.forEach((t) => { add(t.name, 2); t.topics.forEach((x) => add(x, 2)); });
  c.title.split(/[^A-Za-z-]+/).filter((w) => w.length > 4 && !DULL.has(w.toLowerCase())).forEach((w) => add(w, 1));
  return m;
}

export function matchCall(call: SmartCall, text: string): Match {
  let score = 0;
  const words: string[] = [];
  for (const [key, { name, weight }] of wordsOf(call)) {
    if ([key, ...(ALSO[key] ?? [])].some((w) => finder(w).test(text))) { score += weight; words.push(name); }
  }
  return { score, words };
}

/** The text in parts, each with the calls (slugs) that are looking for it; none for ordinary words. */
export function markText(calls: SmartCall[], text: string): [string, string[]][] {
  const wanted = new Map<string, Set<string>>();
  calls.forEach((c) => wordsOf(c).forEach((_, key) => [key, ...(ALSO[key] ?? [])].forEach((w) => wanted.set(w, (wanted.get(w) ?? new Set()).add(c.slug)))));
  const spans: [number, number, string[]][] = [];
  wanted.forEach((slugs, w) => { for (const m of text.matchAll(finder(w))) spans.push([m.index, m.index + m[0].length, [...slugs]]); });
  // The longest one wins where several start together.
  spans.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
  const out: [string, string[]][] = [];
  let at = 0;
  for (const [s, e, slugs] of spans) {
    if (s < at) continue;
    if (s > at) out.push([text.slice(at, s), []]);
    out.push([text.slice(s, e), slugs]);
    at = e;
  }
  if (at < text.length) out.push([text.slice(at), []]);
  return out;
}
