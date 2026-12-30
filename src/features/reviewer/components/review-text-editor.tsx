"use client";

import { Bold, List, ListOrdered, Omega, Sigma } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { cleanHtml } from "@/components/ui/rich-text";
import { cn } from "@/lib/cn";
import { drawEquation } from "../equation";
import { type Line, type Run, blocksOf, equationMark, hasEquation, plainReviewText, runsOf, textOfRuns } from "../review-text";
import { EquationDialog } from "./equation-dialog";

/* The long answers of the review form: bold, bullets, numbered points, scientific symbols and equations. The reviewer sees the formatting as they type; what is
   kept is plain text with light marks (see ../review-text), so nothing that reads a review meets HTML. */

const SYMBOLS: Array<[string, string]> = [
  ["Greek", "α β γ δ ε ζ η θ κ λ μ ν ξ π ρ σ τ φ χ ψ ω Γ Δ Θ Λ Ξ Π Σ Φ Ψ Ω"],
  ["Maths", "± × ÷ · √ ∛ ∞ ∑ ∏ ∫ ∮ ∂ ∇ = ≠ ≈ ≡ ≤ ≥ ≪ ≫ ∝ ∠ ° ‰ ½ ⅓ ¼ ¾"],
  ["Sets and logic", "∈ ∉ ⊂ ⊆ ∪ ∩ ∅ ∀ ∃ ¬ ∧ ∨ ⇒ ⇔ → ← ↔ ↑ ↓ ℝ ℕ ℤ"],
  ["Powers and indices", "⁰ ¹ ² ³ ⁴ ⁵ ⁶ ⁷ ⁸ ⁹ ⁺ ⁻ ⁿ ₀ ₁ ₂ ₃ ₄ ₅ ₆ ₇ ₈ ₉ ₊ ₋ ₙ ᵢ ⱼ"],
];

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
/** An invisible character beside an equation, so the cursor can stand there. It is never kept. */
const STAND = "\u200b";
/** An equation in the box: one piece that is not typed in; a click (or Enter on it) opens it. It is drawn after it is shown (drawAll). */
const equationHtml = (tex: string) => { const t = esc(tex).replace(/"/g, "&quot;"); return `<span data-tex="${t}" contenteditable="false" role="button" tabindex="0" aria-label="Change the equation ${t}" class="mx-0.5 my-0.5 inline-block max-w-full cursor-pointer rounded px-0.5 hover:bg-primary-soft">${t}</span>`; };
const runsHtml = (runs: Run[]) => runs.map((r, i) => (r.tex ? `${i === 0 ? STAND : ""}${equationHtml(r.tex)}${i === runs.length - 1 ? STAND : ""}` : r.bold ? `<b>${esc(r.text)}</b>` : esc(r.text))).join("");
const drawAll = (box: HTMLElement) => box.querySelectorAll<HTMLElement>("[data-tex]").forEach((el) => { if (el.dataset.drawing !== el.dataset.tex) void drawEquation(el, el.dataset.tex!); });

/** Review text → what the editor shows. Everything typed is escaped. */
function toHtml(value: string): string {
  if (!value) return "";
  return blocksOf(value).map((lines: Line[]) => {
    if (lines[0].kind === "text") return lines.map((l) => `<div>${runsHtml(l.runs) || "<br>"}</div>`).join("");
    if (lines[0].kind === "bullet") return `<ul>${lines.map((l) => `<li>${runsHtml(l.runs)}</li>`).join("")}</ul>`;
    return `<ol>${lines.map((l) => `<li${l.kind === "number" ? ` value="${l.n}"` : ""}>${runsHtml(l.runs)}</li>`).join("")}</ol>`;
  }).join("");
}

const BLOCKS = new Set(["div", "p", "ul", "ol", "li", "h1", "h2", "h3", "h4", "h5", "h6", "blockquote", "pre"]);

/** What the editor shows → review text. Only words, line breaks, lists and bold are read; anything else is ignored. */
function toText(root: Node): string {
  const lines: string[] = [];
  let runs: Run[] = [];
  let mark = "";
  const push = () => { const t = textOfRuns(runs); lines.push(mark && t.trim() ? mark + t.trim() : t); runs = []; mark = ""; };
  const walk = (node: Node, bold: boolean) => {
    if (node.nodeType === Node.TEXT_NODE) {
      (node.textContent ?? "").replace(/\u200b/g, "").replace(/\u00a0/g, " ").split(/\r?\n/).forEach((t, i) => { if (i) push(); if (t) runs.push({ text: t, bold }); });
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const el = node as HTMLElement; const tag = el.tagName.toLowerCase();
    if (tag === "br") { push(); return; }
    if (el.dataset?.tex) { const eq = equationMark(el.dataset.tex); if (eq) runs.push({ text: eq, bold, tex: el.dataset.tex }); return; }
    const weight = el.style?.fontWeight;
    const b = weight === "normal" || weight === "400" ? false : bold || tag === "b" || tag === "strong" || weight === "bold" || Number(weight) >= 600;
    if (!BLOCKS.has(tag)) { el.childNodes.forEach((c) => walk(c, b)); return; }
    if (runs.length) push();
    if (tag === "ul" || tag === "ol") {
      let n = tag === "ol" ? (el as HTMLOListElement).start : 0;
      el.childNodes.forEach((c) => {
        if (tag === "ol" && c instanceof HTMLLIElement) { if (c.hasAttribute("value")) n = c.value; mark = `${n++}. `; }
        else if (c instanceof HTMLLIElement) mark = "• ";
        walk(c, b);
      });
      return;
    }
    const before = lines.length;
    el.childNodes.forEach((c) => walk(c, b));
    // An empty block is an empty line; an empty point of a list is nothing.
    if (runs.length || (lines.length === before && tag !== "li")) push();
    mark = "";
  };
  root.childNodes.forEach((c) => walk(c, false));
  if (runs.length) push();
  const text = lines.join("\n").replace(/\s+$/, "");
  return text.trim() ? text : "";
}

const textOfHtml = (html: string) => toText(new DOMParser().parseFromString(`<body>${html}</body>`, "text/html").body);
/** Copied HTML with its equations as text with marks: our own, and those of web pages that carry their LaTeX code (KaTeX, Wikipedia). */
function equationsAsText(html: string): string {
  if (!/data-tex|application\/x-tex/.test(html)) return html;
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, "text/html");
  const swap = (el: Element, tex: string) => { const mark = equationMark(tex); if (mark) el.replaceWith(mark); };
  doc.querySelectorAll<HTMLElement>("[data-tex]").forEach((el) => swap(el, el.dataset.tex!));
  doc.querySelectorAll('annotation[encoding="application/x-tex"]').forEach((a) => { const el = a.closest(".katex, .mwe-math-element") ?? a.closest("math"); if (el) swap(el, a.textContent ?? ""); });
  return doc.body.innerHTML;
}

function Tool({ label, disabled, pressed, onRun, children }: { label: string; disabled: boolean; pressed?: boolean; onRun: () => void; children: React.ReactNode }) {
  return <button type="button" aria-label={label} title={label} aria-expanded={pressed} disabled={disabled} onMouseDown={(e) => e.preventDefault()} onClick={onRun} className={cn("flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-md px-2 text-xs font-semibold text-ink hover:bg-primary-soft hover:text-primary disabled:cursor-not-allowed disabled:opacity-50", pressed && "bg-primary-soft text-primary")}>{children}</button>;
}

export function ReviewTextEditor({ id, value, onChange, label, required = false, placeholder, disabled = false }: { id?: string; value: string; onChange: (text: string) => void; label: string; required?: boolean; placeholder?: string; disabled?: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  // What the box holds now: a `value` that differs came from outside (Smart Assist, a draft that is continued) and is shown.
  const shown = useRef<string | null>(null);
  const [symbols, setSymbols] = useState(false);
  // The equation being written: its code ("" for a new one) and the place in the text it goes to.
  const [equation, setEquation] = useState<{ tex: string; place: Range } | null>(null);
  useEffect(() => {
    if (!box.current || shown.current === value) return;
    shown.current = value;
    box.current.innerHTML = toHtml(value);
    drawAll(box.current);
  }, [value]);
  useEffect(() => {
    if (!symbols) return undefined;
    const away = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) setSymbols(false); };
    document.addEventListener("mousedown", away);
    return () => document.removeEventListener("mousedown", away);
  }, [symbols]);

  const read = () => {
    if (!box.current) return;
    drawAll(box.current);
    const text = toText(box.current);
    if (text === shown.current) return;
    shown.current = text;
    onChange(text);
  };
  /** The cursor stays where it was; a box that wasn't used yet gets it at the end of its text. */
  const focus = () => {
    const el = box.current; const sel = window.getSelection();
    if (!el || !sel) return;
    const inside = sel.rangeCount > 0 && el.contains(sel.getRangeAt(0).commonAncestorContainer);
    el.focus();
    if (!inside) { sel.selectAllChildren(el); sel.collapseToEnd(); }
  };
  const run = (command: string, arg?: string) => { focus(); document.execCommand(command, false, arg); read(); };
  const openEquation = (el?: HTMLElement) => {
    if (disabled) return;
    setSymbols(false);
    focus();
    const place = document.createRange();
    if (el) place.selectNode(el); else place.setStart(box.current!, 0);
    const sel = window.getSelection();
    setEquation({ tex: el?.dataset.tex ?? "", place: el || !sel?.rangeCount ? place : sel.getRangeAt(0).cloneRange() });
  };
  /** The dialog is taken away first: while it is open, nothing behind it can have the cursor. */
  const closeEquation = (mark?: string) => {
    const at = equation?.place;
    flushSync(() => setEquation(null));
    const sel = window.getSelection();
    box.current?.focus();
    if (!at || !sel) return;
    sel.removeAllRanges(); sel.addRange(at);
    if (!mark) { sel.collapseToEnd(); return; }
    document.execCommand("insertHTML", false, equationHtml(runsOf(mark)[0].tex!) + STAND);
    read();
  };
  // The browser would copy the drawing of an equation, not its code.
  const copy = (e: React.ClipboardEvent<HTMLDivElement>) => {
    const sel = window.getSelection();
    if (!sel?.rangeCount || sel.isCollapsed) return;
    const part = sel.getRangeAt(0).cloneContents();
    if (!part.querySelector("[data-tex]")) return;
    const text = toText(part);
    e.preventDefault();
    e.clipboardData.setData("text/plain", plainReviewText(text));
    e.clipboardData.setData("text/html", text.includes("\n") ? toHtml(text) : runsHtml(runsOf(text)));
    if (e.type === "cut") { document.execCommand("delete"); read(); }
  };
  // Pasted text keeps its paragraphs, lists, bold and equations only: a web page or Word file brings fonts, tables and colours along.
  const paste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    e.preventDefault();
    const html = e.clipboardData.getData("text/html");
    const text = html ? textOfHtml(cleanHtml(equationsAsText(html), "strong")) : e.clipboardData.getData("text/plain").replace(/\r\n?/g, "\n");
    if (!text) return;
    if (text.includes("\n") || html || hasEquation(text)) document.execCommand("insertHTML", false, text.includes("\n") ? toHtml(text) : toHtml(text).replace(/^<div>|<\/div>$/g, ""));
    else document.execCommand("insertText", false, text);
    read();
  };

  return (
    <div ref={root} className={cn("rounded-lg border-[1.5px] border-line transition-colors focus-within:border-primary", disabled && "bg-canvas")} onKeyDown={(e) => { if (e.key === "Escape" && symbols) { e.stopPropagation(); setSymbols(false); } }}>
      <div role="toolbar" aria-label={`Formatting: ${label}`} className="flex flex-wrap items-center gap-0.5 rounded-t-lg border-b border-line bg-canvas px-1.5 py-1">
        <Tool label="Bold" disabled={disabled} onRun={() => run("bold")}><Bold size="0.9375rem" aria-hidden="true" /></Tool>
        <Tool label="Bulleted list" disabled={disabled} onRun={() => run("insertUnorderedList")}><List size="0.9375rem" aria-hidden="true" /></Tool>
        <Tool label="Numbered list" disabled={disabled} onRun={() => run("insertOrderedList")}><ListOrdered size="0.9375rem" aria-hidden="true" /></Tool>
        <span className="mx-1 h-4 w-px bg-line" aria-hidden="true" />
        <Tool label="Insert a symbol" disabled={disabled} pressed={symbols} onRun={() => setSymbols((v) => !v)}><Omega size="0.9375rem" aria-hidden="true" /> Symbols</Tool>
        <Tool label="Insert an equation" disabled={disabled} onRun={() => openEquation()}><Sigma size="0.9375rem" aria-hidden="true" /> Equation</Tool>
      </div>
      {symbols && !disabled && (
        <div className="max-h-56 space-y-2 overflow-y-auto border-b border-line bg-white px-3 py-2.5">
          {SYMBOLS.map(([name, list]) => (
            <div key={name} role="group" aria-label={name}>
              <div className="mb-0.5 text-[0.6875rem] font-semibold text-ink-muted">{name}</div>
              <div className="flex flex-wrap gap-0.5">{list.split(" ").map((s) => <button key={s} type="button" aria-label={`Insert ${s}`} onMouseDown={(e) => e.preventDefault()} onClick={() => run("insertText", s)} className="flex h-7 w-7 cursor-pointer items-center justify-center rounded text-sm text-ink hover:bg-primary-soft hover:text-primary">{s}</button>)}</div>
            </div>
          ))}
        </div>
      )}
      <div className="relative">
        {!value && placeholder && <div aria-hidden="true" className="pointer-events-none absolute left-3.5 top-2.5 text-sm leading-relaxed text-slate-400">{placeholder}</div>}
        <div ref={box} id={id} role="textbox" aria-multiline="true" aria-label={label} aria-required={required} aria-disabled={disabled} contentEditable={!disabled} suppressContentEditableWarning onInput={read} onPaste={paste} onCopy={copy} onCut={copy}
          onClick={(e) => { const el = (e.target as Element).closest<HTMLElement>("[data-tex]"); if (el) openEquation(el); }}
          onKeyDown={(e) => { const el = e.target as HTMLElement; if (el.dataset.tex && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); openEquation(el); } }}
          onDrop={(e) => e.preventDefault()} className="min-h-[11.25rem] resize-y overflow-y-auto whitespace-pre-wrap rounded-b-lg px-3.5 py-2.5 text-sm leading-relaxed text-ink !outline-none [overflow-wrap:anywhere] [&_ol]:list-decimal [&_ol]:pl-6 [&_ul]:list-disc [&_ul]:pl-5" />
      </div>
      {equation && <EquationDialog initial={equation.tex} onInsert={closeEquation} onClose={() => closeEquation()} />}
    </div>
  );
}
