/* Draws an equation with KaTeX. The library and its fonts are loaded only when a page has an equation to show. */

type Katex = typeof import("katex").default;
let library: Promise<Katex> | null = null;
export const loadKatex = (): Promise<Katex> => (library ??= Promise.all([import("katex"), import("katex/dist/katex.min.css")]).then(([m]) => m.default).catch((e: unknown) => { library = null; throw e; }));

/** An equation is written by a reviewer and read by others: no links, images or page styles (`trust`), and no sizes that would cover the page. */
const options = (display: boolean) => ({ displayMode: display, fleqn: true, trust: false, strict: "ignore", maxSize: 20, maxExpand: 500 }) as const;
/** The longest equation that is drawn (and accepted). */
export const MAX_TEX = 2000;

/** Draws `tex` inside `el`; an equation that can't be drawn is shown as its code. */
export async function drawEquation(el: HTMLElement, tex: string, display = false): Promise<void> {
  el.dataset.drawing = tex;
  let katex: Katex | null = null;
  try { katex = await loadKatex(); } catch { /* Shown as its code. */ }
  if (el.dataset.drawing !== tex) return; // Another equation was asked for meanwhile.
  try {
    if (!katex || tex.length > MAX_TEX) throw new Error("not drawn");
    katex.render(tex, el, options(display));
  } catch { el.textContent = tex; }
}

/** What is wrong with `tex`, or "" when it can be drawn. */
export function equationProblem(katex: Katex, tex: string): string {
  if (tex.length > MAX_TEX) return `The equation is too long (the limit is ${MAX_TEX.toLocaleString("en-US")} characters).`;
  try { katex.renderToString(tex, options(true)); return ""; } catch (e) {
    const detail = e instanceof Error ? e.message.replace(/^KaTeX parse error:\s*/, "").replace(/[\u0332]/g, "") : "";
    return `This isn't a complete equation yet. ${detail}`.trim();
  }
}
