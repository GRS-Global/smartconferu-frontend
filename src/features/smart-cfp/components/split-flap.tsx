"use client";

import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "./motion";

/* Airport-style split-flap letters. When `text` changes, every tile riffles through a few random letters and lands on the new one,
   left to right, each flip a small 3D leaf falling over the tile's hinge. Screen readers get the plain text once (the tiles are hidden
   from them). With "reduce motion" the new text just appears. */

const RIFFLE = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

function pad(text: string, length: number): string[] {
  return text.toUpperCase().padEnd(length, " ").slice(0, length).split("");
}

interface Board { chars: string[]; prev: string[]; ticks: number[] }

export function SplitFlap({ text, length, tone = "light", size = "md", className = "", fromBlank = true }: {
  text: string;
  length: number;
  tone?: "light" | "amber" | "green" | "red" | "violet";
  size?: "sm" | "md" | "lg" | "inherit";
  className?: string;
  /** Start on blank tiles and flip in (default), else start on the text. */
  fromBlank?: boolean;
}) {
  const reduce = useReducedMotion();
  const [board, setBoard] = useState<Board>(() => ({ chars: pad(fromBlank ? "" : text, length), prev: pad("", length), ticks: Array<number>(length).fill(0) }));
  const shown = useRef(board.chars);

  useEffect(() => {
    if (reduce) return undefined;
    const target = pad(text, length);
    // How many riffles each tile does before it lands: none when it already shows the right letter, more further right.
    const steps = target.map((c, i) => (shown.current[i] === c ? 0 : 2 + (i % 4) + Math.floor(Math.random() * 3)));
    if (steps.every((s) => s === 0)) return undefined;
    const timer = setInterval(() => {
      const before = shown.current;
      const next = before.slice();
      const bumped = new Set<number>();
      steps.forEach((s, i) => {
        if (s <= 0) return;
        steps[i] = s - 1;
        next[i] = steps[i] === 0 ? target[i] : RIFFLE[Math.floor(Math.random() * RIFFLE.length)];
        bumped.add(i);
      });
      shown.current = next;
      setBoard((b) => ({ chars: next, prev: before, ticks: b.ticks.map((n, i) => (bumped.has(i) ? n + 1 : n)) }));
      if (steps.every((s) => s <= 0)) clearInterval(timer);
    }, 70);
    return () => clearInterval(timer);
  }, [text, length, reduce]);

  const chars = reduce ? pad(text, length) : board.chars;
  return (
    <span className={`sf sf-${size} sf-${tone} ${className}`}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" className="sf-row">
        {chars.map((c, i) => (
          <span key={i} className="sf-cell">
            <span className="sf-half sf-top"><span>{c}</span></span>
            <span className="sf-half sf-bot"><span>{c}</span></span>
            {!reduce && board.ticks[i] > 0 && <span key={board.ticks[i]} className="sf-half sf-top sf-leaf"><span>{board.prev[i] ?? " "}</span></span>}
          </span>
        ))}
      </span>
    </span>
  );
}
