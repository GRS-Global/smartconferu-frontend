/* The formatting of a review's text. It is stored as plain text with light marks, so everything that reads a review (the list, the Excel export,
   emails, Smart Assist) still gets text and no HTML is ever stored: "• " starts a bullet, "1. " a numbered point, **two stars** make bold, and an
   equation is its LaTeX code between \( and \), the usual LaTeX marks. Reviews written before this are plain text and read the same. */

/** A piece of a line. An equation has `tex`, its code; its `text` is that code with the marks. */
export interface Run { text: string; bold: boolean; tex?: string }
export type Line = { kind: "text" | "bullet"; runs: Run[] } | { kind: "number"; n: number; runs: Run[] };

/** Bold needs its stars around whole words, so "x**2 + y**2" stays as it was typed. */
const BOLD = /(?<![\p{L}\p{N}_*])\*\*(?=[^\s*])([^\n]*?[^\s*])\*\*(?![\p{L}\p{N}_*])/gu;
/** An equation is on one line. A "\\" inside it (the next row of a matrix) is read as a pair, so "\\)" doesn't end it. */
const EQUATION = /(?<!\\)\\\((?:[^\\\n]|\\[^()\n])+?\\\)/g;
/** Stands for one equation while the bold marks are read, so stars inside an equation are never bold. */
const HOLE = "\u0001";

/** The text with its equations taken out (each is one HOLE), and those equations in order. */
function takeEquations(text: string): { text: string; found: string[] } {
  const found: string[] = [];
  return { text: text.replaceAll(HOLE, "").replace(EQUATION, (m) => { found.push(m); return HOLE; }), found };
}
const codeOf = (mark: string) => mark.slice(2, -2).trim();

/** LaTeX code with its marks, as it is kept in a review; null when it can't be kept (it is empty, or would end too early). */
export function equationMark(tex: string): string | null {
  const mark = `\\(${tex.replace(/\s+/g, " ").trim()}\\)`;
  const all = mark.match(EQUATION);
  return all?.length === 1 && all[0] === mark && codeOf(mark) ? mark : null;
}
export const hasEquation = (text: string): boolean => text.search(EQUATION) >= 0;

function boldRuns(text: string): Run[] {
  const out: Run[] = [];
  let at = 0;
  for (const m of text.matchAll(BOLD)) {
    if (m.index > at) out.push({ text: text.slice(at, m.index), bold: false });
    out.push({ text: m[1], bold: true });
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push({ text: text.slice(at), bold: false });
  return out;
}

export function runsOf(line: string): Run[] {
  const { text, found } = takeEquations(line);
  let next = 0;
  return boldRuns(text).flatMap((r) => r.text.split(/(\u0001)/).filter(Boolean).map((t): Run => {
    if (t !== HOLE) return { text: t, bold: r.bold };
    const mark = found[next++];
    return { text: mark, bold: r.bold, tex: codeOf(mark) };
  }));
}

export function linesOf(value: string): Line[] {
  return (value ?? "").replace(/\r\n?/g, "\n").split("\n").map((l): Line => {
    const bullet = /^\s*[•*-]\s+(\S.*)$/.exec(l);
    if (bullet) return { kind: "bullet", runs: runsOf(bullet[1]) };
    const number = /^\s*(\d{1,3})[.)]\s+(\S.*)$/.exec(l);
    if (number) return { kind: "number", n: Number(number[1]), runs: runsOf(number[2]) };
    return { kind: "text", runs: runsOf(l) };
  });
}

/** Neighbouring lines of one kind: a list is drawn as one list. */
export function blocksOf(value: string): Line[][] {
  const out: Line[][] = [];
  for (const l of linesOf(value)) {
    const last = out[out.length - 1];
    if (last && last[0].kind === l.kind) last.push(l); else out.push([l]);
  }
  return out;
}

const withoutBold = (text: string) => text.replace(BOLD, "$1");

/** The text without its marks, for a place that shows plain text (the Excel export). An equation stays as its LaTeX code. */
export function plainReviewText(value: string): string {
  const { text, found } = takeEquations(value ?? "");
  let next = 0;
  return withoutBold(text).replaceAll(HOLE, () => codeOf(found[next++]));
}

/** One line of runs back to text. Bold that starts or ends inside a word can't be marked, and is kept as plain text. */
export function textOfRuns(runs: Run[]): string {
  const merged: Run[] = [];
  const found: string[] = [];
  for (const run of runs) {
    if (!run.text) continue;
    if (run.tex) found.push(run.text);
    const text = run.tex ? HOLE : run.text;
    const last = merged[merged.length - 1];
    if (last && last.bold === run.bold) last.text += text; else merged.push({ text, bold: run.bold });
  }
  let out = "";
  merged.forEach((r, i) => {
    const [, lead, core, tail] = /^(\s*)([\s\S]*?)(\s*)$/.exec(r.text)!;
    const marked = `**${core}**`;
    const next = tail || (merged[i + 1]?.text ?? "");
    const whole = !/[\p{L}\p{N}_*]$/u.test(out + lead) && !/^[\p{L}\p{N}_*]/u.test(next);
    const good = r.bold && core !== "" && whole && withoutBold(marked) === core;
    out += lead + (good ? marked : core) + tail;
  });
  let next = 0;
  return out.replaceAll(HOLE, () => found[next++]);
}
