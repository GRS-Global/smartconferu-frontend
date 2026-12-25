"use client";

import { ArrowRight, Sparkles, X } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { getChairService } from "@/services/chair";
import { SpotlightTour, type TourAction, type ViewStep } from "./spotlight-tour";
import { SetupGuideModal } from "./setup-guide-modal";
import { buildTourSteps, DETAIL_LABELS, gateOpen, missingDetails, tracksReady } from "./tour-steps";
import type { ConferenceSetup, SetupTask } from "./use-setup";
import { readTourState, rememberBarHeight, tourUnderWay, writeTourState } from "./tour-state";
import { rememberTourShown, tourNotShownYet } from "./tour-seen";
import { usePlatformFeatures } from "@/services/api/platform-features";
import { openSetupGuide, playWaiting, SETUP_OPEN_EVENT, startConferenceTour, START_EVENT } from "./tour-events";

/* The chair's guided tour of Conference Settings (the prototype's SetupTourRunner + SetupTourPausedBar). "Take a tour" in the sidebar opens a short welcome,
   then a spotlight walks through the settings pages: the menu item first (with an "Open …" button), then the cards that matter on the page itself. Opening
   a page pauses the tour (a "Continue tour" pill stays at the bottom) so the chair can look around; Skip tour / Esc / × leave it and it can be taken again.
   Progress is kept in this browser. Nothing here marks a setup item done or publishes anything. */

// startConferenceTour / openSetupGuide live in ./tour-events (so the pages that press them do not load this module).

/* The tour takes the chair to a step's page only when the tour itself moved (Next, Back, start, resume), never just because a page opened: every page draws its
   own shell, so without this a chair who went to another page by hand was sent straight back to the step's page and could not leave it. */
const goKey = (slug: string) => `grs_tour_go_${slug}`;
const wantGo = (slug: string) => { try { window.sessionStorage.setItem(goKey(slug), "1"); } catch { /* storage off: the next page just opens */ } };
const takeGo = (slug: string) => { try { const on = window.sessionStorage.getItem(goKey(slug)) === "1"; window.sessionStorage.removeItem(goKey(slug)); return on; } catch { return false; } };

type Mode = "off" | "tour" | "paused" | "checklist" | "focus";

export function ConferenceTour({ slug, acronym, setup }: { slug: string; acronym: string; setup: ConferenceSetup & { reload: () => void } }) {
  const router = useRouter();
  const path = usePathname();
  // A tour (or a "show me") running on the previous page carries on here, from the first moment (this module is only ever drawn in the browser).
  const [run] = useState(() => tourUnderWay<Mode, SetupTask>(slug));
  const [mode, setModeState] = useState<Mode>(run?.mode ?? "off");
  const [focusTask, setFocusTask] = useState<SetupTask | null>(run?.task ?? null);
  const [missing, setMissing] = useState<string[]>(run?.missing ?? []);
  const features = usePlatformFeatures();
  const base = `/chair/${encodeURIComponent(slug)}`;
  const go = useCallback((to?: string) => { if (to) router.push(`${base}/${to}`); }, [router, base]);
  // Every page draws its own shell, so the running tour is kept for this tab (it follows the chair from one settings page to the next).
  const memo = `grs_tour_run_${slug}`;
  const setMode = useCallback((m: Mode, open: string[] = missing, task: SetupTask | null = null) => {
    setModeState(m);
    try { if (m === "off" || m === "checklist") window.sessionStorage.removeItem(memo); else window.sessionStorage.setItem(memo, JSON.stringify({ mode: m, missing: open, task })); } catch { /* storage off: the tour ends with the page */ }
  }, [memo, missing]);

  // Coming back to a page that was kept: what happened to the tour meanwhile counts.
  useEffect(() => {
    const s = tourUnderWay<Mode, SetupTask>(slug);
    if (s) { setMissing(s.missing); setFocusTask(s.task); setModeState(s.mode); } // eslint-disable-line react-hooks/set-state-in-effect
  }, [slug]);
  // The tour opens the menu to point at its items. Once it ends or is paused, the menu goes back to how the chair had it (the shell listens).
  useEffect(() => {
    if (mode === "tour" || mode === "focus") return;
    // Just arrived on a page with the tour still running: it carries on in a moment (above), so the menu stays as it is.
    if (mode === "off") { try { const m = (JSON.parse(window.sessionStorage.getItem(memo) ?? "{}") as { mode?: Mode }).mode; if (m === "tour" || m === "focus") return; } catch { /* unreadable: no tour running */ } }
    window.dispatchEvent(new Event("conference-sidebar-release"));
  }, [mode, memo]);
  // The first time this chair opens the conference the tour starts by itself; from then on (any device, any later visit) only the "Take a tour" button starts it.
  // A tour already running in this tab (it follows the chair from page to page) is never started a second time.
  useEffect(() => {
    let alive = true;
    try { if (window.sessionStorage.getItem(memo)) return undefined; } catch { /* storage off: fall through to the saved answer */ }
    void tourNotShownYet(slug).then(async (first) => {
      if (!first || !alive) return;
      await rememberTourShown(slug); // saved before it starts, so the next page of the tour (and another device) already counts it as shown
      if (alive) startConferenceTour();
    });
    return () => { alive = false; };
  }, [slug, memo]);
  // Coming back to a conference whose setup was left half done: the checklist opens by itself, once per browser tab, so the chair sees what is still pending
  // and carries on from there. (A tour running in this tab, or a checklist already shown, is left alone; nothing opens when all required items are done.)
  const resumeKey = `grs_setup_resume_${slug}`;
  useEffect(() => {
    if (!setup.ready || setup.left === 0 || mode !== "off") return;
    try { if (window.sessionStorage.getItem(memo) || window.sessionStorage.getItem(resumeKey)) return; window.sessionStorage.setItem(resumeKey, "1"); } catch { return; }
    let alive = true;
    void tourNotShownYet(slug).then((first) => { if (alive && !first) setMode("checklist"); });
    return () => { alive = false; };
  }, [setup.ready, setup.left, mode, memo, resumeKey, slug, setMode]);
  useEffect(() => {
    const start = () => {
      // A tour finished earlier is over, so this one begins at step 1. If "done" stayed saved, every page the running tour opens would start again from
      // step 1 and send the chair back to the first page, which sends them on again: an endless bounce between two pages that floods the server.
      if (readTourState(slug).tourDone) writeTourState(slug, { tourDone: false, tourStep: 0 });
      wantGo(slug);
      // What the field steps ask about is what is saved right now.
      void getChairService().then((c) => Promise.all([c.loadInfo(slug), c.loadSettings(slug)])).then(([i, s]) => missingDetails(i, tracksReady(s))).catch(() => [] as string[]).then((open) => {
        // A tour left (or skipped) past a required step that is still open starts again from that step: the required steps cannot be walked around by resuming.
        const firstRequired = buildTourSteps(open).findIndex((st) => st.gate);
        if (firstRequired >= 0 && readTourState(slug).tourStep > firstRequired) writeTourState(slug, { tourStep: firstRequired });
        setMissing(open); setMode("tour", open);
      });
    };
    const checklist = () => setMode("checklist");
    // preventDefault tells the sender that someone is listening (otherwise the press is kept until we are).
    const onStart = (e: Event) => { e.preventDefault(); start(); };
    const onChecklist = (e: Event) => { e.preventDefault(); checklist(); };
    window.addEventListener(START_EVENT, onStart);
    window.addEventListener(SETUP_OPEN_EVENT, onChecklist);
    playWaiting();
    return () => { window.removeEventListener(START_EVENT, onStart); window.removeEventListener(SETUP_OPEN_EVENT, onChecklist); };
  }, [slug, setMode]);

  if (mode === "off") return null;
  const exit = () => setMode("off");
  if (mode === "checklist") return <SetupGuideModal slug={slug} acronym={acronym} setup={setup} go={go} onClose={exit} onStartTour={startConferenceTour} onShow={(t) => { setFocusTask(t); setMode("focus", missing, t); go(t.at); }} />;
  if (mode === "focus" && focusTask) {
    // "Show me in Conference Details": the page the field lives on, that field highlighted, the cursor in it.
    const step: ViewStep = { key: `focus-${focusTask.key}`, path: focusTask.at, targets: [focusTask.tour], focus: focusTask.key !== "tracks", badge: "required", hideSkipTour: true, noCounter: true, title: focusTask.label, text: focusTask.why, note: focusTask.done ? "Saved — this item is complete." : "Fill it in here and save, then come back to your checklist.", primary: { label: "Back to checklist", onClick: () => setMode("checklist") }, recover: { label: "Open the page", onClick: () => go(focusTask.at) } };
    return <SpotlightTour step={step} index={0} total={1} onBack={() => setMode("checklist")} onNext={() => setMode("checklist")} onSkipTour={exit} onFinishLater={exit} />;
  }
  if (mode === "paused") return <PausedBar next={readTourState(slug).tourStep + 1} total={buildTourSteps(missing, features).length} onResume={() => { wantGo(slug); setMode("tour"); }} onClose={() => { writeTourState(slug, { welcomed: true, finishLater: true }); exit(); }} />;
  return <Runner key={`${slug}-${mode}`} slug={slug} open={missing} here={path} go={go} onExit={exit} onPause={() => setMode("paused")} />;
}

function Runner({ slug, open, here, go, onExit, onPause }: { slug: string; open: string[]; here: string; go: (to?: string) => void; onExit: () => void; onPause: () => void }) {
  // The list of open items is read when the tour starts. If the chair switches Tracks off after that (Settings › Submissions), the Tracks step has nothing to
  // point at any more, so it is dropped the moment it comes up (and the tour carries on with the step after it).
  const [tracksOff, setTracksOff] = useState(false);
  const features = usePlatformFeatures();
  const steps = useMemo(() => buildTourSteps(tracksOff ? open.filter((k) => k !== "tracks") : open, features), [open, tracksOff, features.emailServer]); // eslint-disable-line react-hooks/exhaustive-deps
  const [index, setIndex] = useState(() => { const s = readTourState(slug); return s.tourDone ? 0 : Math.min(s.tourStep, steps.length - 1); });
  const step = steps[Math.min(index, steps.length - 1)];
  const onTracksStep = step?.key === "tracks";
  useEffect(() => {
    if (!onTracksStep) return undefined;
    let off = false;
    void getChairService().then((c) => c.loadSettings(slug)).then((st) => { if (!off && tracksReady(st)) setTracksOff(true); }).catch(() => undefined);
    return () => { off = true; };
  }, [onTracksStep, slug]);
  // A tour carried past a required step that is still open (progress saved by an older version, or a step walked around) goes back to that step. Only on arrival at a page:
  // inside a page the field steps wait for their fields themselves.
  useEffect(() => {
    let off = false;
    void getChairService().then((c) => Promise.all([c.loadInfo(slug), c.loadSettings(slug)])).then(([i, st]) => {
      if (off) return;
      const now = missingDetails(i, tracksReady(st));
      const firstOpen = steps.findIndex((x) => x.gate && (x.gate === "saved" ? now.some((k) => k !== "tracks" && open.includes(k)) : now.includes(x.key)));
      if (firstOpen >= 0 && index > firstOpen) { wantGo(slug); setIndex(firstOpen); writeTourState(slug, { tourStep: firstOpen }); }
    }).catch(() => undefined);
    return () => { off = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // A required field step waits for its field: the page is read as the chair types (saved or not) and the answer is checked again on every change.
  const [domOk, setUnlocked] = useState(true);
  // The "Update Conference" step waits until what was missing is really saved (read again from the database every moment).
  const initialMissing = useMemo(() => open.filter((k) => k !== "areas" && k !== "tracks"), [open]);
  const [saved, setSaved] = useState(false);
  const [recap, setRecap] = useState<string[] | null>(null);
  useEffect(() => {
    if (step?.gate !== "saved") return undefined;
    let off = false;
    const read = () => { void getChairService().then((c) => c.loadInfo(slug)).then((i) => { if (!off) setSaved(missingDetails(i, true).every((k) => !initialMissing.includes(k))); }).catch(() => undefined); };
    read();
    const t = setInterval(read, 1500);
    return () => { off = true; clearInterval(t); };
  }, [step?.gate, slug, initialMissing]);
  const unlocked = step?.gate === "saved" ? saved : domOk;
  useEffect(() => {
    const gate = step?.gate;
    if (!gate || gate === "saved") { setUnlocked(true); return undefined; } // eslint-disable-line react-hooks/set-state-in-effect
    const check = () => setUnlocked(gateOpen(gate));
    check();
    document.addEventListener("input", check, true); document.addEventListener("change", check, true); document.addEventListener("click", check, true);
    const timer = setInterval(check, 500);
    return () => { document.removeEventListener("input", check, true); document.removeEventListener("change", check, true); document.removeEventListener("click", check, true); clearInterval(timer); };
  }, [step?.gate, step?.key]);
  const base = `/chair/${encodeURIComponent(slug)}`;
  // A step that lives on a page takes the chair there if they are elsewhere.
  useEffect(() => {
    const wanted = takeGo(slug);
    if (!wanted || !step?.path || `${base}/${step.path}` === here) return;
    // Safety net: a tour that keeps jumping between pages (6 jumps within 10 seconds) is stopped, never left to hammer the server.
    const key = `grs_tour_jumps_${slug}`;
    const now = Date.now();
    let jumps: number[] = [];
    try { jumps = (JSON.parse(window.sessionStorage.getItem(key) ?? "[]") as number[]).filter((t) => now - t < 10000); } catch { /* unreadable: no history */ }
    if (jumps.length >= 6) { try { window.sessionStorage.removeItem(key); } catch { /* storage off */ } onExit(); return; }
    try { window.sessionStorage.setItem(key, JSON.stringify([...jumps, now])); } catch { /* storage off: no safety net this time */ }
    go(step.path);
  }, [index]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!step) return null;
  const last = index === steps.length - 1;
  const goTo = (i: number) => { wantGo(slug); setIndex(i); writeTourState(slug, { tourStep: i }); };
  // The end of the tour: if required details are still open, say which instead of just closing.
  const finish = () => {
    writeTourState(slug, { welcomed: true, tourDone: true, tourStep: 0 });
    void getChairService().then((c) => Promise.all([c.loadInfo(slug), c.loadSettings(slug)])).then(([i, s]) => {
      const open = missingDetails(i, tracksReady(s));
      if (open.length) setRecap(open); else onExit();
    }).catch(onExit);
  };
  const next = () => (last ? finish() : goTo(index + 1));
  const primary: TourAction = step.open
    ? {
      label: step.open.label,
      onClick: () => {
        if (step.rec) writeTourState(slug, { reviewed: { [step.rec]: true } });
        const open = step.open!;
        go(open.path);
        // The chair came here to look at that page, so do not whisk them on to the next step: pause the tour (a "Continue tour" pill stays), unless the
        // next step is a card on this very page, which just carries on.
        const upcoming = steps[index + 1];
        if (upcoming && !upcoming.path) { writeTourState(slug, { welcomed: true, tourStep: index + 1 }); onPause(); } else next();
      },
    }
    : { label: last ? "Finish" : "Next", onClick: next, disabled: Boolean(step.gate) && !unlocked };
  const skip: TourAction | undefined = step.skip
    ? {
      label: step.skip,
      onClick: () => {
        if (step.rec) writeTourState(slug, { skipped: { [step.rec]: true } });
        // Skipping a page's menu step (or "Skip this section") also skips that page's own steps.
        if (step.group) { const after = steps.findIndex((s, i) => i > index && s.group !== step.group); if (after === -1) finish(); else goTo(after); } else next();
      },
    }
    // A required field step cannot be waved through, but the chair is not trapped either: move on and the next steps carry on. The "Update Conference" step has no such way out:
    // moving on from it would leave the page (the next step is on another page) and lose everything typed and not yet saved.
    : step.gate && step.gate !== "saved" && step.gate !== "tracks" && !unlocked ? { label: "I'll do this later", onClick: () => goTo(index + 1) } : undefined;
  if (recap) {
    const recapStep: ViewStep = {
      key: "recap", badge: "required", noCounter: true, hideSkipTour: true, title: "Almost there",
      text: `${recap.length} required item${recap.length === 1 ? " is" : "s are"} still open: ${recap.map((k) => DETAIL_LABELS[k] ?? k).join(", ")}.`,
      note: "The menu unlocks once they're done. Pick them up from the setup checklist whenever you like.",
      primary: { label: "Open checklist", onClick: () => { onExit(); openSetupGuide(); } },
      skip: { label: "Close", onClick: onExit },
    };
    return <SpotlightTour step={recapStep} index={0} total={1} onBack={onExit} onNext={() => { onExit(); openSetupGuide(); }} onSkipTour={onExit} onFinishLater={onExit} />;
  }
  const { open: _open, skip: _skip, ...rest } = step;
  void _open; void _skip;
  const view: ViewStep = { ...rest, primary, skip, gateOk: step.gate ? unlocked : undefined, recover: step.path ? { label: "Open the page", onClick: () => go(step.path) } : undefined };
  return (
    <SpotlightTour step={view} index={index} total={steps.length} onBack={() => goTo(Math.max(0, index - 1))} onNext={next}
      onMinimize={() => { writeTourState(slug, { welcomed: true, tourStep: index }); onPause(); }}
      onSkipTour={() => { writeTourState(slug, { welcomed: true, dismissed: true, tourStep: index }); onExit(); }}
      onFinishLater={() => { writeTourState(slug, { welcomed: true, finishLater: true, tourStep: index }); onExit(); }} />
  );
}

/* While the bar is there, what sticks under the top nav sticks under the bar instead (the side panels of the pages, and the places the page jumps to). The bar's
   real height is on the shell only while the tour is paused, so all of it goes back by itself. (The conference bar of small screens reads the height itself.) */
const UNDER_BAR = `
@media (min-width: 64rem) { [data-tour-paused] [class*="lg:top-20"] { top: calc(5rem + var(--tour-bar-h)); max-height: calc(100vh - 6.5rem - var(--tour-bar-h)); } }
@media (min-width: 80rem) {
  [data-tour-paused] [class*="xl:top-20"], [data-tour-paused] [class*="sticky top-20"] { top: calc(5rem + var(--tour-bar-h)); max-height: calc(100vh - 6.5rem - var(--tour-bar-h)); }
  [data-tour-paused] [class*="xl:top-24"] { top: calc(6rem + var(--tour-bar-h)); }
}
[data-tour-paused] [class*="scroll-mt-24"] { scroll-margin-top: calc(6rem + var(--tour-bar-h)); }
[data-tour-paused] [style*="scroll-margin-top"] { scroll-margin-top: calc(6rem + var(--tour-bar-h)) !important; }`;

/** While the chair looks at a page the tour opened, the tour waits in this bar (the prototype's SetupTourPausedBar): above the page (which starts under it), stuck under the top nav, one click carries on. */
function PausedBar({ next, total, onResume, onClose }: { next: number; total: number; onResume: () => void; onClose: () => void }) {
  const bar = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = bar.current;
    const shell = el?.closest<HTMLElement>("[data-conference-shell]");
    if (!el || !shell) return undefined;
    const refit = () => window.dispatchEvent(new Event("resize")); // tables that fill the window measure themselves again
    const measure = () => { shell.style.setProperty("--tour-bar-h", `${el.offsetHeight}px`); rememberBarHeight(el.offsetHeight); refit(); };
    shell.setAttribute("data-tour-paused", "");
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => { observer.disconnect(); shell.removeAttribute("data-tour-paused"); shell.style.removeProperty("--tour-bar-h"); requestAnimationFrame(refit); };
  }, []);
  return (
    <div ref={bar} role="status" data-setup-tour-paused="" style={{ background: "linear-gradient(90deg, var(--primary), #8B5CF6)", boxShadow: "0 6px 16px -8px rgba(124, 58, 237, 0.7)" }} className="sticky top-16 z-[15] flex flex-wrap items-center gap-3 px-4 py-2.5 text-white sm:px-6">
      <style>{UNDER_BAR}</style>
      <Sparkles size="1rem" aria-hidden="true" className="shrink-0" />
      <span className="min-w-[12rem] flex-1 text-[0.8438rem] font-semibold">Setup tour paused <span className="font-medium opacity-90">— pick up where you left off{next <= total ? ` (step ${next} of ${total})` : ""}</span></span>
      <button type="button" onClick={onResume} className="inline-flex h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg bg-white px-4 text-[0.8125rem] font-extrabold text-primary shadow-sm transition-colors hover:bg-primary-soft">Continue tour <ArrowRight size="0.875rem" aria-hidden="true" /></button>
      <button type="button" onClick={onClose} aria-label="Close — finish later" title="Close — finish later" className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-white/90 hover:bg-white/15"><X size="0.9375rem" aria-hidden="true" /></button>
    </div>
  );
}
