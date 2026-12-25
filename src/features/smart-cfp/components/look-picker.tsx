"use client";

import { Check, Eye, ImageOff, Sparkles, Upload, X } from "lucide-react";
import { useEffect, useRef, type CSSProperties } from "react";
import type { PlacePhoto, SmartCall, TemplateId } from "../sample-data";
import { TEMPLATES, pageVars, templateInfo } from "../templates";
import { CfpDetailView } from "./cfp-detail-page";
import { BackgroundPicker, ColourPicker } from "./colour-picker";

/* Post a CFP — "Choose a look": the venue photo and the page look, with a full preview of the real details page built from what the
   organizer has typed so far. */

const photoBg = (p: PlacePhoto | null): CSSProperties => (p ? { backgroundImage: `url("${p.src}")` } : {});

/** A small drawing of each look (no screenshots, so it follows the organizer's photo). */
export function TemplateThumb({ id, photo }: { id: TemplateId; photo: PlacePhoto | null }) {
  if (id === "tech") {
    return (
      <div aria-hidden="true" className="tg-hero relative h-full w-full overflow-hidden">
        <div className="tg-grid absolute inset-0" />
        <div className="absolute left-3 top-4 flex w-[44%] flex-col gap-1.5">
          <span className="h-1.5 w-12 rounded bg-cyan-300/80" /><span className="h-2.5 w-full rounded bg-gradient-to-r from-white to-cyan-200" /><span className="h-2.5 w-4/5 rounded bg-gradient-to-r from-white to-violet-200" />
          <span className="mt-1 h-3 w-12 rounded bg-primary" />
        </div>
        <div className="tg-card absolute right-3 top-4 flex w-[42%] flex-col gap-1.5 rounded-md p-2">
          <span className="flex gap-1"><span className="h-1.5 w-1.5 rounded-full bg-rose-400" /><span className="h-1.5 w-1.5 rounded-full bg-amber-400" /><span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /></span>
          <span className="h-1 w-4/5 rounded bg-violet-300/70" /><span className="h-1 w-3/5 rounded bg-cyan-200/70" /><span className="h-1 w-2/3 rounded bg-amber-300/70" /><span className="h-1 w-1/2 rounded bg-cyan-200/70" />
        </div>
      </div>
    );
  }
  if (id === "life") {
    return (
      <div aria-hidden="true" className="relative h-full w-full overflow-hidden bg-gradient-to-b from-[var(--page-light,#e3f5f1)] to-canvas">
        <span className="absolute -right-8 -top-10 h-28 w-28 rounded-full bg-teal-300/30" />
        <div className="absolute left-3 top-5 flex w-[46%] flex-col gap-1.5">
          <span className="h-2 w-14 rounded-full bg-white shadow-sm" /><span className="h-2.5 w-full rounded bg-[#10302f]" /><span className="h-2.5 w-3/4 rounded bg-[#10302f]" />
          <span className="mt-1 h-3 w-12 rounded-full bg-primary" />
        </div>
        <div className={`absolute right-4 top-3 h-[84%] w-[30%] rounded-t-full rounded-b-lg border-[3px] border-white bg-cover bg-center shadow-md ${photo ? "" : "bg-gradient-to-b from-teal-200 to-teal-700"}`} style={photoBg(photo)} />
        <span className="absolute right-[30%] top-6 flex h-7 w-7 items-center justify-center rounded-full bg-white text-[0.5625rem] font-extrabold text-primary shadow">25</span>
      </div>
    );
  }
  if (id === "editorial") {
    return (
      <div aria-hidden="true" className="flex h-full w-full flex-col gap-1.5 bg-canvas px-3 pt-2.5">
        <span className="h-[0.1875rem] w-full bg-[#111]" />
        <div className="flex gap-2">
          <div className="flex flex-1 flex-col gap-1">
            <span className="h-3.5 w-full bg-[#111]" /><span className="h-3.5 w-4/5 bg-[#111]" />
            <span className="mt-0.5 h-1 w-3/4 border-l-2 border-primary bg-slate-200" />
          </div>
          <div className="flex w-[30%] flex-col gap-1 border-t-2 border-[#111] pt-1">
            <span className="h-1 w-full bg-slate-300" /><span className="h-3 w-6 bg-primary" /><span className="h-1 w-full bg-slate-300" />
          </div>
        </div>
        <span className="mt-auto h-6 w-full bg-cover bg-center grayscale" style={photoBg(photo)} />
      </div>
    );
  }
  if (id === "spotlight") {
    return (
      <div aria-hidden="true" className={`relative h-full w-full overflow-hidden bg-cover bg-center ${photo ? "" : "sc-night"}`} style={photoBg(photo)}>
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(11,16,32,.25)_0%,rgba(11,16,32,.9)_100%)]" />
        <div className="absolute bottom-3 left-3 flex w-[55%] flex-col gap-1.5">
          <span className="h-1 w-10 rounded bg-white/70" /><span className="h-2.5 w-full rounded bg-white" /><span className="h-2.5 w-3/4 rounded bg-white" />
          <span className="mt-1 h-3 w-14 rounded bg-primary" />
        </div>
        <div className="absolute bottom-3 right-3 h-12 w-[28%] rounded-md border border-white/30 bg-white/15 backdrop-blur" />
      </div>
    );
  }
  if (id === "classic") {
    return (
      <div aria-hidden="true" className="flex h-full w-full flex-col items-center gap-1.5 bg-canvas px-4 pt-3">
        <span className="h-1 w-12 rounded bg-primary/60" />
        <span className="mt-0.5 h-5 w-5 rounded-full border-2 border-double border-primary" />
        <span className="h-2 w-4/5 rounded bg-[#1b2338]" /><span className="h-2 w-3/5 rounded bg-[#1b2338]" />
        <span className="mt-1 grid h-4 w-full grid-cols-3 border-y-2 border-double border-[#cfc5ae]"><span /><span className="border-x border-[#e6dfcf]" /><span /></span>
        <span className="h-2.5 w-12 rounded-sm bg-primary" />
        <span className="mt-auto h-4 w-full rounded-t-sm bg-cover bg-center opacity-90" style={photoBg(photo)} />
      </div>
    );
  }
  return (
    <div aria-hidden="true" className="sc-night relative h-full w-full overflow-hidden">
      {photo && <div className="absolute inset-0 bg-cover bg-center opacity-25 mix-blend-luminosity" style={photoBg(photo)} />}
      <div className="absolute left-3 top-4 flex w-[42%] flex-col gap-1.5">
        <span className="h-2.5 w-full rounded bg-white" /><span className="h-2.5 w-4/5 rounded bg-white" /><span className="mt-1 h-3 w-12 rounded bg-primary" />
      </div>
      <div className="absolute right-3 top-4 flex h-[62%] w-[42%] overflow-hidden rounded-md bg-white shadow-lg">
        <span className="h-full flex-1"><span className="block h-3 bg-[linear-gradient(135deg,var(--primary-deep),var(--primary))]" /></span>
        <span className="h-full w-[32%] border-l-2 border-dashed border-slate-300 bg-[var(--page-light,#faf8ff)]" />
      </div>
    </div>
  );
}

/** The venue photo choice: the photos found for the city, your own upload, or none. */
export function PhotoPicker({ city, options, value, onChange }: {
  city: string;
  options: PlacePhoto[];
  value: PlacePhoto | null;
  onChange: (p: PlacePhoto | null) => void;
}) {
  const uploaded = useRef<string | null>(null);
  useEffect(() => () => { if (uploaded.current) URL.revokeObjectURL(uploaded.current); }, []);
  const upload = (file: File | undefined) => {
    if (!file) return;
    if (uploaded.current) URL.revokeObjectURL(uploaded.current);
    uploaded.current = URL.createObjectURL(file);
    onChange({ src: uploaded.current, landmark: "Your photo", credit: "", license: "", link: "" });
  };
  const tile = "relative flex h-[6.5rem] w-[9.375rem] shrink-0 items-end overflow-hidden rounded-[14px] border-2 bg-cover bg-center text-left transition-all";
  const on = (p: PlacePhoto | null) => (value?.src ?? null) === (p?.src ?? null);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-sm font-semibold">Venue photo<span className="ml-1.5 rounded-md bg-primary-soft px-1.5 py-0.5 align-[1px] text-[0.6875rem] font-bold text-primary">✦ Found for {city || "your city"}</span></span>
        <span className="text-[0.75rem] text-ink-soft">Shown at the top of your page. Photo credits are added for you.</span>
      </div>
      <div className="flex gap-3 overflow-x-auto pb-1" role="group" aria-label="Venue photo">
        {options.map((p) => (
          <button key={p.src} type="button" aria-pressed={on(p)} onClick={() => onChange(p)} className={`${tile} ${on(p) ? "border-primary ring-4 ring-primary/20" : "border-transparent hover:border-primary-soft-border"}`} style={photoBg(p)}>
            <span className="absolute inset-0 bg-[linear-gradient(180deg,transparent_40%,rgba(11,16,32,.85)_100%)]" />
            <span className="relative px-2.5 pb-2 text-[0.75rem] font-semibold leading-tight text-white">{p.landmark}</span>
            {on(p) && <span className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-primary text-white"><Check size="0.875rem" aria-hidden="true" /></span>}
          </button>
        ))}
        {value && value.link === "" && (
          <button type="button" aria-pressed className={`${tile} border-primary ring-4 ring-primary/20`} style={photoBg(value)}>
            <span className="absolute inset-0 bg-[linear-gradient(180deg,transparent_40%,rgba(11,16,32,.85)_100%)]" />
            <span className="relative px-2.5 pb-2 text-[0.75rem] font-semibold text-white">Your photo</span>
            <span className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-primary text-white"><Check size="0.875rem" aria-hidden="true" /></span>
          </button>
        )}
        <label className={`${tile} cursor-pointer flex-col items-center justify-center gap-1.5 border-dashed border-border-strong bg-white text-[0.8125rem] font-semibold text-ink-soft hover:border-primary hover:text-primary`}>
          <Upload size="1.25rem" aria-hidden="true" />Upload your own
          <input type="file" accept="image/*" className="sr-only" onChange={(e) => upload(e.target.files?.[0])} />
        </label>
        <button type="button" aria-pressed={value === null} onClick={() => onChange(null)} className={`${tile} flex-col items-center justify-center gap-1.5 bg-muted text-[0.8125rem] font-semibold text-ink-soft ${value === null ? "border-primary text-primary" : "border-transparent hover:border-border-strong"}`}>
          <ImageOff size="1.25rem" aria-hidden="true" />No photo
        </button>
      </div>
    </div>
  );
}

/** The three looks as cards; one is suggested from the subject and the mode. */
export function LookPicker({ value, suggested, photo, accent = null, background = null, onChange, onPreview }: {
  accent?: string | null;
  background?: string | null;
  value: TemplateId;
  suggested: TemplateId;
  photo: PlacePhoto | null;
  onChange: (t: TemplateId) => void;
  onPreview: (t: TemplateId) => void;
}) {
  return (
    <div className="grid gap-4 md:grid-cols-3" role="radiogroup" aria-label="Page look">
      {TEMPLATES.map((t) => {
        const on = value === t.id;
        return (
          <div key={t.id} className={`group flex flex-col overflow-hidden rounded-[16px] border-2 bg-white transition-all ${on ? "border-primary shadow-[0_18px_36px_-20px_rgba(46,16,101,.5)]" : "border-border hover:border-primary-soft-border"}`}>
            <button type="button" role="radio" aria-checked={on} onClick={() => onChange(t.id)} className="flex flex-col text-left">
              <span className={`tpl tpl-${t.id} relative block h-[8.25rem] overflow-hidden`} style={pageVars(accent, background, t.id) as CSSProperties}>
                {/* these two open with a dark banner: a strip below it shows the chosen background */}
                {background && (t.id === "boarding" || t.id === "spotlight") ? (
                  <><span className="absolute inset-x-0 bottom-6 top-0 block"><TemplateThumb id={t.id} photo={photo} /></span><span className="absolute inset-x-0 bottom-0 flex h-6 items-center gap-1.5 bg-canvas px-3"><span className="h-3 flex-1 rounded-sm border border-border bg-white" /><span className="h-3 flex-1 rounded-sm border border-border bg-white" /></span></>
                ) : <TemplateThumb id={t.id} photo={photo} />}
                {t.id === suggested && <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[0.6875rem] font-bold text-primary shadow"><Sparkles size="0.6875rem" aria-hidden="true" /> Suggested</span>}
                {on && <span className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-primary text-white shadow"><Check size="0.9375rem" aria-hidden="true" /></span>}
              </span>
              <span className="flex flex-col gap-1 px-4 pt-3">
                <span className="font-semibold">{t.name}</span>
                <span className="text-[0.8125rem] leading-snug text-ink-soft">{t.blurb}</span>
                <span className="sc-mono mt-0.5 text-[0.625rem] font-bold tracking-[0.1em] text-ink-faint">BEST FOR · {t.bestFor.toUpperCase()}</span>
              </span>
            </button>
            <button type="button" onClick={() => onPreview(t.id)} className="mx-4 mb-4 mt-3 inline-flex h-10 items-center justify-center gap-1.5 rounded-[10px] border border-border-strong text-sm font-semibold transition-colors hover:border-primary hover:text-primary"><Eye size="0.9375rem" aria-hidden="true" /> Preview full page</button>
          </div>
        );
      })}
    </div>
  );
}

/** Full-screen preview of the real details page in a look, with a switcher between looks. */
export function LookPreview({ call, look, chosen, onLook, onUse, onClose, onColour, onBackground }: {
  onBackground: (hex: string | null) => void;
  onColour: (hex: string | null) => void;
  call: SmartCall;
  look: TemplateId;
  chosen: TemplateId;
  onLook: (t: TemplateId) => void;
  onUse: (t: TemplateId) => void;
  onClose: () => void;
}) {
  const closeBtn = useRef<HTMLButtonElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeBtn.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = prev; window.removeEventListener("keydown", onKey); };
  }, [onClose]);
  useEffect(() => { scroller.current?.scrollTo({ top: 0 }); }, [look]);

  return (
    <div role="dialog" aria-modal="true" aria-label={`Preview: ${templateInfo(look).name}`} className="fixed inset-0 z-[70] flex flex-col bg-[#0b1020]/70 p-0 backdrop-blur-sm sm:p-4">
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-white shadow-2xl sm:rounded-[20px]">
        <div className="flex flex-wrap items-center gap-3 border-b border-border px-4 py-3 sm:px-5">
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="text-[0.9375rem] font-semibold">Preview — how researchers will see your page</span>
            <span className="text-[0.75rem] text-ink-soft">Built from what you&apos;ve entered. Buttons are inactive in the preview.</span>
          </div>
          <div className="flex flex-wrap gap-1 rounded-[12px] border border-border bg-canvas p-1" role="group" aria-label="Look">
            {TEMPLATES.map((t) => (
              <button key={t.id} type="button" aria-pressed={look === t.id} onClick={() => onLook(t.id)} className={`h-9 rounded-[9px] px-3 text-[0.8125rem] font-semibold transition-colors ${look === t.id ? "bg-navy text-white" : "text-ink-soft hover:text-ink"}`}>{t.name}</button>
            ))}
          </div>
          <button type="button" onClick={() => onUse(look)} className="inline-flex h-10 items-center gap-1.5 rounded-[10px] bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover">
            {chosen === look ? <><Check size="0.9375rem" aria-hidden="true" /> Selected</> : "Use this look"}
          </button>
          <button ref={closeBtn} type="button" onClick={onClose} aria-label="Close preview" className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] border border-border-strong hover:bg-muted"><X size="1.125rem" aria-hidden="true" /></button>
        </div>
        <div className="flex flex-wrap items-center gap-3 border-b border-border bg-canvas px-4 py-2.5 sm:px-5">
          <div className="flex flex-wrap items-center gap-3"><span className="w-[5.25rem] text-[0.8125rem] font-semibold text-ink-soft">Page colour</span>
          <ColourPicker value={call.accent ?? null} background={call.background} look={look} onChange={onColour} /></div>
          <div className="flex flex-wrap items-center gap-3"><span className="w-[5.25rem] text-[0.8125rem] font-semibold text-ink-soft">Background</span>
          <BackgroundPicker value={call.background ?? null} look={look} onChange={onBackground} /></div>
        </div>
        <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto">
          <CfpDetailView key={look} call={call} template={look} preview />
        </div>
      </div>
    </div>
  );
}
