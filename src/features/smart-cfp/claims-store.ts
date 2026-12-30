import { useSyncExternalStore } from "react";

/* Claims on Smart CFP calls. DESIGN PREVIEW: a request is kept in this browser (localStorage), so the Super Admin page opened in the same
   browser sees what a visitor sent, and the visitor sees the answer. When the backend exists, the same shapes come from it (see GAP-REPORT.md,
   "SMART CFP CLAIM PLAN"). The conditions a claim has to meet are not decided yet: for now the Super Admin accepts or rejects by hand. */

export type ClaimStatus = "pending" | "accepted" | "rejected";

export interface CfpClaim {
  id: string;
  slug: string;
  acronym: string;
  title: string;
  name: string;
  email: string;
  role: string;
  note: string;
  createdAt: string;
  status: ClaimStatus;
  decidedAt?: string;
  /** Why it was rejected (shown to the person who claimed). */
  reason?: string;
}

export const CLAIM_ROLES = ["Organizer", "Programme chair", "Committee member", "Other"] as const;

const KEY = "sc-cfp-claims";
const EVENT = "sc-cfp-claims-changed";
const EMPTY: CfpClaim[] = [];
let cache: { raw: string | null; list: CfpClaim[] } = { raw: null, list: EMPTY };

function read(): CfpClaim[] {
  if (typeof window === "undefined") return EMPTY;
  const raw = window.localStorage.getItem(KEY);
  if (raw === cache.raw) return cache.list;
  let list = EMPTY;
  try { const v: unknown = raw ? JSON.parse(raw) : []; if (Array.isArray(v)) list = v as CfpClaim[]; } catch { list = EMPTY; }
  cache = { raw, list };
  return list;
}

function write(list: CfpClaim[]) {
  window.localStorage.setItem(KEY, JSON.stringify(list));
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(EVENT, cb);
  return () => { window.removeEventListener("storage", cb); window.removeEventListener(EVENT, cb); };
}

/** Every claim, newest last. Re-renders when one is sent or decided (also from another tab). */
export const useClaims = () => useSyncExternalStore(subscribe, read, () => EMPTY);

export function submitClaim(input: Pick<CfpClaim, "slug" | "acronym" | "title" | "name" | "email" | "role" | "note">) {
  const claim: CfpClaim = { ...input, id: `clm_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, createdAt: new Date().toISOString(), status: "pending" };
  write([...read(), claim]);
  return claim;
}

export function decideClaim(id: string, status: "accepted" | "rejected", reason?: string) {
  write(read().map((c) => (c.id === id ? { ...c, status, decidedAt: new Date().toISOString(), reason: status === "rejected" ? (reason ?? "").trim() || undefined : undefined } : c)));
}

/** The latest claim on a call, if any. */
export const claimOf = (list: CfpClaim[], slug: string) => [...list].reverse().find((c) => c.slug === slug);

/** A call is verified when it was published by its organizer, or when a claim on it was accepted. */
export const isVerified = (call: { slug: string; verified: boolean }, list: CfpClaim[]) => call.verified || list.some((c) => c.slug === call.slug && c.status === "accepted");
