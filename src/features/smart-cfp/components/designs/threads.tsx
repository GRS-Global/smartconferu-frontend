"use client";

import { Laptop, Lock } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PlaceName } from "@/features/smart-cfp/components/place-name";
import { callPhoto, daysLeft, type SmartCall } from "../../sample-data";
import { markText, type Match } from "./match-score";

/* Matchmaker's stage: the abstract on a sheet of paper, the closest calls beside it, and a thread from each word to every call that is looking
   for it. A word has the colour of the closest call that wants it. On phones the two stack and the colours do the work of the threads. */

export const THREADS = ["#ffe04a", "#7cf0c0", "#ffab91", "#93d3ff"];
const TEXT = "m-0 w-full whitespace-pre-wrap break-words px-7 py-6 text-[1.1875rem] leading-[1.7] sm:px-10 sm:py-6 sm:text-[1.3125rem]";

interface Line { id: string; d: string; color: string; x: number; y: number }

export function Threads({ calls, top, matches, text, sample, onText, onSample }: { calls: SmartCall[]; top: SmartCall[]; matches: Map<string, Match>; text: string; sample: boolean; onText: (t: string) => void; onSample: () => void }) {
  const stage = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const marks = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const [lines, setLines] = useState<Line[]>([]);
  const parts = useMemo(() => markText(calls, text), [calls, text]);
  const order = top.map((c) => c.slug).join(" ");

  const measure = useCallback(() => {
    const box = stage.current?.getBoundingClientRect(), paper = sheet.current?.getBoundingClientRect();
    if (!box || !paper || !marks.current) return;
    const out: Line[] = [];
    const slugs = order.split(" ").filter(Boolean);
    const words = [...marks.current.querySelectorAll("mark")].map((el) => ({ wants: (el.dataset.calls ?? "").split(" "), r: [...el.getClientRects()].at(-1)! }))
      .filter(({ r }) => r && r.top > paper.top && r.bottom < paper.bottom);
    slugs.forEach((slug, i) => {
      const card = stage.current?.querySelector(`[data-card="${slug}"]`)?.getBoundingClientRect();
      if (!card || card.left < paper.right) return; // stacked: no threads
      const mine = words.filter((w) => w.wants.includes(slug)).slice(0, 5);
      mine.forEach(({ r }, k) => {
        const x1 = r.right - box.left, y1 = r.bottom - box.top - 1, x2 = card.left - box.left, y2 = card.top - box.top + (card.height * (k + 1)) / (mine.length + 1);
        const edge = paper.right - box.left;
        // Along the line under the word to the edge of the paper, then a curve across.
        out.push({ id: `${slug}-${k}-${Math.round(x1)}-${Math.round(y1)}`, color: THREADS[i], x: x2, y: y2, d: `M${x1} ${y1} L${edge} ${y1} C${edge + (x2 - edge) * 0.55} ${y1} ${x2 - (x2 - edge) * 0.55} ${y2} ${x2} ${y2}` });
      });
    });
    setLines(out);
  }, [order]);

  useEffect(() => {
    const frame = requestAnimationFrame(measure);
    const ro = new ResizeObserver(measure);
    if (stage.current) ro.observe(stage.current);
    void document.fonts.ready.then(measure);
    return () => { cancelAnimationFrame(frame); ro.disconnect(); };
  }, [measure, parts]);

  const colorOf = (wants: string[]) => THREADS[top.findIndex((c) => wants.includes(c.slug))] ?? "#e4dcf5";
  return (
    <div ref={stage} className="relative grid grid-cols-1 items-stretch gap-x-[clamp(4.375rem,9vw,10.625rem)] gap-y-8 lg:grid-cols-[minmax(0,1.12fr)_minmax(0,1fr)]">
      <div ref={sheet} className="relative flex min-h-[36.875rem] sm:min-h-[28.75rem] flex-col rounded-[6px] outline-offset-4 outline-[#ffe04a] focus-within:outline-3">
        <span aria-hidden="true" className="absolute inset-0 rotate-[-2.2deg] rounded-[6px] bg-[#c9b6f5]" />
        <span aria-hidden="true" className="absolute inset-0 rotate-[1.3deg] rounded-[6px] bg-[#e8defc]" />
        <span aria-hidden="true" className="absolute inset-0 rounded-[6px] bg-white shadow-[0_40px_70px_-30px_rgba(10,0,40,.8)]" />
        <div className="relative z-[3] flex flex-wrap items-center justify-between gap-x-5 border-b-2 border-[#241046] px-7 py-2 font-sans text-[0.9375rem] text-[#241046] sm:mx-10 sm:px-0">
          <b>{sample ? "Sample abstract" : "Your abstract"}</b>
          {text
            ? <button type="button" onClick={() => { onText(""); area.current?.focus(); }} className="min-h-11 cursor-pointer font-bold underline underline-offset-4">{sample ? "Use my own" : "Clear"}</button>
            : <button type="button" onClick={onSample} className="min-h-11 cursor-pointer font-bold underline underline-offset-4">Show the sample</button>}
        </div>
        <div className="relative flex-1">
          <div ref={marks} aria-hidden="true" className={`${TEXT} pointer-events-none absolute inset-0 z-[2] overflow-hidden text-transparent`}>
            {parts.map(([t, wants], i) => (wants.length ? <mark key={i} data-calls={wants.join(" ")} className="rounded-[3px] text-transparent transition-colors duration-500" style={{ background: colorOf(wants) }}>{t}</mark> : t))}{"\n"}
          </div>
          <textarea
            ref={area} value={text} onChange={(e) => onText(e.target.value)} onScroll={(e) => { if (marks.current) marks.current.scrollTop = e.currentTarget.scrollTop; measure(); }}
            aria-label="Your abstract, title or keywords" placeholder="Paste your abstract here, or type a title and a few keywords"
            className={`${TEXT} absolute inset-0 z-[3] block h-full resize-none border-0 bg-transparent text-[#241046] !outline-none [scrollbar-width:none] placeholder:text-[#6d5c8e]`}
          />
        </div>
        <span className="relative z-[3] flex items-center gap-2 px-7 pb-4 font-sans text-[0.9375rem] text-[#55447a] sm:px-10"><Lock size="1rem" aria-hidden="true" />Stays in your browser. Nothing is uploaded.</span>
      </div>

      <svg aria-hidden="true" className="pointer-events-none absolute inset-0 z-[1] h-full w-full overflow-visible" fill="none">
        {lines.map((l) => <g key={l.id}><path d={l.d} pathLength={1} stroke={l.color} strokeWidth={2.5} strokeLinecap="round" className="sc-thread" /><circle cx={l.x} cy={l.y} r={5} fill={l.color} className="sc-thread-end" /></g>)}
      </svg>

      <ol aria-label="The closest calls" className="m-0 flex list-none flex-col justify-between gap-2.5 p-0">
        {top.map((c, i) => {
          const p = callPhoto(c), words = matches.get(c.slug)?.words ?? [], left = daysLeft(c.deadline);
          return (
            <li key={c.slug} data-card={c.slug} className="group relative flex min-h-[6.5rem] overflow-hidden rounded-[16px] bg-[#1c0a42] transition-colors hover:bg-[#2a1160]" style={words.length ? { boxShadow: `inset 5px 0 0 ${THREADS[i]}` } : undefined}>
              <span className="flex min-w-0 flex-1 flex-col justify-center gap-0.5 py-2.5 pl-6 pr-4">
                <Link href={`/smart-cfp/${c.slug}`} className="text-[1.25rem] font-medium leading-[1.15] text-white outline-none after:absolute after:inset-0 after:rounded-[16px] group-hover:underline group-hover:decoration-1 group-hover:underline-offset-4 focus-visible:after:outline-3 focus-visible:after:-outline-offset-3 focus-visible:after:outline-[#ffe04a] sm:text-[1.3125rem]">{c.title}</Link>
                {words.length > 0 && <span className="truncate font-sans text-[0.9375rem] font-semibold" style={{ color: THREADS[i] }}>{words.join(", ")}</span>}
                <span className="font-sans text-[0.9375rem] text-[#ddd0fb]"><PlaceName parts={[c.city]} country={c.country} empty="Online" />, {left === 0 ? "last day" : `${left} ${left === 1 ? "day" : "days"} left`}</span>
              </span>
              {p ? <span role="img" aria-label={p.landmark} title={p.credit ? `${p.landmark}, photo: ${p.credit}, ${p.license}` : p.landmark} className="w-[5.75rem] shrink-0 bg-cover bg-center sm:w-[9.375rem]" style={{ backgroundImage: `url("${p.src}")` }} />
                : <span className="flex w-[5.75rem] shrink-0 items-center justify-center bg-[#4b1fa8] sm:w-[9.375rem]"><Laptop size="2.75rem" strokeWidth={1.4} aria-hidden="true" /></span>}
            </li>
          );
        })}
        {top.length === 0 && <li className="font-sans text-lg leading-relaxed text-[#ece4ff]">None of the calls share a topic with this text yet. Add a few keywords, or browse every call below.</li>}
      </ol>
    </div>
  );
}
