"use client";

import { useSyncExternalStore } from "react";
import { API_URL } from "@/lib/config";

/* What every screen needs to know about the system itself, shared by the whole app (components/system-status.tsx shows it):
   - `updatingByAdmin`: a Super Admin switched on the "System is updating" screen (System update notice page) for the whole update, of the backend
     or the website. It shows on every screen until they turn it off, or its time runs out. It opens once and stays open the whole time.
   - `updating`: the server can't be reached. The server says when it stops (the live stream ends with reason "shutdown",
     features/notifications/live-events.ts); a failed request or a dropped stream also asks /health. The screen shows only when the server really
     doesn't answer: a quick restart (back within a few seconds) shows nothing. While updating, /health is asked every few seconds until it answers.
   - `backOnline`: the update is over (the server answers again, or the admin turned the screen off). The "We're back" message stays until the
     person clicks: they may be half-way through something to save first.
   - `notice`: the Super Admin's update notice (GET /system-notice; live through the stream when it changes).
   - `newVersion`: a new build of this website was put on the server (GET /api/version changed since this page loaded). */

export type NoticeTone = "info" | "warning" | "urgent";
export interface SystemNotice {
  message: string;
  tone: NoticeTone;
  hideAt: string | null;
  /** A new value is a new message: shown again to people who hid the last one. */
  updatedAt: string;
}
export interface UpdatingByAdmin {
  since: string;
  /** It turns off by itself at this time. */
  until: string;
}

export interface SystemStatus {
  updating: boolean;
  updatingByAdmin: UpdatingByAdmin | null;
  backOnline: boolean;
  notice: SystemNotice | null;
  newVersion: boolean;
}

const PROBE_MS = 5000;
/** After the server said it is stopping, it is asked again this much later; only if it still doesn't answer is the screen shown. */
const FIRST_PROBE_MS = 4000;
/** While an admin has the updating screen on, the notice is read this often too, in case the "off" message is missed (the stream was down). */
const ADMIN_UPDATING_POLL_MS = 15_000;
const NOTICE_EVERY_MS = 60_000;
const VERSION_EVERY_MS = 5 * 60_000;
const SNOOZE_MS = 30 * 60_000;

let state: SystemStatus = { updating: false, updatingByAdmin: null, backOnline: false, notice: null, newVersion: false };
const listeners = new Set<() => void>();
const set = (patch: Partial<SystemStatus>) => {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => { listeners.delete(l); };
};
const SERVER: SystemStatus = state;

export function useSystemStatus(): SystemStatus {
  return useSyncExternalStore(subscribe, () => state, () => SERVER);
}

/** The update is over (for this screen): "We're back", unless the other reason for the screen is still there. */
function updateOver() {
  if (state.updating || state.updatingByAdmin) return;
  set({ backOnline: true, newVersion: false });
}

/* ---- the server going away and coming back ---- */

let probeTimer: ReturnType<typeof setTimeout> | undefined;
let probing = false;
let checking = false;

async function serverAnswers(): Promise<boolean> {
  try {
    const res = await fetch(`${API_URL}/health`, { cache: "no-store" });
    return res.ok;
  } catch {
    return false;
  }
}

function probeIn(ms: number) {
  clearTimeout(probeTimer);
  probing = true;
  probeTimer = setTimeout(() => { void probe(); }, ms);
}

async function probe() {
  if (await serverAnswers()) {
    clearTimeout(probeTimer);
    probing = false;
    const was = state.updating;
    if (was) set({ updating: false });
    window.dispatchEvent(new Event(SERVER_BACK_EVENT));
    await loadNotice();
    if (was) updateOver();
  } else {
    if (!state.updating) set({ updating: true, backOnline: false });
    probeIn(PROBE_MS);
  }
}

/** Fired when the server answers again after an update: the live stream reconnects at once instead of waiting for its back-off. */
export const SERVER_BACK_EVENT = "sc-server-back";

/** A request that failed because the server didn't answer: nothing was saved, and nothing typed is lost. */
export const UPDATING_MESSAGE = "We can't reach the server right now. It may be updating. Anything you typed is still here, so please try again in a minute.";
/** Answers from the host in front of the server while the server itself is down. */
export const GATEWAY_DOWN: ReadonlySet<number> = new Set([502, 503, 504]);

/** The server said it is stopping (a deploy or a restart): asked again a few seconds later; the screen shows only if it is still away then. */
export function serverStopping(): void {
  if (typeof window === "undefined" || state.updating || probing) return;
  probeIn(FIRST_PROBE_MS);
}

/** A request failed to reach the server (or a 502/503/504 from the host in front of it): if /health doesn't answer either, it is updating. */
export function serverMaybeDown(): void {
  if (typeof window === "undefined" || state.updating || probing || checking) return;
  if (navigator.onLine === false) return; // the person's own connection: the browser says so itself
  checking = true;
  void serverAnswers()
    .then((ok) => { if (!ok && !state.updating && !probing) { set({ updating: true, backOnline: false }); probeIn(PROBE_MS); } })
    .finally(() => { checking = false; });
}

export function dismissBackOnline(): void {
  set({ backOnline: false });
}

/* ---- the Super Admin's notice and "System is updating" switch ---- */

let adminPoll: ReturnType<typeof setInterval> | undefined;
let adminEnd: ReturnType<typeof setTimeout> | undefined;
/** setTimeout can't wait longer than this (about 24 days). */
const MAX_TIMEOUT_MS = 2_147_000_000;

function setUpdatingByAdmin(next: UpdatingByAdmin | null) {
  const before = state.updatingByAdmin;
  if (before?.since === next?.since && before?.until === next?.until) return;
  clearTimeout(adminEnd);
  if (next) {
    // Already open for this update: it stays open (a new end time changes nothing on screen).
    set({ updatingByAdmin: next, backOnline: false });
    const ms = new Date(next.until).getTime() - Date.now();
    if (ms <= MAX_TIMEOUT_MS) adminEnd = setTimeout(() => setUpdatingByAdmin(null), Math.max(0, ms));
    if (!adminPoll) adminPoll = setInterval(() => { void loadNotice(); }, ADMIN_UPDATING_POLL_MS);
  } else {
    clearInterval(adminPoll);
    adminPoll = undefined;
    set({ updatingByAdmin: null });
    if (before) updateOver();
  }
}

/** What the server says now (GET /system-notice, or the live `system-notice` event). Old servers send no `updating`: then it is left as it is. */
export function setSystem(body: { notice?: unknown; updating?: unknown }): void {
  set({ notice: body.notice && typeof body.notice === "object" ? (body.notice as SystemNotice) : null });
  if ("updating" in body) {
    const u = body.updating as Partial<UpdatingByAdmin> | null;
    setUpdatingByAdmin(u && typeof u.since === "string" && typeof u.until === "string" ? { since: u.since, until: u.until } : null);
  }
}

export function setNotice(notice: SystemNotice | null): void {
  set({ notice });
}

export async function loadNotice(): Promise<void> {
  try {
    const res = await fetch(`${API_URL}/api/v1/system-notice`, { cache: "no-store" });
    if (!res.ok) return;
    setSystem((await res.json()) as { notice?: unknown; updating?: unknown });
  } catch {
    /* unreachable: keep what is shown; the update screen covers a server that is down */
  }
}

const HIDDEN_KEY = "sc-notice-hidden";
/** The person closed this message (by its `updatedAt`): it stays closed in this browser until the admin changes it. */
export function hideNoticeForMe(notice: SystemNotice): void {
  try { localStorage.setItem(HIDDEN_KEY, notice.updatedAt); } catch { /* private mode: hidden for this page only */ }
  set({ notice: null });
}
export function hiddenByMe(notice: SystemNotice): boolean {
  try { return localStorage.getItem(HIDDEN_KEY) === notice.updatedAt; } catch { return false; }
}

/* ---- a new build of the website ---- */

let firstBuild: string | null = null;
let snoozedUntil = 0;

async function checkVersion() {
  try {
    const res = await fetch("/api/version", { cache: "no-store" });
    if (!res.ok) return;
    const { build } = (await res.json()) as { build?: string };
    if (!build) return;
    if (firstBuild === null) firstBuild = build;
    else if (build !== firstBuild && Date.now() >= snoozedUntil && !state.newVersion && !state.backOnline) set({ newVersion: true });
  } catch {
    /* the website itself is being replaced: asked again later */
  }
}

/** "Later": asked again in 30 minutes. */
export function snoozeNewVersion(): void {
  snoozedUntil = Date.now() + SNOOZE_MS;
  set({ newVersion: false });
}

/** Starts the regular checks (notice and website version); returns the function that stops them. */
export function watchSystem(): () => void {
  void loadNotice();
  void checkVersion();
  const notices = setInterval(() => { void loadNotice(); }, NOTICE_EVERY_MS);
  const versions = setInterval(() => { void checkVersion(); }, VERSION_EVERY_MS);
  const onFocus = () => { if (document.visibilityState === "visible") { void loadNotice(); void checkVersion(); } };
  document.addEventListener("visibilitychange", onFocus);
  return () => {
    clearInterval(notices);
    clearInterval(versions);
    clearInterval(adminPoll);
    adminPoll = undefined;
    document.removeEventListener("visibilitychange", onFocus);
  };
}
