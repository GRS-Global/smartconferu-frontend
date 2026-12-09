"use client";

import { useSyncExternalStore } from "react";
import { API_URL } from "@/lib/config";

/* What every screen needs to know about the system itself, shared by the whole app (components/system-status.tsx shows it):
   - `updating`: the server is restarting (a deploy, also a manual redeploy) or can't be reached. The server says so itself when it stops (the live
     stream ends with reason "shutdown", features/notifications/live-events.ts); when it simply doesn't answer, a failed request or a dropped stream
     asks /health once to tell a down server from a slow one. While updating, /health is asked every few seconds until it answers.
   - `backOnline`: it answered again. The "We're back" message stays until the person clicks: they may be half-way through something to save first.
   - `notice`: the Super Admin's update notice (GET /system-notice; live through the stream when it changes).
   - `newVersion`: a new build of this website was put on the server (GET /api/version changed since this page loaded). */

export type NoticeTone = "info" | "warning";
export interface SystemNotice {
  message: string;
  tone: NoticeTone;
  hideAt: string | null;
  /** A new value is a new message: shown again to people who hid the last one. */
  updatedAt: string;
}

export interface SystemStatus {
  updating: boolean;
  backOnline: boolean;
  notice: SystemNotice | null;
  newVersion: boolean;
}

const PROBE_MS = 5000;
/** The first check after the server said it is stopping: a zero-downtime deploy is often back by then. */
const FIRST_PROBE_MS = 3000;
const VERSION_EVERY_MS = 5 * 60_000;
const SNOOZE_MS = 30 * 60_000;

let state: SystemStatus = { updating: false, backOnline: false, notice: null, newVersion: false };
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

/* ---- the server going away and coming back ---- */

let probeTimer: ReturnType<typeof setTimeout> | undefined;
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
  probeTimer = setTimeout(() => { void probe(); }, ms);
}

async function probe() {
  if (!state.updating) return;
  if (await serverAnswers()) {
    clearTimeout(probeTimer);
    set({ updating: false, backOnline: true, newVersion: false });
    window.dispatchEvent(new Event(SERVER_BACK_EVENT));
    void loadNotice();
  } else {
    probeIn(PROBE_MS);
  }
}

/** Fired when the server answers again after an update: the live stream reconnects at once instead of waiting for its back-off. */
export const SERVER_BACK_EVENT = "sc-server-back";

/** A request that failed because the server didn't answer: nothing was saved, and nothing typed is lost. */
export const UPDATING_MESSAGE = "We can't reach the server right now. It may be updating. Anything you typed is still here, so please try again in a minute.";
/** Answers from the host in front of the server while the server itself is down. */
export const GATEWAY_DOWN: ReadonlySet<number> = new Set([502, 503, 504]);

/** The server said it is stopping (a deploy or a restart). */
export function serverStopping(): void {
  if (typeof window === "undefined") return;
  if (!state.updating) set({ updating: true, backOnline: false });
  probeIn(FIRST_PROBE_MS);
}

/** A request failed to reach the server (or a 502/503/504 from the host in front of it): if /health doesn't answer either, it is updating. */
export function serverMaybeDown(): void {
  if (typeof window === "undefined" || state.updating || checking) return;
  if (navigator.onLine === false) return; // the person's own connection: the browser says so itself
  checking = true;
  void serverAnswers()
    .then((ok) => { if (!ok && !state.updating) { set({ updating: true, backOnline: false }); probeIn(PROBE_MS); } })
    .finally(() => { checking = false; });
}

export function dismissBackOnline(): void {
  set({ backOnline: false });
}

/* ---- the Super Admin's notice ---- */

export function setNotice(notice: SystemNotice | null): void {
  set({ notice });
}

export async function loadNotice(): Promise<void> {
  try {
    const res = await fetch(`${API_URL}/api/v1/system-notice`, { cache: "no-store" });
    if (!res.ok) return;
    const body = (await res.json()) as { notice?: SystemNotice | null };
    setNotice(body.notice ?? null);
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
    else if (build !== firstBuild && Date.now() >= snoozedUntil && !state.newVersion) set({ newVersion: true });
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
  const every = setInterval(() => { void loadNotice(); void checkVersion(); }, VERSION_EVERY_MS);
  const onFocus = () => { if (document.visibilityState === "visible") { void loadNotice(); void checkVersion(); } };
  document.addEventListener("visibilitychange", onFocus);
  return () => { clearInterval(every); document.removeEventListener("visibilitychange", onFocus); };
}
