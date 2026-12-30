"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/cn";
import { drawEquation } from "../equation";

/** An equation, drawn. `display` is the large form, for an equation on a line of its own; a wide one scrolls inside its box. */
export function Equation({ tex, display = false, className }: { tex: string; display?: boolean; className?: string }) {
  const el = useRef<HTMLSpanElement>(null);
  useEffect(() => { if (el.current) void drawEquation(el.current, tex, display); }, [tex, display]);
  return <span key={tex} ref={el} className={cn(display && "block overflow-x-auto overflow-y-hidden py-1 [&_.katex-display]:my-0 [&_.katex-display>.katex]:!pl-0", className)}>{tex}</span>;
}
