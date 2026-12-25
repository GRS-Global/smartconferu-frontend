"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { Info, OctagonAlert, TriangleAlert, X } from "lucide-react";
import {
  dismissBackOnline,
  hiddenByMe,
  hideNoticeForMe,
  setNotice,
  snoozeNewVersion,
  useSystemStatus,
  watchSystem,
  type SystemNotice,
} from "@/features/system-status/store";

/* The system telling everyone what it is doing, on every page (signed in or not, the Super Admin console too). State: features/system-status/store.ts.
   - The Super Admin's update notice: a strip at the top of the page. A person can hide it; it comes back when the admin changes the message.
   - "System is updating": over the whole page while a Super Admin has it switched on (the whole update, of the backend or the website), or while
     the server can't be reached. The page under it is not reloaded, so nothing typed is lost. It opens once and stays open until the update is over.
     The Super Admin console doesn't get the admin's screen (they must be able to turn it off there): it gets a strip saying it is on.
   - "We're back": once the server answers again. It never refreshes by itself: the person may be half-way through something and save it first.
   - "New version": a new build of this website is on the server. */

const MESSAGES = [
  "☕ Our developers are brewing something fresh!",
  "🥟 Samosas are hot, servers are updating!",
  "💻 A little technical tadka is in progress!",
  "☕ Keep calm and sip chai. We'll be back shortly!",
  "🚀 Adding some fresh masala to the system!",
  "❤️ Thanks for waiting. Your patience deserves an extra samosa!",
  "🍵 Chai is on the stove, the update is almost ready!",
  "🌶️ Just a pinch more masala and we're done!",
  "🍪 Grab a biscuit to dunk, we'll be quick!",
  "⏳ Two sips of chai and we'll be back.",
];
const MESSAGE_MS = 4000;
/** setTimeout can't wait longer than this (about 24 days). */
const MAX_TIMEOUT_MS = 2_147_000_000;

export function SystemStatus() {
  const status = useSystemStatus();
  useEffect(() => watchSystem(), []);

  // A notice with a hide time goes away by itself at that time, also on a page that stays open.
  const hideAt = status.notice?.hideAt;
  useEffect(() => {
    if (!hideAt) return undefined;
    const ms = new Date(hideAt).getTime() - Date.now();
    if (ms > MAX_TIMEOUT_MS) return undefined;
    const t = setTimeout(() => setNotice(null), Math.max(0, ms));
    return () => clearTimeout(t);
  }, [hideAt]);

  const notice = status.notice && !hiddenByMe(status.notice) ? status.notice : null;
  // Read on each change of the status (the store's snapshot is empty while the page hydrates, so server and browser agree).
  const inConsole = typeof window !== "undefined" && window.location.pathname.startsWith("/super-admin");
  const byAdmin = Boolean(status.updatingByAdmin) && !inConsole;
  const screen = status.updating || byAdmin;
  return (
    <>
      {notice && <NoticeBanner notice={notice} />}
      {inConsole && status.updatingByAdmin && <ConsoleUpdatingStrip />}
      {screen && <UpdatingScreen />}
      {!screen && !status.updatingByAdmin && (status.backOnline || status.newVersion) && (
        <div className="fixed bottom-5 right-5 z-[150] w-[min(380px,calc(100vw-2.5rem))]">
          {status.backOnline ? <BackOnline /> : <NewVersion />}
        </div>
      )}
    </>
  );
}

const TONE_STYLE = {
  info: { background: "#F5F3FF", borderColor: "#DDD6FE", color: "#4C1D95" },
  warning: { background: "#FEF3C7", borderColor: "#FDE68A", color: "#78350F" },
  urgent: { background: "#FEE2E2", borderColor: "#FCA5A5", color: "#7F1D1D" },
} as const;
const TONE_ICON = { info: Info, warning: TriangleAlert, urgent: OctagonAlert } as const;

function NoticeBanner({ notice }: { notice: SystemNotice }) {
  const Icon = TONE_ICON[notice.tone] ?? Info;
  return (
    <div
      role="status"
      className="sticky top-0 z-[90] flex items-center gap-3 border-b px-4 py-1.5 sm:px-6"
      style={TONE_STYLE[notice.tone] ?? TONE_STYLE.info}
    >
      <Icon size="1.25rem" aria-hidden="true" className="shrink-0" />
      <p className="flex-1 py-1.5 text-[0.9063rem] font-semibold leading-snug">{notice.message}</p>
      <button
        type="button"
        onClick={() => hideNoticeForMe(notice)}
        aria-label="Hide this message"
        className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg hover:bg-black/5"
      >
        <X size="1.125rem" aria-hidden="true" />
      </button>
    </div>
  );
}

/** In the Super Admin console while the admin's "System is updating" screen is on everywhere else. */
function ConsoleUpdatingStrip() {
  return (
    <div role="status" className="sticky top-0 z-[90] flex flex-wrap items-center gap-3 border-b px-4 py-2.5 sm:px-6" style={TONE_STYLE.urgent}>
      <OctagonAlert size="1.25rem" aria-hidden="true" className="shrink-0" />
      <p className="flex-1 text-[0.9063rem] font-semibold leading-snug">Everyone sees the &ldquo;System is updating&rdquo; screen. Turn it off when the update is done.</p>
      <Link href="/super-admin/system-notice" className="flex min-h-11 items-center rounded-lg bg-white px-4 text-[0.875rem] font-bold" style={{ color: "#7F1D1D" }}>
        Go to System update notice
      </Link>
    </div>
  );
}

/** A native modal <dialog>, because the app's popups are too: those sit in the browser's top layer, above every z-index, where only a later modal can cover them. */
function UpdatingScreen() {
  const ref = useRef<HTMLDialogElement>(null);
  const [i, setI] = useState(0);
  // A layout effect, so its clean-up runs while the dialog is still on the page: close() then gives focus back to the field the person was in.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const raise = () => {
      if (el.open) el.close();
      el.showModal();
      el.focus({ preventScroll: true });
    };
    raise();
    // A popup that opens while this screen is up (a slow answer came in) would land on top of it: go back above it.
    const opened = new MutationObserver((changes) => {
      if (changes.some(({ target }) => target !== el && target instanceof HTMLDialogElement && target.open)) raise();
    });
    opened.observe(document.body, { subtree: true, attributes: true, attributeFilter: ["open"] });
    // Escape must not close this screen, nor the popup under it (what was typed there would be lost).
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    window.addEventListener("keydown", onKey, true);
    // Any other way the browser closes a dialog (the back gesture on Android): it opens again.
    const onClose = () => { if (!el.open) raise(); };
    el.addEventListener("close", onClose);
    return () => {
      opened.disconnect();
      window.removeEventListener("keydown", onKey, true);
      el.removeEventListener("close", onClose);
      el.close();
    };
  }, []);
  useEffect(() => {
    const m = setInterval(() => setI((x) => (x + 1) % MESSAGES.length), MESSAGE_MS);
    return () => clearInterval(m);
  }, []);

  return (
    <dialog
      ref={ref}
      role="alertdialog"
      aria-labelledby="sc-updating-title"
      aria-describedby="sc-updating-body"
      tabIndex={-1}
      className="fixed inset-0 z-[200] m-0 h-full max-h-none w-full max-w-none items-center justify-center overflow-y-auto border-0 p-4 outline-none backdrop-blur-[6px] backdrop:bg-transparent open:flex"
      style={{ background: "rgba(11,16,32,0.86)" }}
    >
      <div className="w-full max-w-[51.25rem] overflow-hidden rounded-[24px] bg-white" style={{ boxShadow: "0 32px 80px rgba(0,0,0,0.55)" }}>
        {/* Loaded only when this screen shows, so ordinary pages stay light. A plain <img>: an animated GIF gains nothing from the image optimiser. */}
        {/* eslint-disable-next-line @next/next/no-img-element -- see above */}
        <img src="/system-update/chai-update.gif" alt="A cup of chai and samosas next to a board saying System Updating" width={820} height={537} className="block aspect-[600/393] max-h-[50vh] w-full object-cover" />
        <div className="flex flex-col gap-3.5 px-6 pb-8 pt-7 sm:px-10">
          <div className="flex items-center gap-2 text-[0.8125rem] font-bold uppercase tracking-[0.08em] text-primary-hover">
            <span className="h-2 w-2 animate-pulse rounded-full bg-primary" aria-hidden="true" />
            System update in progress
          </div>
          <h2 id="sc-updating-title" aria-live="polite" className="min-h-[4.75rem] text-[1.5rem] font-extrabold leading-[2.375rem] text-navy sm:text-[1.875rem]">
            {MESSAGES[i]}
          </h2>
          <p id="sc-updating-body" className="text-[0.9375rem] leading-[1.5rem] text-ink-soft sm:text-[1.0625rem] sm:leading-[1.6875rem]">
            We&apos;re putting a new version on the server. It usually takes 2–3 minutes. Please don&apos;t submit anything until we&apos;re back. This screen
            will continue by itself, and anything you typed stays on the page.
          </p>
          <div className="mt-2 flex items-center justify-between gap-3 rounded-xl border border-primary-soft-border bg-primary-soft px-5 py-3.5">
            <span className="text-[0.9375rem] font-semibold sm:text-[1rem]" style={{ color: "#4C1D95" }}>
              🙏 Sit back and relax, this page will tell you when we&apos;re done.
            </span>
            <div className="flex gap-1.5" aria-hidden="true">
              {MESSAGES.map((m, k) => (
                <span key={m} className="h-2 w-2 rounded-full" style={{ background: k === i ? "#7C3AED" : "#DDD6FE" }} />
              ))}
            </div>
          </div>
        </div>
      </div>
    </dialog>
  );
}

function Popup({ title, children, accent, role = "status" }: { title: string; children: React.ReactNode; accent: string; role?: "status" | "alert" }) {
  return (
    <div role={role} className="flex flex-col gap-3 rounded-2xl bg-white p-5 shadow-pop" style={{ borderTop: `4px solid ${accent}` }}>
      <p className="text-[1.125rem] font-extrabold text-navy">{title}</p>
      {children}
    </div>
  );
}

const primaryBtn = "min-h-11 cursor-pointer rounded-[10px] bg-primary px-[1.125rem] text-[0.875rem] font-bold text-white hover:bg-primary-hover";
const plainBtn = "min-h-11 cursor-pointer rounded-[10px] border border-line-strong bg-white px-[1.125rem] text-[0.875rem] font-bold text-ink hover:bg-muted";

function BackOnline() {
  return (
    <Popup title="☕ We're back! Chai's ready." accent="#16A34A">
      <p className="text-[0.875rem] leading-[1.3125rem] text-ink-soft">
        The update is done. Save anything you were working on, then refresh to get the newest version.
      </p>
      <div className="flex gap-2.5 pt-1">
        <button type="button" className={primaryBtn} onClick={() => window.location.reload()}>Refresh now</button>
        <button type="button" className={plainBtn} onClick={dismissBackOnline}>Close</button>
      </div>
    </Popup>
  );
}

function NewVersion() {
  return (
    <Popup title="🚀 Fresh masala added!" accent="#7C3AED">
      <p className="text-[0.875rem] leading-[1.3125rem] text-ink-soft">A new version of Smartconferu is ready. Refresh when you&apos;ve saved your work.</p>
      <div className="flex gap-2.5 pt-1">
        <button type="button" className={primaryBtn} onClick={() => window.location.reload()}>Refresh now</button>
        <button type="button" className={plainBtn} onClick={snoozeNewVersion}>Later</button>
      </div>
    </Popup>
  );
}
