"use client";

import { ChevronDown, FilePlus2, FolderKanban, LayoutDashboard, LogIn, LogOut, Menu, Plane, Sparkles, UserRound, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { authService } from "@/features/auth/auth-service";
import { daysLeft, loadCalls, type SmartCall } from "@/features/smart-cfp/sample-data";
import { AUTH_CONFIGURED, DATA_SOURCE } from "@/lib/config";
import "./site-header.css";

/* The public website's header: the home page and every Smart CFP page. Call for Papers comes first, open to everyone; signed-in
   visitors also get Dashboard and an account menu, so they move between the site and the app without a detour.
   Sticky. `overlay` (the home page) starts see-through over the hero photo and turns into a frosted navy bar once the page scrolls;
   otherwise it is solid navy. It publishes its height as --site-nav-h on <html> (sticky things below it sit under it) and as
   --hb-nav-h on its parent (the home hero starts under it). On narrow screens everything moves into a Menu panel. */

const EXPLORE = [
  { id: "how-it-works", label: "How it works" },
  { id: "ai", label: "AI features", ai: true },
  { id: "roles", label: "Who it's for" },
  { id: "why-smartconferu", label: "Why Smartconferu" },
];

function useSignedIn(): [boolean, () => Promise<void>] {
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    if (DATA_SOURCE !== "api" || !AUTH_CONFIGURED) return undefined;
    let live = true;
    void authService().then((a) => a.isSignedIn()).then((ok) => { if (live) setSignedIn(ok); }).catch(() => undefined);
    return () => { live = false; };
  }, []);
  const signOut = async () => {
    await (await authService()).signOut().catch(() => undefined);
    setSignedIn(false);
  };
  return [signedIn, signOut];
}

/** A menu that opens on click, or on hover with a mouse; Escape or a click outside the element with this id closes it. */
function useMenu(id: string) {
  const [open, setOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    const onDown = (e: PointerEvent) => { if (!document.getElementById(id)?.contains(e.target as Node)) setOpen(false); };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("pointerdown", onDown); };
  }, [open, id]);
  useEffect(() => () => clearTimeout(timer.current), []);
  const hover = {
    onPointerEnter: (e: ReactPointerEvent) => { if (e.pointerType === "mouse") { clearTimeout(timer.current); setOpen(true); } },
    onPointerLeave: (e: ReactPointerEvent) => { if (e.pointerType === "mouse") { clearTimeout(timer.current); timer.current = setTimeout(() => setOpen(false), 160); } },
  };
  return { open, setOpen, hover };
}

function PanelLink({ href, icon, title, text, tag, onPick }: { href: string; icon: ReactNode; title: string; text: string; tag?: string; onPick: () => void }) {
  return (
    <Link href={href} onClick={onPick} className="group flex gap-3.5 rounded-2xl p-3 transition-colors hover:bg-white/[0.06]">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/[0.07] text-violet-200 transition-colors group-hover:bg-primary group-hover:text-white">{icon}</span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="flex items-center gap-2 text-[0.9375rem] font-semibold text-white">{title}{tag && <span className="rounded-full bg-white/10 px-2 py-px text-[0.6875rem] font-semibold text-slate-300">{tag}</span>}</span>
        <span className="text-[0.8125rem] leading-snug text-slate-400">{text}</span>
      </span>
    </Link>
  );
}

export function SiteHeader({ overlay = false }: { overlay?: boolean }) {
  const path = usePathname();
  const onHome = path === "/";
  const onCfp = path === "/smart-cfp" || path.startsWith("/smart-cfp/");
  const ref = useRef<HTMLElement>(null);
  const [signedIn, signOut] = useSignedIn();
  const [scrolled, setScrolled] = useState(false);
  const [mobile, setMobile] = useState(false);
  const cfp = useMenu("site-cfp");
  const account = useMenu("site-account");
  const [soonest, setSoonest] = useState<SmartCall | null>(null);

  useEffect(() => {
    void loadCalls().then((list) => setSoonest(list.filter((c) => daysLeft(c.deadline) >= 0).sort((a, b) => a.deadline.localeCompare(b.deadline))[0] ?? null));
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Publish the header's height (it changes when it shrinks on scroll or the menu opens).
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return undefined;
    const sync = () => {
      const h = `${Math.round(el.getBoundingClientRect().height)}px`;
      document.documentElement.style.setProperty("--site-nav-h", h);
      el.parentElement?.style.setProperty("--hb-nav-h", h);
    };
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => { ro.disconnect(); document.documentElement.style.removeProperty("--site-nav-h"); };
  }, []);

  // Escape closes the Menu panel; so does growing past the width where the links show in the bar.
  useEffect(() => {
    if (!mobile) return undefined;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setMobile(false); };
    const wide = window.matchMedia("(min-width: 1024px)");
    const onWide = () => { if (wide.matches) setMobile(false); };
    window.addEventListener("keydown", onKey);
    wide.addEventListener("change", onWide);
    return () => { window.removeEventListener("keydown", onKey); wide.removeEventListener("change", onWide); };
  }, [mobile]);

  // Home sections: a plain #anchor on the home page (it glides there), /#anchor from anywhere else.
  const sectionHref = (id: string) => (onHome ? `#${id}` : `/#${id}`);
  const myCfp = signedIn ? "/cfp" : "/login?next=%2Fcfp";
  const solid = !overlay || scrolled || mobile;
  const closeAll = () => { cfp.setOpen(false); account.setOpen(false); setMobile(false); };

  return (
    <header
      ref={ref}
      className={`sticky top-0 z-40 text-white transition-[background-color,box-shadow,border-color] duration-300 ${solid ? `site-glass${scrolled ? " site-glass-scrolled" : ""} border-b border-white/10 ${scrolled ? "bg-[#0b1020] shadow-[0_8px_30px_rgba(2,6,23,0.35)]" : "bg-[#0b1020]"}` : "border-b border-transparent"}`}
    >
      {/* Refraction for the glass bar (Chromium only; other browsers use the plain blur). Still, no animation. */}
      <svg className="site-glass-defs" width="0" height="0" aria-hidden="true" focusable="false">
        <filter id="site-liquid" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.004 0.018" numOctaves="2" seed="7" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="22" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>
      <nav aria-label="Main" className={`mx-auto flex max-w-[77.5rem] items-center justify-between gap-4 px-6 transition-[padding] duration-300 sm:px-8 ${scrolled ? "py-2.5" : "py-4"}`}>
        <Link href="/" className="flex shrink-0 items-center gap-2.5" aria-label="Smartconferu home">
          <span className={`flex items-center justify-center rounded-xl bg-white shadow-lg transition-all duration-300 ${scrolled ? "h-9 w-9" : "h-10 w-10"}`}>
            <Image src="/smartconferu-mark.png" alt="" width={18} height={27} priority className="h-[1.6875rem] w-[1.125rem]" />
          </span>
          <span className="hb-display text-[1.375rem] font-semibold" style={{ fontFamily: "var(--font-fraunces), Georgia, serif" }}>Smartconferu</span>
        </Link>

        {/* wide screens */}
        <div className="hidden flex-1 items-center gap-1 pl-6 text-[0.9375rem] lg:flex">
          <div id="site-cfp" className="relative" {...cfp.hover}>
            <button
              type="button" aria-expanded={cfp.open} aria-controls="site-cfp-menu" onClick={() => cfp.setOpen((o) => !o)}
              className={`inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 font-semibold transition-colors ${onCfp ? "bg-white/10 text-white" : "text-slate-200 hover:bg-white/[0.06] hover:text-white"}`}
            >
              <span className="relative flex h-2 w-2" aria-hidden="true"><span className="hd-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400" /><span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" /></span>
              Call for Papers <ChevronDown size="0.9375rem" className={`transition-transform ${cfp.open ? "rotate-180" : ""}`} aria-hidden="true" />
            </button>
            {cfp.open && (
              <div id="site-cfp-menu" className="site-pop absolute left-0 top-full z-50 pt-3">
                <div className="w-[27.5rem] rounded-[22px] border border-white/10 bg-[#111733]/95 p-2.5 shadow-[0_30px_60px_-20px_rgba(0,0,0,.8)] backdrop-blur-xl">
                  <PanelLink href="/smart-cfp" onPick={closeAll} icon={<Plane size="1.25rem" aria-hidden="true" />} title="Browse open calls" text="Every open deadline on one board — no sign-in needed." />
                  <PanelLink href="/smart-cfp/post" onPick={closeAll} icon={<FilePlus2 size="1.25rem" aria-hidden="true" />} title="Post a CFP with AI" text="Paste your conference website; we draft the listing." />
                  <PanelLink href={myCfp} onPick={closeAll} icon={<FolderKanban size="1.25rem" aria-hidden="true" />} title="My CFP" text="The calls you build and manage." tag={signedIn ? undefined : "Sign in"} />
                  {soonest && (
                    <Link href={`/smart-cfp/${soonest.slug}`} onClick={closeAll} className="mt-1.5 flex items-center justify-between gap-3 rounded-2xl bg-white/[0.05] px-4 py-3 text-[0.8125rem] transition-colors hover:bg-white/10">
                      <span className="text-slate-300">Closing soonest · <b className="font-semibold text-white">{soonest.acronym}</b></span>
                      <span className="font-mono text-[0.75rem] font-bold text-amber-300">{daysLeft(soonest.deadline)} DAYS</span>
                    </Link>
                  )}
                </div>
              </div>
            )}
          </div>
          {EXPLORE.map((s) => (
            onHome
              ? <a key={s.id} href={sectionHref(s.id)} className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3.5 text-slate-300 transition-colors hover:text-white">{s.ai && <Sparkles size="0.875rem" className="text-violet-300" aria-hidden="true" />}{s.label}</a>
              : <Link key={s.id} href={sectionHref(s.id)} className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3.5 text-slate-300 transition-colors hover:text-white">{s.ai && <Sparkles size="0.875rem" className="text-violet-300" aria-hidden="true" />}{s.label}</Link>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {signedIn ? (
            <>
              <Link href="/dashboard" className="inline-flex min-h-11 items-center gap-2 rounded-[10px] bg-primary px-4 text-[0.9375rem] font-semibold transition-colors hover:bg-primary-hover sm:px-5"><LayoutDashboard size="1.0625rem" aria-hidden="true" /> Dashboard</Link>
              <div id="site-account" className="relative hidden sm:block">
                <button type="button" aria-expanded={account.open} aria-controls="site-account-menu" aria-label="Account" onClick={() => account.setOpen((o) => !o)} className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/20 transition-colors hover:bg-white/10">
                  <UserRound size="1.1875rem" aria-hidden="true" />
                </button>
                {account.open && (
                  <div id="site-account-menu" className="site-pop absolute right-0 top-full z-50 pt-3">
                    <div className="flex w-[13.75rem] flex-col rounded-2xl border border-white/10 bg-[#111733]/95 p-1.5 text-[0.9375rem] shadow-[0_30px_60px_-20px_rgba(0,0,0,.8)] backdrop-blur-xl">
                      <Link href="/dashboard" onClick={closeAll} className="flex min-h-11 items-center gap-2.5 rounded-xl px-3 text-slate-200 hover:bg-white/[0.07] hover:text-white"><LayoutDashboard size="1.0625rem" aria-hidden="true" /> My Conferences</Link>
                      <Link href="/cfp" onClick={closeAll} className="flex min-h-11 items-center gap-2.5 rounded-xl px-3 text-slate-200 hover:bg-white/[0.07] hover:text-white"><FolderKanban size="1.0625rem" aria-hidden="true" /> My CFP</Link>
                      <button type="button" onClick={() => { closeAll(); void signOut(); }} className="flex min-h-11 items-center gap-2.5 rounded-xl px-3 text-left text-slate-200 hover:bg-white/[0.07] hover:text-white"><LogOut size="1.0625rem" aria-hidden="true" /> Log out</button>
                    </div>
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              <Link href="/login" className="hidden min-h-11 items-center gap-2 px-3 text-[0.9375rem] hover:underline sm:inline-flex">Log in</Link>
              <Link href="/create-conference" className="hidden min-h-11 items-center rounded-[10px] bg-primary px-5 text-[0.9375rem] font-semibold transition-colors hover:bg-primary-hover sm:inline-flex">Create a conference</Link>
            </>
          )}
          <button
            type="button" onClick={() => setMobile((o) => !o)} aria-expanded={mobile} aria-controls="site-menu" aria-label={mobile ? "Close menu" : "Open menu"}
            className="inline-flex h-11 w-11 items-center justify-center rounded-[10px] border border-white/20 hover:bg-white/10 lg:hidden"
          >
            {mobile ? <X size="1.25rem" aria-hidden="true" /> : <Menu size="1.25rem" aria-hidden="true" />}
          </button>
        </div>
      </nav>

      {/* narrow screens */}
      {mobile && (
        <div id="site-menu" className="site-menu max-h-[calc(100vh-4.5rem)] overflow-y-auto border-t border-white/10 lg:hidden">
          <div className="mx-auto flex max-w-[77.5rem] flex-col gap-5 px-6 py-4 sm:px-8">
            <div>
              <div className="mb-1 px-3 font-mono text-[0.6875rem] font-bold tracking-[0.16em] text-emerald-300">CALL FOR PAPERS</div>
              <PanelLink href="/smart-cfp" onPick={closeAll} icon={<Plane size="1.25rem" aria-hidden="true" />} title="Browse open calls" text="No sign-in needed." />
              <PanelLink href="/smart-cfp/post" onPick={closeAll} icon={<FilePlus2 size="1.25rem" aria-hidden="true" />} title="Post a CFP with AI" text="Paste your website; we draft it." />
              <PanelLink href={myCfp} onPick={closeAll} icon={<FolderKanban size="1.25rem" aria-hidden="true" />} title="My CFP" text="The calls you manage." tag={signedIn ? undefined : "Sign in"} />
            </div>
            <div>
              <div className="mb-1 px-3 font-mono text-[0.6875rem] font-bold tracking-[0.16em] text-slate-400">EXPLORE</div>
              {EXPLORE.map((s) => (
                <Link key={s.id} href={sectionHref(s.id)} onClick={closeAll} className="flex min-h-12 items-center gap-2 rounded-xl px-3 text-base text-slate-200 hover:bg-white/[0.06] hover:text-white">
                  {s.ai && <Sparkles size="0.9375rem" className="text-violet-300" aria-hidden="true" />}{s.label}
                </Link>
              ))}
            </div>
            <div className="flex flex-wrap gap-3 border-t border-white/10 pt-4">
              {signedIn ? (
                <>
                  <Link href="/dashboard" onClick={closeAll} className="inline-flex min-h-11 items-center gap-2 rounded-[10px] bg-primary px-4 text-[0.9375rem] font-semibold"><LayoutDashboard size="1.0625rem" aria-hidden="true" /> Dashboard</Link>
                  <button type="button" onClick={() => { closeAll(); void signOut(); }} className="inline-flex min-h-11 items-center gap-2 rounded-[10px] border border-white/20 px-4 text-[0.9375rem]"><LogOut size="1.0625rem" aria-hidden="true" /> Log out</button>
                </>
              ) : (
                <>
                  <Link href="/login" onClick={closeAll} className="inline-flex min-h-11 items-center gap-2 rounded-[10px] border border-white/20 px-4 text-[0.9375rem]"><LogIn size="1.0625rem" aria-hidden="true" /> Log in</Link>
                  <Link href="/create-conference" onClick={closeAll} className="inline-flex min-h-11 items-center rounded-[10px] bg-primary px-5 text-[0.9375rem] font-semibold">Create a conference</Link>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
