"use client";

import { ChevronLeft, ChevronRight, Sparkles } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { AuthMessage } from "@/components/ui/auth-message";
import { PasswordField } from "@/components/ui/password-field";
import { REGISTER_PATH, safeNext } from "@/lib/auth-redirect";
import { AUTH_API, AUTH_CONFIGURED, DATA_SOURCE } from "@/lib/config";
import { supabase } from "@/lib/supabase-lazy";
import { MfaRequiredError } from "@/services/errors";
import { loadAccounts, MAX_ACCOUNTS, reloadAs, signOutAllAccounts, switchAccount, type AccountChoice } from "@/services/api/accounts";
import { initialsOf, ProfileAvatar } from "@/features/profile/components/profile-avatar";
import { authService } from "../auth-service";
import { MfaCodeForm } from "./mfa-code-form";
import { AccountEmailDialog, type AccountEmailKind } from "./account-email-dialog";
import { DEMO_ACCOUNTS, DEMO_ROLE_TONE } from "../demo-accounts";
import { SsoButtons } from "./sso-buttons";
import { SAMPLE_UI } from "@/lib/sample-mode";
import { cn } from "@/lib/cn";
import { emailProblem } from "@/lib/email";

// As in the prototype the border does not change on focus (there its inline border style overrides the focus class) and there is no outline.
const INPUT = "field-no-outline w-full rounded-lg border-[1.5px] border-line px-3.5 py-2.5 text-sm text-ink outline-none placeholder:text-slate-400";
/** The line under the logo is fixed text in the prototype's sign-in page (not tied to any account). */
const BTN_FX = "transition-all hover:shadow-[0_0_30px_rgba(124,58,237,0.35)] hover:scale-[1.02]";

/** Errors Supabase puts in the URL hash when an emailed link is expired or already used. Read before
 *  the Supabase client (which strips the hash) is created. */
function linkErrorFromHash(): string {
  if (typeof window === "undefined") return "";
  const params = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  const description = params.get("error_description");
  if (!description && !params.get("error")) return "";
  const expired = /expired|invalid/i.test(`${params.get("error_code")} ${description}`);
  return expired ? "This link has expired or was already used — please request a new one." : (description || "This link didn't work — please try again.").replace(/\+/g, " ");
}

const noSubscription = () => () => undefined;
let linkErrorRead: string | null = null;
const readLinkError = () => (linkErrorRead ??= linkErrorFromHash());

export function LoginForm() {
  const router = useRouter();
  // The address's ?next= / ?reason= are read here in the browser (empty while the page is built), so the form needs no Suspense placeholder:
  // it is part of the page that arrives, instead of a pulsing box first.
  const search = useSyncExternalStore(noSubscription, () => window.location.search, () => "");
  const params = useMemo(() => new URLSearchParams(search), [search]);
  const next = safeNext(params.get("next"));
  // "Add another account" (from the account menu): sign in as a second person while the first one stays signed in.
  const addMode = AUTH_API && params.get("add") === "1";
  const configured = AUTH_CONFIGURED;
  const mock = DATA_SOURCE === "mock";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  // Shown under the email box: after leaving it with a wrong address, or on Sign in.
  const [emailError, setEmailError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [unconfirmed, setUnconfirmed] = useState("");
  const [resend, setResend] = useState<"" | "sending" | "sent" | string>("");
  const [dialog, setDialog] = useState<AccountEmailKind | null>(null);
  const [mfa, setMfa] = useState(false); // the password was right, the account asks for its two-step code
  // The accounts of this browser (own backend): the one it works as, and one that stays signed in after a log out ("Continue as …").
  const [accounts, setAccounts] = useState<AccountChoice[]>([]);
  const [chooser, setChooser] = useState(false); // show the "Continue as …" list instead of the form
  const [choosing, setChoosing] = useState(false);
  const fresh = addMode || accounts.length > 0; // another account is around: the new one starts with a clean app (a full load)
  const linkError = useSyncExternalStore(noSubscription, readLinkError, () => ""); // read once in the browser; empty in the built page
  const submitting = useRef(false); // blocks a second submit before React re-renders the disabled button

  const finish = () => {
    setDone(true);
    if (fresh) { reloadAs(next); return; }
    router.replace(next);
    router.refresh();
  };

  // Next.js keeps a visited page alive (hidden) and shows it again on the next visit, so without this, signing out landed
  // back on "Signed in — taking you to your conferences…" with a greyed-out "Signing in…" button. Start over instead.
  useLayoutEffect(
    () => () => {
      setDone(false);
      setBusy(false);
      setMfa(false);
      setPassword("");
      setError("");
      setEmailError("");
      setUnconfirmed("");
      setResend("");
      setDialog(null);
      setChooser(false);
      setChoosing(false);
      submitting.current = false;
    },
    [],
  );

  // A session can arrive without this form: an emailed sign-in link (hash tokens or ?code=) is consumed by the
  // client on load. Once one exists, leave the login page for where the user was going.
  useEffect(() => {
    if (mock || !configured) return undefined;
    if (AUTH_API) {
      // The backend keeps the session in an httpOnly cookie: ask it whether this browser still has one.
      let live = true;
      if (addMode) {
        // Signed in already, on purpose: show who stays signed in, and do not leave this page.
        void loadAccounts().then((r) => {
          if (!live) return;
          // Switching is off (or was turned off): this page has no purpose, go on to where the person was going.
          if (!r.enabled) { setDone(true); router.replace(next); return; }
          setAccounts(r.accounts);
        }).catch(() => undefined);
        return () => { live = false; };
      }
      void authService().then((a) => a.isSignedIn()).then(async (ok) => {
        if (!live) return;
        if (ok) { setDone(true); router.replace(next); router.refresh(); return; }
        // Nobody is signed in: an account that stayed signed in (after a log out) is offered as "Continue as …".
        const list = (await loadAccounts().catch(() => ({ enabled: false, accounts: [] as AccountChoice[] }))).accounts;
        if (live) { setAccounts(list); setChooser(list.length > 0); }
      }).catch(() => undefined);
      return () => { live = false; };
    }
    // The Supabase client is loaded here, not with the page.
    let live = true;
    let off: () => void = () => undefined;
    void supabase().then((db) => {
      if (!live) return;
      db.auth.getSession().then(({ data }) => { if (live && data.session) { setDone(true); router.replace(next); router.refresh(); } });
      const { data } = db.auth.onAuthStateChange((event, session) => {
        if (event === "SIGNED_IN" && session) { setDone(true); router.replace(next); router.refresh(); }
      });
      off = () => data.subscription.unsubscribe();
    });
    return () => { live = false; off(); };
  }, [mock, configured, next, router, addMode]);

  const submit = async () => {
    if (submitting.current || busy || done) return;
    const badEmail = emailProblem(email);
    if (badEmail) { setEmailError(badEmail); document.getElementById("login-email")?.focus(); return; }
    if (!password) { setError("Enter your password."); return; }
    submitting.current = true;
    setBusy(true);
    setError("");
    try {
      await (await authService()).signIn(email, password);
      finish();
    } catch (e) {
      if (e instanceof MfaRequiredError) { setMfa(true); setBusy(false); return; }
      const message = e instanceof Error ? e.message : "Something went wrong — please try again.";
      setError(message);
      setUnconfirmed((e as { code?: string }).code === "AUTH_EMAIL_NOT_VERIFIED" || /confirm your email/i.test(message) ? email.trim() : "");
      setResend("");
      setBusy(false);
    } finally {
      submitting.current = false;
    }
  };

  const continueAs = async () => {
    if (choosing) return;
    setChoosing(true);
    setError("");
    try { await switchAccount(); setDone(true); reloadAs(next); }
    catch (e) { setError(e instanceof Error ? e.message : "Couldn't sign in — please try again."); setChoosing(false); }
  };
  const forgetSaved = async () => {
    setChoosing(true);
    try { await signOutAllAccounts(); setAccounts([]); setChooser(false); } catch (e) { setError(e instanceof Error ? e.message : "Couldn't remove the account."); } finally { setChoosing(false); }
  };

  const resendConfirmation = async () => {
    setResend("sending");
    try { await (await authService()).resendConfirmation(unconfirmed); setResend("sent"); } catch (e) { setResend(e instanceof Error ? e.message : "Couldn't resend the email."); }
  };

  const reason = params.get("reason");
  const notice = error ? "" : reason === "expired" ? "Your session has ended — please sign in again." : params.get("reset") ? "Your password was changed — sign in with the new one." : "";
  const disabled = busy || done || mock || !configured;

  if (mfa) {
    return (
      <div className="relative z-10 w-full max-w-[30rem]">
        <div className="rounded-2xl bg-white p-8 shadow-2xl"><MfaCodeForm onVerified={finish} onCancel={() => { setMfa(false); setPassword(""); }} /></div>
      </div>
    );
  }

  if (chooser && !addMode) {
    return (
      <div className="relative z-10 w-full max-w-[30rem]">
        <Link href="/" className="mb-8 flex flex-col items-center justify-center gap-3 text-center transition-opacity hover:opacity-90" aria-label="Smartconferu home">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white shadow-lg">
            <Image src="/smartconferu-mark.png" alt="Smartconferu" width={24} height={36} priority className="h-9 w-6" />
          </span>
        </Link>
        <div className="rounded-2xl bg-white p-8 shadow-2xl">
          <h1 className="mb-1 text-xl font-bold text-navy">Choose an account</h1>
          <p className="mb-5 text-sm text-ink-muted">You are still signed in to this account on this browser.</p>
          {notice && <AuthMessage>{notice}</AuthMessage>}
          {error && <AuthMessage tone="error">{error}</AuthMessage>}
          {done && <AuthMessage>Signed in — taking you to your conferences…</AuthMessage>}
          <div className="space-y-2">
            {accounts.map((a) => (
              <button key={a.id} type="button" onClick={() => void continueAs()} disabled={choosing || done} aria-label={`Continue as ${a.name}`} className="flex w-full cursor-pointer items-center gap-3 rounded-xl border-[1.5px] border-line px-4 py-3 text-left transition-colors hover:border-primary hover:bg-primary-soft disabled:cursor-wait disabled:opacity-60">
                <ProfileAvatar photoUrl="" initials={initialsOf(a.name.split(" ")[0] ?? "", a.name.split(" ").slice(1).join(" "), a.email)} size={40} />
                <span className="min-w-0 flex-1"><span className="block truncate text-sm font-bold text-navy">Continue as {a.name}</span><span className="block truncate text-xs text-ink-muted">{a.email}</span></span>
                <ChevronRight size="1rem" aria-hidden="true" className="shrink-0 text-primary" />
              </button>
            ))}
          </div>
          <button type="button" onClick={() => { setChooser(false); setError(""); }} disabled={choosing || done} className="mt-3 w-full cursor-pointer rounded-lg border-[1.5px] border-line py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-60">Use another account</button>
          <button type="button" onClick={() => void forgetSaved()} disabled={choosing || done} className="mt-4 block w-full cursor-pointer text-center text-xs font-semibold text-ink-muted hover:underline disabled:opacity-60">Log out of {accounts.length > 1 ? "these accounts" : "this account"} on this browser</button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative z-10 w-full max-w-[30rem]">
      <Link href="/" className="mb-8 flex flex-col items-center justify-center gap-3 text-center transition-opacity hover:opacity-90" aria-label="Smartconferu home">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white shadow-lg">
          <Image src="/smartconferu-mark.png" alt="Smartconferu" width={24} height={36} priority className="h-9 w-6" />
        </span>
      </Link>

      <div className="rounded-2xl bg-white p-8 shadow-2xl">
        <h1 className="mb-1 text-xl font-bold text-navy">{addMode ? "Add another account" : "Welcome back"}</h1>
        <p className="mb-6 text-sm text-ink-muted">{addMode ? "Sign in with the other account. You stay signed in to the first one and can switch between them." : "Sign in to submit and track your papers."}</p>
        {addMode && accounts.length >= MAX_ACCOUNTS && <AuthMessage tone="error">You are signed in to {MAX_ACCOUNTS} accounts already, the most one browser keeps. Log out of one first. <Link href={next} className="underline">Go back</Link></AuthMessage>}
        {addMode && accounts.length === 1 && <AuthMessage>You stay signed in as {accounts[0].name} ({accounts[0].email}).</AuthMessage>}

        {mock && <AuthMessage tone="error">Sign-in is not used in mock data mode. <Link href="/dashboard" className="underline">Open the dashboard</Link> to see the fixtures.</AuthMessage>}
        {!mock && !configured && <AuthMessage tone="error">Sign-in isn&apos;t set up on this site yet (the sign-in service isn&apos;t configured).</AuthMessage>}
        {linkError && !error && <AuthMessage tone="error">{linkError}</AuthMessage>}
        {notice && <AuthMessage>{notice}</AuthMessage>}
        {error && <AuthMessage tone="error">{error}</AuthMessage>}
        {done && <AuthMessage>Signed in — taking you to your conferences…</AuthMessage>}
        {unconfirmed && (
          <p className="-mt-1 mb-3 text-xs text-ink-muted">
            {resend === "sent" ? `Confirmation email sent again to ${unconfirmed}.`
              : resend && resend !== "sending" ? resend
                : <>Didn&apos;t get the email? <button type="button" onClick={resendConfirmation} disabled={resend === "sending"} className="font-semibold text-primary hover:underline disabled:cursor-not-allowed disabled:opacity-60">{resend === "sending" ? "Sending…" : "Resend confirmation email"}</button></>}
          </p>
        )}

        <form noValidate onSubmit={(e) => { e.preventDefault(); void submit(); }} className="space-y-3">
          <div>
            <label htmlFor="login-email" className="sr-only">Email address</label>
            <input
              id="login-email" name="email" type="email" inputMode="email" autoComplete="username" placeholder="Email address" value={email}
              onChange={(e) => { setEmail(e.target.value); setError(""); setEmailError(""); }}
              onBlur={() => { if (email.trim()) setEmailError(emailProblem(email)); }}
              aria-invalid={emailError ? true : undefined} aria-describedby={emailError ? "login-email-error" : undefined}
              disabled={mock || !configured} className={cn(INPUT, "aria-[invalid=true]:border-danger")}
            />
            {emailError && <p id="login-email-error" role="alert" className="mt-1.5 text-xs font-medium text-danger-ink">{emailError}</p>}
          </div>
          <div>
            <label htmlFor="login-password" className="sr-only">Password</label>
            <PasswordField id="login-password" name="password" autoComplete="current-password" placeholder="Password" value={password} onChange={(e) => { setPassword(e.target.value); setError(""); }} disabled={mock || !configured} className={INPUT} />
          </div>
          <button type="submit" disabled={disabled || !email.trim() || !password} className={cn("w-full cursor-pointer rounded-lg bg-primary py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50", BTN_FX)}>
            {busy || done ? "Signing in…" : "Sign in"}
          </button>
          <div className="flex items-center justify-between text-xs">
            <button type="button" onClick={() => setDialog("otp")} disabled={mock || !configured} className="font-semibold text-primary hover:underline disabled:opacity-50">Email me a login code</button>
            <button type="button" onClick={() => setDialog("reset")} disabled={mock || !configured} className="font-semibold text-primary hover:underline disabled:opacity-50">Forgot password?</button>
          </div>
        </form>
        <AccountEmailDialog kind={dialog} initialEmail={email} onClose={() => setDialog(null)} onSignedIn={() => { setDialog(null); finish(); }} onMfaRequired={() => { setDialog(null); setMfa(true); }} />

        {/* Demo logins show sample data, so they are only offered in sample / mock mode (as in the prototype). */}
        {SAMPLE_UI && (
          <div className="mt-4 rounded-lg border border-line bg-canvas p-3">
            <p className="mb-2 text-xs font-semibold text-ink-muted">Demo logins — role-based dashboards</p>
            <div className="space-y-1.5">
              {DEMO_ACCOUNTS.map((a) => {
                const tone = DEMO_ROLE_TONE[a.role];
                return (
                  <button key={a.role} type="button" onClick={() => { setEmail(a.email); setPassword(a.password); setError(""); }} className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-md border border-line bg-white px-2.5 py-1.5 text-left transition-colors hover:bg-slate-50">
                    <span style={{ background: tone.bg, color: tone.color }} className="shrink-0 rounded-full px-2 py-0.5 text-[0.6875rem] font-bold">{tone.label}</span>
                    <span className="truncate font-mono text-[0.6875rem] text-ink-faint">{a.email}</span>
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-[0.625rem] text-ink-faint">Click a row to fill it in, then hit Sign in.</p>
          </div>
        )}

        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-line" />
          <span className="text-xs font-medium text-ink-faint">or continue with</span>
          <div className="h-px flex-1 bg-line" />
        </div>
        <SsoButtons />

        <p className="mt-5 text-center text-xs text-ink-faint">
          Don&apos;t have an account? <Link href={REGISTER_PATH} className="font-semibold text-primary hover:underline">Register here</Link>
        </p>
      </div>

      <Link href="/smart-cfp" className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg border-[1.5px] border-white/20 bg-white/5 py-2.5 text-sm font-semibold text-white/85 transition-colors hover:bg-white/10 hover:text-white">
        <Sparkles size="0.875rem" aria-hidden="true" /> Browse Smart CFP — coming soon
      </Link>
      {DATA_SOURCE === "api" && (
        <p className="mt-4 text-center text-xs text-white/60">
          Smartconferu team? <Link href="/super-admin/login" className="font-semibold text-white/85 underline-offset-2 transition-colors hover:text-white hover:underline">Super Admin sign-in</Link>
        </p>
      )}
      <p className="mt-6 text-center text-xs text-white/45">{SAMPLE_UI ? "This is a clickable prototype with sample data — no real accounts required." : "Your account and everything you add are saved for real."}</p>
      <Link href="/" className="tap mt-4 flex items-center justify-center gap-1 text-xs font-semibold text-white/60 transition-colors hover:text-white">
        <ChevronLeft size="0.8125rem" aria-hidden="true" /> Back to home
      </Link>
    </div>
  );
}
