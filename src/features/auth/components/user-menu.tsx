"use client";

import { Check, ChevronDown, ChevronRight, LifeBuoy, Plus, Power, ShieldCheck, UserCog } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useDismiss } from "@/hooks/use-dismiss";
import { cn } from "@/lib/cn";
import { loginUrl } from "@/lib/auth-redirect";
import { onSessionChange } from "@/lib/api-client";
import { AUTH_API, AUTH_CONFIGURED, DATA_SOURCE } from "@/lib/config";
import { supabase } from "@/lib/supabase-lazy";
import { getProfileCompleteness } from "@/features/profile/completeness";
import { initialsOf, ProfileAvatar } from "@/features/profile/components/profile-avatar";
import { useOptionalProfile } from "@/features/profile/profile-context";
import { authService } from "../auth-service";
import { loadAccounts, MAX_ACCOUNTS, onAccountChange, reloadAs, signOutAllAccounts, switchAccount, type AccountChoice } from "@/services/api/accounts";

/** Profile progress in the header, on every page, until the profile is complete (as in the prototype's top bar). */
export function ProfileProgress() {
  const ctx = useOptionalProfile();
  if (!ctx || ctx.state.status !== "ready") return null;
  const { percent } = getProfileCompleteness(ctx.state.profile);
  return percent === 100 ? (
    <Link href="/profile" title="Your profile is complete" className="hidden items-center gap-1.5 text-xs font-semibold text-success-ink hover:opacity-80 md:flex">
      <Check size="0.875rem" strokeWidth={2.5} aria-hidden="true" /> Profile complete
    </Link>
  ) : (
    <Link href="/profile" title="Complete your profile in My Profile" aria-label={`Profile ${percent}% complete. Complete your profile`} className="hidden items-center gap-2 rounded-full border border-primary-soft-border bg-primary-soft py-1.5 pl-3 pr-2.5 text-xs font-semibold text-navy transition-colors hover:border-primary md:flex">
      <span aria-hidden="true" className="h-1.5 w-16 shrink-0 overflow-hidden rounded-full bg-white"><span className="block h-full rounded-full bg-primary" style={{ width: `${percent}%` }} /></span>
      {/* Under 1280px the top bar is tight (menu + account side by side): just the bar and the percentage; the words come back on a wider screen. */}
      <span className="min-[80rem]:hidden" aria-hidden="true">{percent}%</span>
      <span className="hidden min-[80rem]:inline">Profile {percent}% complete</span>
      <span className="hidden items-center gap-0.5 text-primary min-[80rem]:flex">Complete <ChevronRight size="0.75rem" aria-hidden="true" /></span>
    </Link>
  );
}

/** Account button in the header: who is signed in (name, email, photo from their profile), My Profile and
 *  Sign out. It also watches the session: if it ends on its own (expired and couldn't refresh, or signed
 *  out in another tab) the user is sent back to the login page. Renders nothing in mock mode. */
export function UserMenu() {
  if (DATA_SOURCE === "mock" || !AUTH_CONFIGURED) return null;
  return <SignedInMenu />;
}

function SignedInMenu() {
  const router = useRouter();
  const pathname = usePathname();
  const profileCtx = useOptionalProfile();
  const profile = profileCtx?.state.status === "ready" ? profileCtx.state.profile : null;
  const [sessionEmail, setSessionEmail] = useState("");
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const manual = useRef(false); // a sign-out the user asked for isn't an "expired" session
  const [accounts, setAccounts] = useState<AccountChoice[]>([]); // the accounts signed in on this browser (own backend only)
  const [multi, setMulti] = useState(false); // the Super Admin has switched "Switch account" on; off: no switching is shown
  const [switching, setSwitching] = useState(false);
  const [switchError, setSwitchError] = useState("");
  const close = useCallback(() => setOpen(false), []);
  useDismiss(ref, open, close);

  useEffect(() => {
    if (AUTH_API) {
      // The session ended on its own (it couldn't be refreshed): back to sign-in, unless the user just chose Sign out.
      return onSessionChange((event) => { if (event === "signed_out" && !manual.current) router.replace(loginUrl(pathname, "expired")); });
    }
    let live = true;
    let off: () => void = () => undefined;
    void supabase().then((db) => {
      if (!live) return;
      db.auth.getSession().then(({ data }) => { if (live) setSessionEmail(data.session?.user.email ?? ""); });
      const { data } = db.auth.onAuthStateChange((event, session) => {
        setSessionEmail(session?.user.email ?? "");
        if (event === "SIGNED_OUT" && !manual.current) router.replace(loginUrl(pathname, "expired"));
      });
      off = () => data.subscription.unsubscribe();
    });
    return () => { live = false; off(); };
  }, [router, pathname]);

  // The accounts of this browser are read when the menu opens (they change only when the person signs in, out or switches).
  useEffect(() => {
    if (!AUTH_API || !open) return undefined;
    let live = true;
    loadAccounts().then((r) => { if (live) { setMulti(r.enabled); setAccounts(r.accounts); } }).catch(() => undefined);
    return () => { live = false; };
  }, [open]);

  // Another tab of this browser switched account: load this one again, so it does not keep showing the first account's pages.
  useEffect(() => (AUTH_API ? onAccountChange(() => window.location.reload()) : undefined), []);

  const switchTo = async () => {
    if (switching) return;
    setSwitching(true);
    setSwitchError("");
    manual.current = true;
    try {
      await switchAccount();
      reloadAs("/dashboard");
    } catch (e) {
      manual.current = false;
      setSwitching(false);
      setSwitchError(e instanceof Error ? e.message : "Couldn't switch account — please try again.");
    }
  };
  const addAccount = () => { setOpen(false); router.push(`/login?add=1&next=${encodeURIComponent(pathname)}`); };
  const signOutEverywhereHere = async () => {
    if (busy) return;
    setBusy(true);
    manual.current = true;
    try {
      await signOutAllAccounts();
      // A full load on purpose: nothing of the accounts that were signed in stays in the app.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/login");
    } catch (e) {
      manual.current = false;
      setBusy(false);
      setSwitchError(e instanceof Error ? e.message : "Couldn't log out — please try again.");
    }
  };

  const signOut = async () => {
    if (busy) return;
    setBusy(true);
    manual.current = true;
    try {
      await (await authService()).signOut();
      // A full load on purpose: the page being left must not stay on screen (and show "couldn’t find" errors) while a soft navigation is pending.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/login");
    } finally {
      // The header stays mounted (the app keeps pages alive in the background), so signing in again lands on this same menu: it must not still say
      // "Logging out…", and a session that later ends on its own must send the user to sign-in again (not be taken for another manual sign-out).
      setBusy(false);
      setOpen(false);
      setTimeout(() => { manual.current = false; }, 3000);
    }
  };

  const email = profile?.mainEmail || sessionEmail;
  if (!email) return null;
  const fullName = profile ? [profile.firstName, profile.lastName].filter(Boolean).join(" ") : "";
  const initials = profile ? initialsOf(profile.firstName, profile.lastName, email) : email[0].toUpperCase();
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => { setSwitchError(""); setOpen((o) => !o); }}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Account menu, signed in as ${fullName || email}`}
        title={fullName || email}
        style={{ boxShadow: open || pathname.startsWith("/profile") ? "0 0 0 2px var(--primary)" : "none" }}
        className="flex cursor-pointer items-center gap-1 rounded-full py-0.5 pl-0.5 pr-1 transition-colors hover:bg-canvas"
      >
        <ProfileAvatar photoUrl={profile?.photoUrl ?? ""} initials={initials} size={34} />
        {/* The ▾ that says this opens a menu; it turns over while the menu is open. */}
        <ChevronDown size="0.875rem" aria-hidden="true" className={cn("shrink-0 text-primary transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div role="menu" aria-label="Account" className="absolute right-0 top-full z-40 mt-2 w-72 rounded-2xl border border-line bg-white p-4 shadow-xl">
          <div className="flex items-center gap-3 border-b border-line pb-4">
            <ProfileAvatar photoUrl={profile?.photoUrl ?? ""} initials={initials} size={52} />
            <div className="min-w-0">
              <div className="truncate text-sm font-bold text-navy">{fullName || "Your account"}</div>
              <div className="truncate text-xs text-ink-muted">{email}</div>
              {profile?.designation && <div className="truncate text-[0.6875rem] text-ink-faint">{profile.designation}</div>}
            </div>
          </div>
          {AUTH_API && multi && (
            <div className="border-b border-line py-2">
              <div className="px-2 pb-1 text-[0.6875rem] font-bold uppercase tracking-wider text-ink-faint">Accounts</div>
              {accounts.filter((a) => !a.active).map((a) => (
                <button key={a.id} type="button" role="menuitem" onClick={() => void switchTo()} disabled={switching} title={`Switch to ${a.name}`} className="flex w-full cursor-pointer items-center gap-3 rounded-lg px-2 py-2 text-left transition-colors hover:bg-canvas disabled:cursor-wait disabled:opacity-60">
                  <ProfileAvatar photoUrl="" initials={initialsOf(a.name.split(" ")[0] ?? "", a.name.split(" ").slice(1).join(" "), a.email)} size={32} />
                  <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold text-navy">{a.name}</span><span className="block truncate text-xs text-ink-muted">{a.email}</span></span>
                  <span className="shrink-0 text-xs font-bold text-primary">{switching ? "Switching…" : "Switch"}</span>
                </button>
              ))}
              {accounts.length < MAX_ACCOUNTS ? (
                <button type="button" role="menuitem" onClick={addAccount} className="flex w-full cursor-pointer items-center gap-3 rounded-lg px-2 py-2.5 text-sm font-medium text-ink transition-colors hover:bg-canvas">
                  <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-dashed border-line-strong text-ink-muted"><Plus size="0.9375rem" /></span> Add another account
                </button>
              ) : (
                <p className="px-2 py-1.5 text-[0.6875rem] leading-snug text-ink-faint">You are signed in to {MAX_ACCOUNTS} accounts, the most one browser keeps. Log out of one to add another.</p>
              )}
              {switchError && <p role="alert" className="px-2 pt-1 text-xs font-medium text-danger-ink">{switchError}</p>}
            </div>
          )}
          <div className="border-b border-line py-2">
            <Link href="/profile" role="menuitem" onClick={close} className={cn("flex w-full cursor-pointer items-center gap-3 rounded-lg px-2 py-2.5 text-sm font-medium transition-colors hover:bg-canvas", pathname.startsWith("/profile") ? "text-primary" : "text-ink")}>
              <UserCog size="1.0625rem" aria-hidden="true" className={cn("shrink-0", pathname.startsWith("/profile") ? "text-primary" : "text-ink-muted")} /> My Profile
            </Link>
            <Link href="/settings" role="menuitem" onClick={close} className="flex w-full cursor-pointer items-center gap-3 rounded-lg px-2 py-2.5 text-sm font-medium text-ink transition-colors hover:bg-canvas">
              <ShieldCheck size="1.0625rem" aria-hidden="true" className="shrink-0 text-ink-muted" /> Security &amp; Settings
            </Link>
            <Link href="/help" role="menuitem" onClick={close} className="flex w-full cursor-pointer items-center gap-3 rounded-lg px-2 py-2.5 text-sm font-medium text-ink transition-colors hover:bg-canvas">
              <LifeBuoy size="1.0625rem" aria-hidden="true" className="shrink-0 text-ink-muted" /> Help
            </Link>
          </div>
          <button type="button" role="menuitem" onClick={signOut} disabled={busy} className="mt-2 flex w-full cursor-pointer items-center gap-3 rounded-lg px-2 py-2.5 text-left text-sm font-medium text-ink transition-colors hover:bg-danger-soft hover:text-danger-ink disabled:opacity-60">
            <Power size="1.0625rem" aria-hidden="true" className="shrink-0" /> {busy ? "Logging out…" : "Log Out"}
          </button>
          {AUTH_API && multi && accounts.length > 1 && (
            <button type="button" role="menuitem" onClick={() => void signOutEverywhereHere()} disabled={busy} className="flex w-full cursor-pointer items-center gap-3 rounded-lg px-2 py-2.5 text-left text-sm font-medium text-ink-muted transition-colors hover:bg-canvas disabled:cursor-wait disabled:opacity-60">
              <Power size="1.0625rem" aria-hidden="true" className="shrink-0 opacity-60" /> Log out of all accounts
            </button>
          )}
        </div>
      )}
    </div>
  );
}
