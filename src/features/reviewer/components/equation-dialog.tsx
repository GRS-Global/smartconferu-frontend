"use client";

import { Check, Sigma } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { equationProblem, loadKatex } from "../equation";
import { equationMark } from "../review-text";
import { Equation } from "./equation";

/* Writes an equation without knowing LaTeX: a button adds the shape (a fraction, a matrix) with □ where something is to be typed, and the result is
   drawn below. Someone who knows LaTeX types or pastes their code. */

const BOX = "□";
const matrix = (rows: number, cols: number, kind = "bmatrix") => `\\begin{${kind}} ${Array.from({ length: rows }, () => Array.from({ length: cols }, () => BOX).join(" & ")).join(" \\\\ ")} \\end{${kind}}`;
/** Name, the code it adds, and what its button shows when that isn't clear from the boxes. */
const SHAPES: Array<[string, Array<[string, string, string?]>]> = [
  ["Basic", [
    ["Fraction", "\\frac{□}{□}"], ["Power", "□^{□}"], ["Index", "□_{□}"], ["Index and power", "□_{□}^{□}"], ["Square root", "\\sqrt{□}"], ["Root", "\\sqrt[□]{□}"],
    ["Brackets", "\\left( □ \\right)"], ["Absolute value", "\\left| □ \\right|"], ["Norm", "\\left\\| □ \\right\\|"], ["Hat", "\\hat{□}", "\\hat{x}"], ["Bar", "\\bar{□}", "\\bar{x}"], ["Vector", "\\vec{□}", "\\vec{x}"], ["Bold letter", "\\mathbf{□}", "\\mathbf{B}"],
  ]],
  ["Sums, integrals and derivatives", [
    ["Sum", "\\sum_{□}^{□} □"], ["Product", "\\prod_{□}^{□} □"], ["Integral", "\\int_{□}^{□} □ \\, d□"], ["Limit", "\\lim_{□ \\to □} □"], ["Derivative", "\\frac{d□}{d□}"], ["Partial derivative", "\\frac{\\partial □}{\\partial □}"], ["Minimum over", "\\min_{□} □"], ["Maximum over", "\\max_{□} □"],
  ]],
  ["Matrices and cases", [
    ["Matrix with 2 rows and 2 columns", matrix(2, 2)], ["Matrix with 3 rows and 3 columns", matrix(3, 3)], ["Column vector", matrix(3, 1)], ["Row vector", matrix(1, 3)], ["Determinant", matrix(2, 2, "vmatrix")], ["Cases", "\\begin{cases} □ & \\text{if } □ \\\\ □ & \\text{otherwise} \\end{cases}"],
  ]],
];
const SIGNS: Array<[string, string]> = "α alpha,β beta,γ gamma,δ delta,ε varepsilon,θ theta,λ lambda,μ mu,π pi,ρ rho,σ sigma,τ tau,φ varphi,ω omega,Δ Delta,Σ Sigma,Ω Omega,× times,· cdot,± pm,≤ leq,≥ geq,≠ neq,≈ approx,∝ propto,∞ infty,∈ in,∀ forall,∃ exists,→ to,⇒ Rightarrow,∇ nabla,∂ partial,… dots".split(",").map((s) => s.split(" ") as [string, string]);

/** □ as KaTeX draws it. */
const drawn = (tex: string) => tex.replaceAll(BOX, "\\square ");
/** Code copied from a LaTeX file often comes with its marks. */
const bare = (tex: string) => tex.trim().replace(/^\$\$([\s\S]*)\$\$$|^\$([\s\S]*)\$$|^\\\[([\s\S]*)\\\]$|^\\\(([\s\S]*)\\\)$/, (_, a, b, c, d) => a ?? b ?? c ?? d ?? "").trim();
const KEY = "flex min-h-9 cursor-pointer items-center justify-center rounded-md border border-line bg-white px-2 py-1 text-ink hover:border-primary hover:bg-primary-soft hover:text-primary";

/** `initial` is the code of the equation that is changed, "" for a new one. `onInsert` gets the code with its marks (see ../review-text). */
export function EquationDialog({ initial, onInsert, onClose }: { initial: string; onInsert: (mark: string) => void; onClose: () => void }) {
  const field = useRef<HTMLTextAreaElement>(null);
  const [tex, setTex] = useState(initial);
  const [katex, setKatex] = useState<Awaited<ReturnType<typeof loadKatex>> | "failed" | null>(null);
  useEffect(() => {
    let here = true;
    loadKatex().then((k) => { if (here) setKatex(() => k); }).catch(() => { if (here) setKatex("failed"); });
    field.current?.focus();
    return () => { here = false; };
  }, []);

  const code = bare(tex).replace(/\s+/g, " ");
  const open = code.includes(BOX);
  const problem = !code || !katex ? "" : katex === "failed" ? "The equation tool couldn't be loaded. Check your connection, then close this and open it again." : equationProblem(katex, drawn(code)) || (equationMark(code) ? "" : "This isn't a complete equation yet.");
  const mark = katex && katex !== "failed" && !problem && !open ? equationMark(code) : null;

  /** Selects the next □ from `from` on (or the first one): typing replaces it. */
  const nextBox = (text: string, from: number): boolean => {
    const at = text.indexOf(BOX, from) >= 0 ? text.indexOf(BOX, from) : text.indexOf(BOX);
    if (at >= 0) field.current?.setSelectionRange(at, at + 1);
    return at >= 0;
  };
  const add = (piece: string) => {
    const el = field.current;
    if (!el) return;
    const start = el.selectionStart, picked = el.value.slice(start, el.selectionEnd);
    const text = picked && picked !== BOX ? piece.replace(BOX, () => picked) : piece;
    el.focus();
    // As if it was typed, so Ctrl+Z takes it back.
    document.execCommand("insertText", false, text);
    if (text.includes(BOX)) nextBox(el.value, start);
  };

  return (
    <Dialog open onClose={onClose} title={initial ? "Change the equation" : "Insert an equation"} description="Pick a shape and fill in the □ boxes, or type LaTeX code" icon={Sigma} size="xl">
      <div className="space-y-4">
        {SHAPES.map(([name, list]) => (
          <div key={name} role="group" aria-label={name}>
            <div className="mb-1 text-[0.6875rem] font-semibold text-ink-muted">{name}</div>
            <div className="flex flex-wrap gap-1">{list.map(([label, piece, sample]) => <button key={label} type="button" aria-label={label} title={label} onMouseDown={(e) => e.preventDefault()} onClick={() => add(piece)} className={`${KEY} min-w-10 text-xs`}><Equation tex={sample ?? drawn(piece)} className="pointer-events-none" /></button>)}</div>
          </div>
        ))}
        <div role="group" aria-label="Letters and signs">
          <div className="mb-1 text-[0.6875rem] font-semibold text-ink-muted">Letters and signs</div>
          <div className="flex flex-wrap gap-0.5">{SIGNS.map(([sign, name]) => <button key={name} type="button" aria-label={`Add ${sign}`} title={`\\${name}`} onMouseDown={(e) => e.preventDefault()} onClick={() => add(`\\${name} `)} className="flex h-8 w-8 cursor-pointer items-center justify-center rounded text-sm text-ink hover:bg-primary-soft hover:text-primary">{sign}</button>)}</div>
        </div>
        <div>
          <label htmlFor="equation-code" className="mb-1 block text-xs font-bold text-navy">Equation</label>
          <textarea ref={field} id="equation-code" rows={3} value={tex} spellCheck={false} autoCapitalize="off" autoComplete="off" onChange={(e) => setTex(e.target.value)} aria-describedby="equation-help" aria-invalid={Boolean(problem)}
            // Tab goes to the next □ while there is one; after that it leaves the field as usual.
            onKeyDown={(e) => { if (e.key === "Tab" && !e.shiftKey && nextBox(e.currentTarget.value, e.currentTarget.selectionEnd)) e.preventDefault(); }}
            placeholder="E = mc^2" className="w-full resize-y rounded-lg border-[1.5px] border-line px-3.5 py-2.5 font-mono text-sm text-ink outline-none focus:border-primary" />
          <p id="equation-help" className="mt-1 text-xs text-ink-muted">Press Tab to go to the next □. In a matrix, &amp; starts the next column and \\ the next row.</p>
        </div>
        <div>
          <div className="mb-1 text-xs font-bold text-navy">Preview</div>
          <div role="region" aria-label="Preview of the equation" className="flex min-h-20 items-center overflow-x-auto rounded-xl border border-line bg-canvas px-4 py-3 text-ink">
            {!code ? <span className="text-sm text-ink-faint">Your equation is shown here.</span> : problem ? <span role="status" className="text-sm font-medium text-danger-ink">{problem}</span> : <Equation tex={drawn(code)} display className="min-w-0 flex-1 text-lg" />}
          </div>
        </div>
      </div>
      <div className="mt-5 flex flex-wrap items-center justify-end gap-2 border-t border-line pt-4">
        {open && !problem && <span role="status" className="mr-auto text-xs font-medium text-ink-muted">Fill in every □ first, or delete the ones you don&apos;t need.</span>}
        <Button variant="outline" onClick={onClose}>Cancel</Button>
        <Button disabled={!mark} onClick={() => { if (mark) onInsert(mark); }}><Check size="0.9375rem" aria-hidden="true" /> {initial ? "Update equation" : "Insert equation"}</Button>
      </div>
    </Dialog>
  );
}
