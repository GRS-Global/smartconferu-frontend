import { type Run, blocksOf } from "../review-text";
import { Equation } from "./equation";

/** One line. An equation alone on its line is drawn large. */
function Runs({ runs }: { runs: Run[] }) {
  const alone = runs.filter((r) => r.text.trim()).length === 1;
  return <>{runs.map((r, i) => (r.tex ? <Equation key={i} tex={r.tex} display={alone} /> : r.bold ? <strong key={i}>{r.text}</strong> : r.text))}</>;
}

/** A review's text as others read it: paragraphs, bullets, numbered points, bold and equations (see ../review-text). Its words are drawn as text, never as HTML. */
export function ReviewText({ value, className = "" }: { value: string; className?: string }) {
  return (
    // An equation wider than the page scrolls here.
    <div className={`overflow-x-auto overflow-y-hidden whitespace-pre-wrap [overflow-wrap:anywhere] ${className}`}>
      {blocksOf(value.trim()).map((lines, i) => {
        if (lines[0].kind === "bullet") return <ul key={i} className="my-1 list-disc space-y-0.5 pl-5">{lines.map((l, k) => <li key={k}><Runs runs={l.runs} /></li>)}</ul>;
        if (lines[0].kind === "number") return <ol key={i} className="my-1 list-decimal space-y-0.5 pl-6">{lines.map((l, k) => <li key={k} value={l.kind === "number" ? l.n : undefined}><Runs runs={l.runs} /></li>)}</ol>;
        return <div key={i}>{lines.map((l, k) => <div key={k} className="min-h-[1lh]"><Runs runs={l.runs} /></div>)}</div>;
      })}
    </div>
  );
}
