"use client";

import { User } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { getProfileService } from "@/services/profile";
import type { Profile } from "@/types/profile";
import { ProfileShowcase, type ShowcaseEdit } from "../showcase/profile-showcase";

const NOOP = () => {};
const READ_ONLY: ShowcaseEdit = {
  settings: NOOP, intro: NOOP, photo: NOOP, links: NOOP, about: NOOP, affiliation: NOOP, phone: NOOP, address: NOOP, experience: NOOP, education: NOOP, memberships: NOOP, addSociety: NOOP, emails: NOOP, share: NOOP, add: NOOP,
};

type State = { status: "loading" } | { status: "found"; profile: Profile } | { status: "none" } | { status: "error" };

/** /author/<slug>: a member's profile as anyone sees it (no pencils, no private contact card), without signing in. It is read through
 *  `GET public/profiles/:slug`, which answers only when that member switched Public profile on and never sends an email, phone or address.
 *  A page of its own (not under the signed-in app shell), so a signed-out visitor, a QR code or a shared link opens it directly. */
export function PublicProfilePage({ slug }: { slug: string }) {
  const [state, setState] = useState<State>({ status: "loading" });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    getProfileService()
      .then((s) => s.loadPublic(slug))
      .then((profile): State => (profile ? { status: "found", profile } : { status: "none" }))
      .catch((): State => ({ status: "error" }))
      .then((next) => { if (!cancelled) setState(next); });
    return () => { cancelled = true; };
  }, [slug, tick]);

  return (
    <div className="min-h-screen bg-canvas">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex h-16 max-w-[68.75rem] items-center justify-between px-4 sm:px-8">
          <Link href="/" aria-label="Smartconferu home" className="transition-opacity hover:opacity-85">
            <Image src="/smartconferu-lockup.png" alt="Smartconferu" width={127} height={32} className="h-8 w-auto" />
          </Link>
          <Link href="/login" className="text-sm font-semibold text-primary hover:underline">Sign in</Link>
        </div>
      </header>
      {state.status === "loading" && (
        <div role="status" aria-label="Loading profile" className="mx-auto max-w-[55rem] p-8"><div className="h-64 animate-pulse rounded-xl border border-line bg-white" /></div>
      )}
      {state.status === "found" && (
        <div className="mx-auto max-w-[55rem] px-4 pb-24 pt-6 sm:px-8 sm:pt-10">
          <ProfileShowcase profile={state.profile} edit={READ_ONLY} readOnly />
        </div>
      )}
      {(state.status === "none" || state.status === "error") && (
        <div className="flex min-h-[60vh] items-center justify-center p-8">
          <div className="max-w-sm text-center">
            <User size="1.625rem" className="mx-auto mb-3 text-ink-muted" aria-hidden="true" />
            {state.status === "error" ? (
              <>
                <p className="mb-6 text-sm text-ink-muted">We couldn&apos;t load this profile just now. Please try again.</p>
                <button type="button" onClick={() => { setState({ status: "loading" }); setTick((t) => t + 1); }} className="inline-block cursor-pointer rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover">Try again</button>
              </>
            ) : (
              <>
                <p className="mb-6 text-sm text-ink-muted">No public profile found at <span className="font-semibold">/author/{slug || "…"}</span> — it may be private, or the address is wrong.</p>
                <Link href="/" className="inline-block rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover">Go to Smartconferu</Link>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
