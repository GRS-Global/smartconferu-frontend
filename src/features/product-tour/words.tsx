"use client";
import { useReveal } from "./use-reveal";

/** Headline text that slides up word by word when it scrolls into view. */
export function Words({ text, gradient = false, italic = false, delay = 0 }: { text: string; gradient?: boolean; italic?: boolean; delay?: number }) {
  const [ref, seen] = useReveal<HTMLSpanElement>(0.3);
  const words = text.split(" ");
  return (
    <span ref={ref} className={`wr ${seen ? "in" : ""}`} aria-label={text} style={italic ? { fontStyle: "italic" } : undefined}>
      {words.map((w, i) => (
        <span key={i} aria-hidden="true"><i className={gradient ? "grad-text" : undefined} style={{ "--w": i + delay } as React.CSSProperties}>{w}</i>{i < words.length - 1 && <span className="sp" />}</span>
      ))}
    </span>
  );
}
