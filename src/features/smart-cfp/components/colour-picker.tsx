"use client";

import { Check, Palette } from "lucide-react";
import type { TemplateId } from "../sample-data";
import { BACKGROUND_PRESETS, COLOUR_PRESETS, LOOK_BACKGROUND, LOOK_COLOUR, canChangeBackground, pageBackground, readableColour, softBackground } from "../templates";

/** The page colour: the look’s own colour, a ready-made one, or any colour from the colour picker. Light colours are darkened a
 *  little so white text on buttons stays readable; the organizer is told when that happens. */
export function ColourPicker({ value, background = null, look, onChange, dark = false }: {
  value: string | null;
  /** The organizer's page background: the colour is also kept readable on it. */
  background?: string | null;
  look: TemplateId;
  onChange: (hex: string | null) => void;
  dark?: boolean;
}) {
  const own = LOOK_COLOUR[look];
  const custom = value && !COLOUR_PRESETS.some((p) => p.hex === value.toLowerCase()) ? value : null;
  const onPage = background && canChangeBackground(look) ? pageBackground(background, look) : undefined;
  const fixed = readableColour(value ?? own, onPage);
  const ring = dark ? "ring-white" : "ring-ink";
  const dot = (hex: string, on: boolean) => `relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 ${dark ? "border-white/20" : "border-white"} shadow-[0_2px_6px_-2px_rgba(11,16,32,.4)] transition-transform hover:scale-110 ${on ? `ring-2 ring-offset-2 ${ring} ${dark ? "ring-offset-[#0b1020]" : "ring-offset-white"}` : ""}`;
  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center gap-2.5" role="radiogroup" aria-label="Page colour">
        <button type="button" role="radio" aria-checked={value === null} onClick={() => onChange(null)} title="The look’s own colour" className={`inline-flex h-9 items-center gap-2 rounded-full border px-3 text-[0.8125rem] font-semibold transition-colors ${value === null ? (dark ? "border-white bg-white text-[#0b1020]" : "border-ink bg-ink text-white") : dark ? "border-white/20 text-slate-200 hover:border-white/50" : "border-border-strong text-ink hover:border-ink"}`}>
          <span className="h-4 w-4 rounded-full border border-white/60" style={{ background: own }} /> Look’s colour
        </button>
        {COLOUR_PRESETS.map((p) => {
          const on = value?.toLowerCase() === p.hex;
          return (
            <button key={p.hex} type="button" role="radio" aria-checked={on} aria-label={p.name} title={p.name} onClick={() => onChange(p.hex)} className={dot(p.hex, on)} style={{ background: p.hex }}>
              {on && <Check size="1rem" className="text-white" aria-hidden="true" />}
            </button>
          );
        })}
        <label title="Pick any colour" className={`${dot(custom ?? "#fff", Boolean(custom))} cursor-pointer overflow-hidden`} style={{ background: custom ?? "conic-gradient(#ef4444, #f59e0b, #22c55e, #06b6d4, #6366f1, #d946ef, #ef4444)" }}>
          {custom ? <Check size="1rem" className="text-white" aria-hidden="true" /> : <Palette size="0.9375rem" className="text-white drop-shadow" aria-hidden="true" />}
          <span className="sr-only">Pick any colour</span>
          <input type="color" value={value ?? own} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0" />
        </label>
      </div>
      {fixed.darkened && (
        <span className={`flex items-center gap-2 text-[0.75rem] ${dark ? "text-slate-300" : "text-ink-soft"}`}>
          <span className="h-3.5 w-3.5 rounded-full" style={{ background: fixed.hex }} /> We used a slightly deeper shade so buttons and links stay easy to read.
        </span>
      )}
    </div>
  );
}

/** The page background: the look’s own, a ready-made light one, or any colour softened to a light tint. Text, borders and links are
 *  adjusted to it automatically; cards stay white. */
export function BackgroundPicker({ value, look, onChange, dark = false }: {
  value: string | null;
  look: TemplateId;
  onChange: (hex: string | null) => void;
  dark?: boolean;
}) {
  const quiet = dark ? "text-slate-300" : "text-ink-soft";
  if (!canChangeBackground(look)) return <span className={`text-[0.8125rem] ${quiet}`}>Tech Grid is dark by design, so it keeps its own background.</span>;
  const own = LOOK_BACKGROUND[look];
  const custom = value && !BACKGROUND_PRESETS.some((p) => p.hex === value.toLowerCase()) ? value : null;
  const used = value ? softBackground(value) : null;
  const dot = (on: boolean) => `relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border text-[#0b1020] transition-transform hover:scale-110 ${dark ? "border-white/20" : "border-border-strong"} ${on ? `ring-2 ring-offset-2 ${dark ? "ring-white ring-offset-[#0b1020]" : "ring-ink ring-offset-white"}` : ""}`;
  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center gap-2.5" role="radiogroup" aria-label="Page background">
        <button type="button" role="radio" aria-checked={value === null} onClick={() => onChange(null)} title="The look’s own background" className={`inline-flex h-9 items-center gap-2 rounded-full border px-3 text-[0.8125rem] font-semibold transition-colors ${value === null ? (dark ? "border-white bg-white text-[#0b1020]" : "border-ink bg-ink text-white") : dark ? "border-white/20 text-slate-200 hover:border-white/50" : "border-border-strong text-ink hover:border-ink"}`}>
          <span className="h-4 w-4 rounded-full border border-border-strong" style={{ background: own }} /> Look’s background
        </button>
        {BACKGROUND_PRESETS.map((p) => {
          const on = value?.toLowerCase() === p.hex;
          return (
            <button key={p.hex} type="button" role="radio" aria-checked={on} aria-label={p.name} title={p.name} onClick={() => onChange(p.hex)} className={dot(on)} style={{ background: p.hex }}>
              {on && <Check size="1rem" aria-hidden="true" />}
            </button>
          );
        })}
        <label title="Pick any colour" className={`${dot(Boolean(custom))} cursor-pointer overflow-hidden`} style={{ background: custom && used ? used.hex : "conic-gradient(#fecaca, #fde68a, #bbf7d0, #a5f3fc, #c7d2fe, #f5d0fe, #fecaca)" }}>
          {custom ? <Check size="1rem" aria-hidden="true" /> : <Palette size="0.9375rem" aria-hidden="true" />}
          <span className="sr-only">Pick any background colour</span>
          <input type="color" value={value ?? own} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0" />
        </label>
      </div>
      {used?.softened && (
        <span className={`flex items-center gap-2 text-[0.75rem] ${quiet}`}>
          <span className="h-3.5 w-3.5 rounded-full border border-border-strong" style={{ background: used.hex }} /> We used a light tint of your colour so text stays easy to read.
        </span>
      )}
    </div>
  );
}
