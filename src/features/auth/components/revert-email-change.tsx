"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AuthMessage } from "@/components/ui/auth-message";
import { ApiError } from "@/lib/api-client";
import { LOGIN_PATH } from "@/lib/auth-redirect";
import { AUTH_API } from "@/lib/config";

/** One undo per link: the token works once, and React may run the effect twice in development. */
const runs = new Map<string, Promise<unknown>>();

const NO_LINK = "This link has expired or was already used. If you did not change your email and cannot sign in, go to sign in, choose Forgot password? and use your old address - or contact support.";

type Phase = { kind: "checking" } | { kind: "done" } | { kind: "invalid"; message: string };

/** Where the "This wasn't me" link of the email-changed message lands (`/revert-email?token=…`). It works without being signed in:
 *  the link itself proves the old address. The old address is put back, every session ends and a set-new-password link is emailed to it. */
export function RevertEmailChange() {
  const [phase, setPhase] = useState<Phase>({ kind: "checking" });

  useEffect(() => {
    let live = true;
    const token = new URLSearchParams(window.location.search).get("token");
    const fail = (message: string) => { if (live) setPhase({ kind: "invalid", message }); };
    if (!AUTH_API) { fail("This link is handled by the sign-in service; open it again from your email."); return undefined; }
    if (!token) { fail("This link is incomplete — open it again from your email."); return undefined; }
    const run = runs.get(token) ?? import("@/services/api/security").then((m) => m.revertEmailChange(token));
    runs.set(token, run);
    run.then(
      () => { if (live) setPhase({ kind: "done" }); },
      (e: unknown) => fail(e instanceof ApiError && e.code === "AUTH_EMAIL_IN_USE" ? e.message : NO_LINK),
    );
    return () => { live = false; };
  }, []);

  return (
    <div className="relative z-10 w-full max-w-[480px]">
      <Link href="/" className="mb-8 flex items-center justify-center text-center transition-opacity hover:opacity-90" aria-label="Smartconferu home">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white shadow-lg">
          <Image src="/smartconferu-mark.png" alt="Smartconferu" width={24} height={36} priority className="h-9 w-6" />
        </span>
      </Link>
      <div className="rounded-2xl bg-white p-8 shadow-2xl">
        <h1 className="mb-1 text-xl font-bold text-navy">Undo the email change</h1>
        {phase.kind === "checking" && <p role="status" className="text-sm text-ink-muted">Putting your old email address back…</p>}
        {phase.kind === "done" && (
          <>
            <AuthMessage>Your old email address is back and everyone was signed out. We emailed a link to that address — use it to set a new password now.</AuthMessage>
            <Link href={LOGIN_PATH} className="block w-full rounded-lg bg-primary py-2.5 text-center text-sm font-semibold text-white transition-colors hover:bg-primary-hover">Back to sign in</Link>
          </>
        )}
        {phase.kind === "invalid" && (
          <>
            <p role="alert" className="mb-5 text-sm text-ink-muted">{phase.message}</p>
            <Link href={LOGIN_PATH} className="block w-full rounded-lg bg-primary py-2.5 text-center text-sm font-semibold text-white transition-colors hover:bg-primary-hover">Go to sign in</Link>
          </>
        )}
      </div>
    </div>
  );
}
