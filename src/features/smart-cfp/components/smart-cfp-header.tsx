"use client";

import { ArrowUpRight, Menu, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useSignedIn } from "@/components/layout/site-header";

/* The header of every Smart CFP page (/smart-cfp, a call's page, /smart-cfp/post). It is the CFP product's own bar: Browse calls,
   Post a CFP, How it works, My CFP. On the right, "Smartconferu" always leads back to the main site (home when signed out, the
   dashboard when signed in), and Log in shows only to visitors who are not signed in. Sticky; it publishes its height as --site-nav-h
   on <html> (the call page's sticky tabs sit under it). On narrow screens the links move into a Menu panel. */

const LINKS = [
  { href: "/smart-cfp", label: "Browse calls", match: (p: string) => p === "/smart-cfp" || (p.startsWith("/smart-cfp/") && p !== "/smart-cfp/post" && p !== "/smart-cfp/my-calls") },
  { href: "/smart-cfp/post", label: "Post a CFP", match: (p: string) => p === "/smart-cfp/post" },
  { href: "/smart-cfp/my-calls", label: "My calls", match: (p: string) => p === "/smart-cfp/my-calls" },
  { href: "/smart-cfp#film", label: "How it works", match: () => false },
];

export function SmartCfpHeader() {
  const path = usePathname();
  const ref = useRef<HTMLElement>(null);
  const [signedIn, signOut] = useSignedIn();
  const [scrolled, setScrolled] = useState(false);
  const [mobile, setMobile] = useState(false);
  const home = signedIn ? "/dashboard" : "/";
  const links = [...LINKS, { href: signedIn ? "/cfp" : "/login?next=%2Fcfp", label: "My CFP", match: () => false }];

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 12);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return undefined;
    const sync = () => document.documentElement.style.setProperty("--site-nav-h", `${Math.round(el.getBoundingClientRect().height)}px`);
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => { ro.disconnect(); document.documentElement.style.removeProperty("--site-nav-h"); };
  }, []);

  useEffect(() => {
    if (!mobile) return undefined;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setMobile(false); };
    const wide = window.matchMedia("(min-width: 900px)");
    const onWide = () => { if (wide.matches) setMobile(false); };
    window.addEventListener("keydown", onKey);
    wide.addEventListener("change", onWide);
    return () => { window.removeEventListener("keydown", onKey); wide.removeEventListener("change", onWide); };
  }, [mobile]);

  const linkCls = (on: boolean) => `inline-flex min-h-11 items-center rounded-full px-4 text-[0.9375rem] font-semibold transition-colors ${on ? "bg-white/12 text-white" : "text-slate-300 hover:bg-white/[0.07] hover:text-white"}`;
  const close = () => setMobile(false);
  const mainSite = (
    <Link href={home} onClick={close} className="inline-flex min-h-11 items-center gap-1.5 rounded-[10px] border border-white/25 px-4 text-[0.9375rem] font-semibold text-white transition-colors hover:bg-white/10" data-cursor="Open">
      {signedIn ? "Open Smartconferu" : "Smartconferu"}<ArrowUpRight size="1rem" aria-hidden="true" />
    </Link>
  );

  return (
    <header ref={ref} className={`sticky top-0 z-40 border-b border-white/10 bg-[#0b1020] text-white transition-shadow duration-300 ${scrolled ? "shadow-[0_8px_30px_rgba(2,6,23,0.35)]" : ""}`}>
      <nav aria-label="Smart CFP" className={`mx-auto flex max-w-[77.5rem] items-center justify-between gap-4 px-6 transition-[padding] duration-300 sm:px-8 ${scrolled ? "py-2.5" : "py-3.5"}`}>
        <Link href="/smart-cfp" className="flex shrink-0 items-center gap-2.5" aria-label="Smart CFP home">
          <span className={`flex items-center justify-center rounded-xl bg-white shadow-lg transition-all duration-300 ${scrolled ? "h-9 w-9" : "h-10 w-10"}`}>
            <Image src="/smartconferu-mark.png" alt="" width={18} height={27} priority className="h-[1.6875rem] w-[1.125rem]" />
          </span>
          <span className="flex flex-col leading-none">
            <span className="text-[1.3125rem] font-semibold" style={{ fontFamily: "var(--font-fraunces), Georgia, serif" }}>Smart CFP</span>
            <span className="mt-1 hidden text-[0.6875rem] font-medium tracking-[0.04em] text-slate-400 sm:block">by Smartconferu</span>
          </span>
        </Link>

        <div className="hidden flex-1 items-center gap-1 pl-4 min-[900px]:flex">
          {links.map((l) => <Link key={l.label} href={l.href} aria-current={l.match(path) ? "page" : undefined} className={linkCls(l.match(path))}>{l.label}</Link>)}
        </div>

        <div className="flex items-center gap-2">
          {!signedIn && <Link href="/login" className="hidden min-h-11 items-center px-3 text-[0.9375rem] hover:underline min-[900px]:inline-flex">Log in</Link>}
          <span className="hidden min-[900px]:inline-flex">{mainSite}</span>
          {signedIn && <button type="button" onClick={() => void signOut()} className="hidden min-h-11 items-center px-3 text-[0.9375rem] text-slate-300 hover:text-white hover:underline min-[900px]:inline-flex">Log out</button>}
          <button type="button" onClick={() => setMobile((o) => !o)} aria-expanded={mobile} aria-controls="cfp-menu" aria-label={mobile ? "Close menu" : "Open menu"}
            className="inline-flex h-11 w-11 items-center justify-center rounded-[10px] border border-white/20 hover:bg-white/10 min-[900px]:hidden">
            {mobile ? <X size="1.25rem" aria-hidden="true" /> : <Menu size="1.25rem" aria-hidden="true" />}
          </button>
        </div>
      </nav>

      {mobile && (
        <div id="cfp-menu" className="max-h-[calc(100vh-4.5rem)] overflow-y-auto border-t border-white/10 min-[900px]:hidden">
          <div className="mx-auto flex max-w-[77.5rem] flex-col gap-1 px-6 py-4 sm:px-8">
            {links.map((l) => <Link key={l.label} href={l.href} onClick={close} aria-current={l.match(path) ? "page" : undefined} className={`flex min-h-12 items-center rounded-xl px-3 text-base ${l.match(path) ? "bg-white/10 font-semibold text-white" : "text-slate-200 hover:bg-white/[0.06]"}`}>{l.label}</Link>)}
            <div className="mt-3 flex flex-wrap gap-3 border-t border-white/10 pt-4">
              {mainSite}
              {signedIn
                ? <button type="button" onClick={() => { close(); void signOut(); }} className="inline-flex min-h-11 items-center rounded-[10px] border border-white/20 px-4 text-[0.9375rem]">Log out</button>
                : <Link href="/login" onClick={close} className="inline-flex min-h-11 items-center rounded-[10px] border border-white/20 px-4 text-[0.9375rem]">Log in</Link>}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
