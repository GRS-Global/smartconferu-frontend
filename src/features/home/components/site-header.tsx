"use client";

import { LayoutDashboard, LogOut, Menu, Sparkles, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

/* The home page's header. Sticky: see-through over the hero photo at the top, a frosted navy bar once the page scrolls. On narrow
   screens the section links move into a Menu panel. It publishes its height as --hb-nav-h on the page, so the hero starts under it
   and the section links stop just below it. */

const SECTIONS = [
  { href: "#how-it-works", label: "How it works" },
  { href: "#ai", label: "AI features", ai: true },
  { href: "#open-calls", label: "Open calls" },
  { href: "#roles", label: "Who it's for" },
  { href: "#why-smartconferu", label: "Why Smartconferu" },
];

export function SiteHeader({ signedIn, onSignOut }: { signedIn: boolean; onSignOut: () => Promise<void> }) {
  const ref = useRef<HTMLElement>(null);
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Keep --hb-nav-h equal to the header's height (it changes when it shrinks on scroll or the menu wraps).
  useEffect(() => {
    const el = ref.current;
    const page = el?.parentElement;
    if (!el || !page || typeof ResizeObserver === "undefined") return undefined;
    const sync = () => page.style.setProperty("--hb-nav-h", `${Math.round(el.getBoundingClientRect().height)}px`);
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Escape closes the menu; so does growing the window past the width where the links show in the bar.
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    const wide = window.matchMedia("(min-width: 1024px)");
    const onWide = () => { if (wide.matches) setOpen(false); };
    window.addEventListener("keydown", onKey);
    wide.addEventListener("change", onWide);
    return () => { window.removeEventListener("keydown", onKey); wide.removeEventListener("change", onWide); };
  }, [open]);

  const solid = scrolled || open;
  return (
    <header
      ref={ref}
      className={`sticky top-0 z-40 text-white transition-[background-color,box-shadow,border-color] duration-300 ${solid ? "border-b border-white/10 bg-[#0b1020]/85 shadow-[0_8px_30px_rgba(2,6,23,0.35)] backdrop-blur-md" : "border-b border-transparent"}`}
    >
      <nav aria-label="Main" className={`mx-auto flex max-w-[1240px] items-center justify-between gap-4 px-6 transition-[padding] duration-300 sm:px-8 ${scrolled ? "py-2.5" : "py-5"}`}>
        <Link href="/" className="flex shrink-0 items-center gap-2.5" aria-label="Smartconferu home">
          <span className={`flex items-center justify-center rounded-xl bg-white shadow-lg transition-all duration-300 ${scrolled ? "h-9 w-9" : "h-10 w-10"}`}>
            <Image src="/smartconferu-mark.png" alt="" width={18} height={27} priority className="h-[27px] w-[18px]" />
          </span>
          <span className="hb-display text-[22px] font-semibold">Smartconferu</span>
        </Link>

        <div className="hidden items-center gap-7 text-[15px] lg:flex">
          {SECTIONS.map((s) => (
            <a key={s.href} href={s.href} className="inline-flex items-center gap-1.5 text-slate-300 transition-colors hover:text-white">
              {s.ai && <Sparkles size={14} className="text-violet-300" aria-hidden="true" />}{s.label}
            </a>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {signedIn ? (
            <>
              <Link href="/dashboard" className="inline-flex min-h-11 items-center gap-2 rounded-[10px] bg-primary px-4 text-[15px] font-semibold hover:bg-primary-hover sm:px-5"><LayoutDashboard size={17} aria-hidden="true" /> Dashboard</Link>
              <button type="button" onClick={() => void onSignOut()} className="hidden min-h-11 items-center gap-2 rounded-[10px] px-3 text-[15px] text-slate-200 hover:text-white sm:inline-flex"><LogOut size={17} aria-hidden="true" /> Log out</button>
            </>
          ) : (
            <>
              <Link href="/login" className="inline-flex min-h-11 items-center px-3 text-[15px] hover:underline">Log in</Link>
              <Link href="/create-conference" className="hidden min-h-11 items-center rounded-[10px] bg-primary px-5 text-[15px] font-semibold hover:bg-primary-hover sm:inline-flex">Create a conference</Link>
            </>
          )}
          <button
            type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls="hb-menu" aria-label={open ? "Close menu" : "Open menu"}
            className="inline-flex h-11 w-11 items-center justify-center rounded-[10px] border border-white/20 hover:bg-white/10 lg:hidden"
          >
            {open ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
          </button>
        </div>
      </nav>

      {open && (
        <div id="hb-menu" className="hb-menu border-t border-white/10 lg:hidden" onClick={(e) => { if ((e.target as HTMLElement).closest("a, button")) setOpen(false); }}>
          <div className="mx-auto flex max-w-[1240px] flex-col px-6 py-3 sm:px-8">
            {SECTIONS.map((s) => (
              <a key={s.href} href={s.href} className="flex min-h-12 items-center gap-2 border-b border-white/[0.06] text-base text-slate-200 hover:text-white">
                {s.ai && <Sparkles size={15} className="text-violet-300" aria-hidden="true" />}{s.label}
              </a>
            ))}
            <div className="flex flex-wrap gap-3 pb-2 pt-4">
              {signedIn
                ? <button type="button" onClick={() => void onSignOut()} className="inline-flex min-h-11 items-center gap-2 rounded-[10px] border border-white/20 px-4 text-[15px] sm:hidden"><LogOut size={17} aria-hidden="true" /> Log out</button>
                : <Link href="/create-conference" className="inline-flex min-h-11 items-center rounded-[10px] bg-primary px-5 text-[15px] font-semibold hover:bg-primary-hover sm:hidden">Create a conference</Link>}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
