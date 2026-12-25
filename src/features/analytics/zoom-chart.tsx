"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactElement } from "react";
import { ZoomIn, ZoomOut, RotateCcw, Move } from "lucide-react";
import { ResponsiveContainer } from "recharts";
import { CHART_COLORS } from "./chart-theme";

/* A chart you can zoom and pan. With many points (a 90-day curve, 40 bars) a line or bar gets thin and the labels run together, so the chart shows a WINDOW
   of the points and the chart itself is drawn from only those: fewer points are wider and clearer. The window is moved by
     - the + / - buttons (zoom in / out), Reset (the whole range again),
     - Ctrl (or Cmd) + mouse wheel, centred on the pointer,
     - dragging the chart sideways while zoomed in, or on a touch screen,
     - the range bar under the chart: drag the box to move it, drag its ends to resize it; it shows the whole series so you always see where you are.
   Below `minPoints` points nothing is added (a chart of 6 bars needs no zoom). The caller draws the chart from `view.data` inside the render function and
   uses `view.xInterval` for the x axis so the labels thin out with the number of points. */

export interface ZoomView<T> {
  /** The points inside the window: draw the chart from these. */
  data: T[];
  /** Index of the first / last visible point in the full list. */
  start: number;
  end: number;
  zoomed: boolean;
  /** Pass to the XAxis `interval`: how many labels to skip so they do not overlap. */
  xInterval: number;
  /** true when there are few enough points to show a dot on each. */
  dots: boolean;
}

const MIN_VISIBLE = 5;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

function xIntervalOf(count: number): number {
  if (count <= 14) return 0;
  return Math.ceil(count / 10) - 1;
}

export function ZoomChart<T extends object>({ data, height = 240, minPoints = 12, overviewKey, hint = true, children }: {
  data: T[];
  height?: number;
  minPoints?: number;
  /** A numeric key of the rows: drawn as the small outline inside the range bar. */
  overviewKey?: string;
  hint?: boolean;
  children: (view: ZoomView<T>) => ReactElement;
}) {
  const n = data.length;
  const enabled = n > minPoints;
  const [win, setWin] = useState<{ start: number; size: number } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; start: number } | null>(null);

  // The window is kept inside the data even when the data changes (a refresh with fewer points).
  const size = win ? clamp(win.size, Math.min(MIN_VISIBLE, n), n) : n;
  const start = win ? clamp(win.start, 0, n - size) : 0;
  const end = start + size - 1;
  const zoomed = enabled && size < n;

  const setRange = useCallback((s: number, sz: number) => {
    const nextSize = clamp(Math.round(sz), Math.min(MIN_VISIBLE, n), n);
    if (nextSize >= n) { setWin(null); return; }
    setWin({ start: clamp(Math.round(s), 0, n - nextSize), size: nextSize });
  }, [n]);

  /** Zoom by `factor` (< 1 in, > 1 out), keeping the point at `anchor` (0..1 across the chart) where it is. */
  const zoom = useCallback((factor: number, anchor = 0.5) => {
    const nextSize = clamp(Math.round(size * factor), Math.min(MIN_VISIBLE, n), n);
    const point = start + anchor * size;
    setRange(point - anchor * nextSize, nextSize);
  }, [size, start, n, setRange]);

  // Ctrl / Cmd + wheel zooms (a plain wheel still scrolls the page). Added by hand because React's wheel listener cannot cancel the scroll.
  useEffect(() => {
    const el = box.current;
    if (!el || !enabled) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoom(e.deltaY < 0 ? 0.8 : 1.25, clamp((e.clientX - r.left) / r.width, 0, 1));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [enabled, zoom]);

  const onDown = (e: ReactPointerEvent) => {
    if (!zoomed) return;
    drag.current = { x: e.clientX, start };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onMove = (e: ReactPointerEvent) => {
    const d = drag.current;
    const el = box.current;
    if (!d || !el) return;
    const per = el.getBoundingClientRect().width / size; // pixels per point
    setRange(d.start - (e.clientX - d.x) / per, size);
  };
  const onUp = () => { drag.current = null; };

  const view: ZoomView<T> = { data: enabled ? data.slice(start, end + 1) : data, start, end, zoomed, xInterval: xIntervalOf(enabled ? size : n), dots: (enabled ? size : n) <= 31 };

  if (!enabled) {
    return <div style={{ height }}><ResponsiveContainer width="100%" height="100%">{children(view)}</ResponsiveContainer></div>;
  }

  const btn = "w-7 h-7 rounded-lg flex items-center justify-center transition-colors hover:bg-[var(--canvas)] disabled:opacity-35 disabled:hover:bg-transparent cursor-pointer disabled:cursor-default";
  return (
    <div>
      <div className="flex items-center justify-between gap-2 mb-1.5 min-h-7">
        <span style={{ color: "var(--ink-faint)" }} className="text-[0.6875rem] font-medium inline-flex items-center gap-1.5">
          {zoomed ? <>Showing <b style={{ color: "var(--ink-muted)" }}>{start + 1}–{end + 1}</b> of {n}</> : <>All {n} points</>}
          {hint && <span className="hidden sm:inline-flex items-center gap-1 opacity-80" title="Ctrl + scroll to zoom, drag to move when zoomed in"><Move size="0.625rem" /> Ctrl + scroll to zoom</span>}
        </span>
        <div style={{ border: "1px solid var(--border)", color: "var(--ink-soft)" }} className="inline-flex items-center rounded-xl p-0.5 bg-white">
          <button className={btn} onClick={() => zoom(0.6)} disabled={size <= Math.min(MIN_VISIBLE, n)} aria-label="Zoom in" title="Zoom in"><ZoomIn size="0.875rem" /></button>
          <button className={btn} onClick={() => zoom(1 / 0.6)} disabled={!zoomed} aria-label="Zoom out" title="Zoom out"><ZoomOut size="0.875rem" /></button>
          <button className={btn} onClick={() => setWin(null)} disabled={!zoomed} aria-label="Show everything" title="Show everything"><RotateCcw size="0.8125rem" /></button>
        </div>
      </div>
      <div
        ref={box} style={{ height, touchAction: "pan-y", cursor: zoomed ? "grab" : "default" }}
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} className="select-none"
      >
        <ResponsiveContainer width="100%" height="100%">{children(view)}</ResponsiveContainer>
      </div>
      <RangeBar data={data} start={start} size={size} onChange={setRange} overviewKey={overviewKey} />
    </div>
  );
}

/** The bar under the chart: the whole series as a faint outline, the visible window as a box you can move or resize. */
function RangeBar<T extends object>({ data, start, size, onChange, overviewKey }: { data: T[]; start: number; size: number; onChange: (start: number, size: number) => void; overviewKey?: string }) {
  const track = useRef<HTMLDivElement>(null);
  const state = useRef<{ mode: "move" | "left" | "right"; x: number; start: number; size: number } | null>(null);
  const n = data.length;

  const begin = (e: ReactPointerEvent, mode: "move" | "left" | "right") => {
    e.stopPropagation();
    state.current = { mode, x: e.clientX, start, size };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const move = (e: ReactPointerEvent) => {
    const s = state.current;
    const el = track.current;
    if (!s || !el) return;
    const delta = ((e.clientX - s.x) / el.getBoundingClientRect().width) * n; // in points
    if (s.mode === "move") onChange(s.start + delta, s.size);
    else if (s.mode === "left") { const ns = clamp(s.start + delta, 0, s.start + s.size - MIN_VISIBLE); onChange(ns, s.start + s.size - ns); }
    else onChange(s.start, clamp(s.size + delta, MIN_VISIBLE, n - s.start));
  };
  const end = () => { state.current = null; };

  // The outline: the values scaled into a 100 x 24 box.
  const values = overviewKey ? data.map((d) => Number((d as Record<string, unknown>)[overviewKey]) || 0) : [];
  const max = Math.max(1, ...values);
  const points = values.map((v, i) => `${(i / Math.max(1, n - 1)) * 100},${24 - (v / max) * 22 - 1}`).join(" ");

  const handle = "absolute top-0 bottom-0 w-2.5 flex items-center justify-center cursor-ew-resize";
  return (
    <div ref={track} style={{ background: "var(--canvas)", border: "1px solid var(--border)" }} className="relative h-7 rounded-lg mt-2 overflow-hidden select-none" aria-label="Visible range">
      {points && (
        <svg viewBox="0 0 100 24" preserveAspectRatio="none" className="absolute inset-0 w-full h-full">
          <polyline points={points} fill="none" stroke={CHART_COLORS.axisText} strokeOpacity={0.55} strokeWidth={1.2} vectorEffect="non-scaling-stroke" />
        </svg>
      )}
      <div
        onPointerDown={(e) => begin(e, "move")} onPointerMove={move} onPointerUp={end} onPointerCancel={end}
        style={{ left: `${(start / n) * 100}%`, width: `${(size / n) * 100}%`, background: "rgba(124,58,237,0.14)", borderLeft: `2px solid ${CHART_COLORS.primary}`, borderRight: `2px solid ${CHART_COLORS.primary}`, touchAction: "none" }}
        className="absolute top-0 bottom-0 cursor-grab active:cursor-grabbing"
      >
        <span onPointerDown={(e) => begin(e, "left")} onPointerMove={move} onPointerUp={end} onPointerCancel={end} className={`${handle} -left-1.5`} aria-label="Move the start of the range"><i style={{ background: CHART_COLORS.primary }} className="w-0.5 h-3 rounded" /></span>
        <span onPointerDown={(e) => begin(e, "right")} onPointerMove={move} onPointerUp={end} onPointerCancel={end} className={`${handle} -right-1.5`} aria-label="Move the end of the range"><i style={{ background: CHART_COLORS.primary }} className="w-0.5 h-3 rounded" /></span>
      </div>
    </div>
  );
}
