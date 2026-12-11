/* The Super Admin console talks to the Smartconferu API (NestJS), not to Supabase.
   The access token lives in memory only; the refresh token is the API's httpOnly cookie, so a
   reload calls POST /auth/refresh to get a new access token. Every request is plain JSON over
   HTTPS; errors arrive as { statusCode, code, message, details?, requestId }. */

import { refreshWithRetry, UNREACHABLE_MESSAGE } from "@/lib/session-refresh";
import { GATEWAY_DOWN, serverMaybeDown, UPDATING_MESSAGE } from "@/features/system-status/store";

export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000").replace(/\/$/, "");
const BASE = `${API_URL}/api/v1`;

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
  }
}

let accessToken: string | null = null;
let refreshing: Promise<boolean> | null = null;
const listeners = new Set<() => void>();

/** Called when the session can't be renewed (signed out elsewhere, suspended, expired). */
export function onSessionEnded(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function setAccessToken(token: string | null) {
  accessToken = token;
}

async function send(path: string, init: RequestInit & { json?: unknown } = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  if (init.json !== undefined) headers.set("content-type", "application/json");
  if (accessToken) headers.set("authorization", `Bearer ${accessToken}`);
  try {
    return await fetch(`${BASE}${path}`, {
      ...init,
      headers,
      body: init.json !== undefined ? JSON.stringify(init.json) : init.body,
      credentials: "include",
    });
  } catch {
    serverMaybeDown();
    throw new ApiError(0, "NETWORK", UPDATING_MESSAGE);
  }
}

async function errorOf(res: Response): Promise<ApiError> {
  const body = (await res.json().catch(() => null)) as { code?: string; message?: string | string[]; details?: unknown } | null;
  if (GATEWAY_DOWN.has(res.status) && !body?.code) {
    serverMaybeDown();
    return new ApiError(res.status, "UNREACHABLE", UPDATING_MESSAGE);
  }
  const message = Array.isArray(body?.message) ? body.message.join(" ") : body?.message;
  return new ApiError(res.status, body?.code ?? "UNKNOWN", message || `Request failed (${res.status}).`, body?.details);
}

/** Swaps the refresh cookie for a new access token. False only when the backend says there is no valid session; a busy or
 *  unreachable server is retried, then throws (the admin stays signed in — see lib/session-refresh.ts). */
export function refreshSession(): Promise<boolean> {
  refreshing ??= (async () => {
    try {
      const r = await refreshWithRetry(() => send("/auth/refresh", { method: "POST" }));
      if (r.kind === "ok") {
        accessToken = r.token;
        return true;
      }
      if (r.kind === "signed_out") {
        accessToken = null;
        return false;
      }
      throw new ApiError(503, "UNREACHABLE", UNREACHABLE_MESSAGE);
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

/* "Confirm it's you": a high-risk action answers 403 AUTH_STEP_UP_REQUIRED; the console shows the
   code dialog (registered by the shell) and, once the code is accepted, the request is sent again. */
let stepUp: (() => Promise<boolean>) | null = null;
export function onStepUpRequired(handler: (() => Promise<boolean>) | null) {
  stepUp = handler;
}

/** A JSON request; a 401 renews the access token once and retries; a step-up asks for a code and retries. */
export async function api<T>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  let res = await send(path, init);
  if (res.status === 401 && accessToken && !path.startsWith("/auth/")) {
    if (await refreshSession()) {
      res = await send(path, init);
    } else {
      listeners.forEach((l) => l());
    }
  }
  if (!res.ok) {
    const error = await errorOf(res);
    if (error.code === "AUTH_STEP_UP_REQUIRED" && stepUp && (await stepUp())) {
      res = await send(path, init);
      if (!res.ok) throw await errorOf(res);
    } else {
      throw error;
    }
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export const get = <T>(path: string) => api<T>(path);
export const post = <T>(path: string, json?: unknown) => api<T>(path, { method: "POST", json: json ?? {} });
/** A decision: `keepalive` lets the browser finish it even when the tab is closed or reloaded the moment after (the queues send a held decision as the page goes away). */
export const postKept = <T>(path: string, json: unknown) => api<T>(path, { method: "POST", json, keepalive: true });
export const patch = <T>(path: string, json: unknown) => api<T>(path, { method: "PATCH", json });
export const put = <T>(path: string, json: unknown) => api<T>(path, { method: "PUT", json });
export const del = <T>(path: string) => api<T>(path, { method: "DELETE" });

export const qs = (params: Record<string, string | number | undefined | null>) => {
  const s = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== "") s.set(k, String(v));
  const out = s.toString();
  return out ? `?${out}` : "";
};
