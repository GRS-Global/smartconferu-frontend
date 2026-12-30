/* What changed between a review and its polished version, word by word. */

export interface Piece { text: string; changed: boolean }

/** An equation (see ./review-text) counts as one word. */
const WORD = /(?<!\\)\\\((?:[^\\\n]|\\[^()\n])+?\\\)|[\p{L}\p{N}]+(?:['’.,-][\p{L}\p{N}]+)*|[^\s]/gu;
interface Token { word: string; /** The spaces before the word. */ gap: string }
function tokens(text: string): { list: Token[]; rest: string } {
  const list: Token[] = [];
  let at = 0;
  for (const m of text.matchAll(WORD)) { list.push({ word: m[0], gap: text.slice(at, m.index) }); at = m.index + m[0].length; }
  return { list, rest: text.slice(at) };
}

function pieces({ list, rest }: { list: Token[]; rest: string }, kept: boolean[]): Piece[] {
  const out: Piece[] = [];
  const add = (text: string, changed: boolean) => {
    if (!text) return;
    const last = out[out.length - 1];
    if (last && last.changed === changed) last.text += text; else out.push({ text, changed });
  };
  // The space between two changed words belongs to the change; any other space does not.
  list.forEach((t, i) => { add(t.gap, i > 0 && !kept[i] && !kept[i - 1] && !t.gap.includes("\n")); add(t.word, !kept[i]); });
  add(rest, false);
  return out;
}

/** The most word pairs compared (two texts of about 4,000 words); longer ones are shown without marks. */
const MAX_CELLS = 16_000_000;

/** `before` with the words that are gone marked, `after` with the new ones marked; null when the texts are too long to compare. */
export function wordDiff(before: string, after: string): { before: Piece[]; after: Piece[] } | null {
  const a = tokens(before), b = tokens(after);
  const n = a.list.length, m = b.list.length;
  const keptA = new Array<boolean>(n).fill(false), keptB = new Array<boolean>(m).fill(false);
  let start = 0, endA = n, endB = m;
  while (start < n && start < m && a.list[start].word === b.list[start].word) { keptA[start] = keptB[start] = true; start++; }
  while (endA > start && endB > start && a.list[endA - 1].word === b.list[endB - 1].word) { keptA[--endA] = true; keptB[--endB] = true; }
  const w = endB - start + 1, h = endA - start + 1;
  if (w * h > MAX_CELLS) return null;
  // Longest common run of words, filled from the end.
  const best = new Uint16Array(w * h);
  for (let i = h - 2; i >= 0; i--) for (let j = w - 2; j >= 0; j--) {
    best[i * w + j] = a.list[start + i].word === b.list[start + j].word ? best[(i + 1) * w + j + 1] + 1 : Math.max(best[(i + 1) * w + j], best[i * w + j + 1]);
  }
  for (let i = 0, j = 0; i < h - 1 && j < w - 1;) {
    if (a.list[start + i].word === b.list[start + j].word) { keptA[start + i] = keptB[start + j] = true; i++; j++; }
    else if (best[(i + 1) * w + j] >= best[i * w + j + 1]) i++; else j++;
  }
  return { before: pieces(a, keptA), after: pieces(b, keptB) };
}
