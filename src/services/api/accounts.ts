import { api } from "@/lib/api-client";
import { ServiceError } from "../errors";

/* "Switch account" (own backend only): one browser can stay signed in to two accounts. The backend keeps the account the browser works as in
   the usual refresh cookie and the other one in a cookie of its own; switching swaps them. Nothing secret reaches this code: only who they are. */

export interface AccountChoice { id: string; email: string; name: string; /** The account this browser is working as right now. */ active: boolean }

/** How many accounts one browser may keep signed in (the backend refuses a third). */
export const MAX_ACCOUNTS = 2;

export interface AccountsInfo {
  /** The Super Admin has switched "Switch account" on for the platform. Off: nothing about switching is shown. */
  enabled: boolean;
  accounts: AccountChoice[];
}

/** Whether switching is on, and the accounts signed in on this browser (the one it works as, if its session is still good, and the other one). */
export async function loadAccounts(): Promise<AccountsInfo> {
  const r = await api<{ enabled?: boolean; accounts?: AccountChoice[] }>("/auth/accounts", { auth: false });
  return { enabled: r.enabled === true, accounts: r.enabled === true ? (r.accounts ?? []) : [] };
}

/** Works as the other account from now on; the page must then be loaded again (see `reloadAs`), so nothing of the first account stays on screen. */
export async function switchAccount(): Promise<void> {
  const r = await api<{ accessToken?: string }>("/auth/switch", { auth: false, method: "POST", body: {} });
  if (!r.accessToken) throw new ServiceError("Something went wrong — please try again.");
}

/** Ends the sessions of every account on this browser. */
export async function signOutAllAccounts(): Promise<void> {
  await api("/auth/sign-out/all-accounts", { auth: false, method: "POST", body: {} });
}

const CHANNEL = "smartconferu-account";
/** Tells the other tabs of this browser that the account changed, so they load again instead of showing the first account's pages. */
export function announceAccountChange(): void {
  try { const c = new BroadcastChannel(CHANNEL); c.postMessage("changed"); c.close(); } catch { /* no BroadcastChannel: the other tabs find out at their next refresh */ }
}
/** Calls `fn` when another tab changed the account. */
export function onAccountChange(fn: () => void): () => void {
  try {
    const c = new BroadcastChannel(CHANNEL);
    c.onmessage = () => fn();
    return () => c.close();
  } catch { return () => undefined; }
}

/** Opens a page in this tab with a full load: the new account starts with a clean app (no pages, caches or live streams of the old one). */
export function reloadAs(path: string): void {
  announceAccountChange();
  // A full load on purpose (not a client-side navigation).
  window.location.assign(path);
}
