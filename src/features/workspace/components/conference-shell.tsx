"use client";

import { ArrowLeftRight, Check, ChevronDown, ChevronLeft, ChevronRight, HelpCircle, Lock, Menu as MenuIcon, PanelLeftClose, Pin, Sparkles, type LucideIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { openSetupGuide, SETUP_OPEN_EVENT, START_EVENT, startConferenceTour } from "@/features/tour/tour-events";
import { SoonBadge, SoonDot } from "@/components/ui/soon-badge";

// The guided tour is a large module and only a chair needs it: it loads after the page is shown (never on the server: see tourOn).
const ConferenceTour = lazy(() => import("@/features/tour/conference-tour").then((m) => ({ default: m.ConferenceTour })));
import { barHeight, readTourState, tourUnderWay } from "@/features/tour/tour-state";
import { setupLocked, useConferenceSetup } from "@/features/tour/use-setup";
import type { Conference, ConferenceRole } from "@/types/conference";
import { usePlatformFeatures } from "@/services/api/platform-features";
import { SOON, SOON_ORDER, MENUS, hrefOf, roleLanding, type MenuItem } from "../menus";

/* The frame of a conference workspace (the prototype's Sidebar + ConferenceShell): the conference's menu on the left, the page on
   the right. One component for the Author, Reviewer and Chair workspaces; each has its own menu (features/workspace/menus.ts).
   Below lg the menu folds behind a "conference menu" bar; on desktop it is a slim rail, or stays open beside the page when the person keeps it open (kept in this browser).
   On desktop the menu takes the full height of the window and the top bar starts to its right (useWorkspaceChrome); the Smartconferu logo, which the top bar
   shows elsewhere, is at the top of the menu (its symbol alone on the rail). The rows are compact and one group is open at a time, so the menu fits without a scrollbar.
   Entries for screens that are not ported yet open the same page in the prototype. A menu group (Submissions, Peer Review …)
   opens when one of its pages is the current one. The chair's setup lock (the menu stays shut except Conference Settings until the required setup is done) and the guided tour are part of it, from features/tour. */

export type WorkspaceRole = "author" | "reviewer" | "chair";

const ROLE_LABEL: Record<ConferenceRole, string> = { chair: "Chair", author: "Author", reviewer: "Reviewer", committee: "Committee Member" };
const ROLE_COLOR: Record<ConferenceRole, { color: string; bg: string }> = {
  chair: { color: "var(--secondary)", bg: "var(--secondary-soft)" },
  author: { color: "var(--primary)", bg: "var(--primary-soft)" },
  reviewer: { color: "var(--success-ink)", bg: "var(--success-soft)" },
  committee: { color: "var(--cat-virtual)", bg: "var(--cat-virtual-soft)" },
};
const PIN_KEY = "smartconferu.sidebarPinned";

/* The menu is a slim icon rail by default (the page gets the whole width) and opens over the page while the mouse is on it; "Keep menu open" pins it beside the page, a choice kept in this browser (localStorage can be unavailable: then it holds until the page is reloaded). */
const COLLAPSE_EVENT = "smartconferu:sidebar-collapsed";
const subscribeCollapsed = (notify: () => void) => {
  window.addEventListener(COLLAPSE_EVENT, notify);
  window.addEventListener("storage", notify);
  return () => { window.removeEventListener(COLLAPSE_EVENT, notify); window.removeEventListener("storage", notify); };
};
/* A page can fold the menu away while it is open (the review form needs the width); this is not remembered, and the saved choice is back on leaving. */
let foldedByPage = false;
/* The guided tour opens the menu for a while in one conference (its id); this is not remembered either, and the person's own choice is back when the tour ends or is paused. */
let openForTour: string | null = null;
/* The choice when it could not be saved (storage off or full). */
let unsavedPin: boolean | null = null;
const readPinned = () => { if (unsavedPin !== null) return unsavedPin; try { return window.localStorage.getItem(PIN_KEY) === "1"; } catch { return false; } };
const readCollapsed = (tourSlug: string | null) => { if (openForTour !== null && openForTour === tourSlug) return false; return foldedByPage || !readPinned(); };
const notifyCollapsed = () => window.dispatchEvent(new Event(COLLAPSE_EVENT));
/** The person's own choice: it ends whatever a page or the tour had set for now. */
const setPinned = (v: boolean) => {
  foldedByPage = false;
  openForTour = null;
  try { window.localStorage.setItem(PIN_KEY, v ? "1" : "0"); unsavedPin = null; } catch { unsavedPin = v; }
  notifyCollapsed();
};

/** Tells the top bar how much room the menu takes on desktop (the rules for html[data-workspace] in globals.css). An effect and not a :has() rule, because pages kept in the background stay in the document. */
function useWorkspaceChrome(menu: "rail" | "open") {
  useLayoutEffect(() => {
    document.documentElement.dataset.workspace = menu;
    return () => { delete document.documentElement.dataset.workspace; };
  }, [menu]);
}

/** Initials tile standing in for a conference logo ("ICTCS 2026" → "IC"). */
export function ConferenceMonogram({ acronym, size = 40, logoUrl, onTint = false }: { acronym: string; size?: number; /** The conference's own logo, when it has one (drawn instead of the initials). */ logoUrl?: string; /** On a tinted banner the tile is white. */ onTint?: boolean }) {
  const initials = acronym.replace(/[^A-Za-z]/g, "").slice(0, 2).toUpperCase() || "C";
  // eslint-disable-next-line @next/next/no-img-element
  if (logoUrl) return <div aria-hidden="true" style={{ width: size, height: size, borderRadius: Math.round(size * 0.26), border: "1px solid var(--border)" }} className="flex shrink-0 items-center justify-center overflow-hidden bg-white p-[0.1875rem]"><img src={logoUrl} alt="" className="max-h-full max-w-full object-contain" /></div>;
  if (onTint) return <div aria-hidden="true" style={{ width: size, height: size, borderRadius: Math.round(size * 0.26), fontSize: Math.round(size * 0.34), letterSpacing: "-0.02em" }} className="flex shrink-0 items-center justify-center bg-white font-extrabold text-primary shadow-sm">{initials}</div>;
  return (
    <div aria-hidden="true" style={{ width: size, height: size, borderRadius: Math.round(size * 0.26), fontSize: Math.round(size * 0.34), letterSpacing: "-0.02em" }} className="flex shrink-0 items-center justify-center bg-primary-soft font-extrabold text-primary">
      {initials}
    </div>
  );
}

function useOutsideClose(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (ev: MouseEvent) => { if (ref.current && !ref.current.contains(ev.target as Node)) close(); };
    const onKey = (ev: KeyboardEvent) => { if (ev.key === "Escape") close(); };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open, close]);
  return ref;
}

function RoleSwitcher({ roles, active, slug, compact }: { roles: ConferenceRole[]; active: WorkspaceRole; slug: string; compact: boolean }) {
  const [open, setOpen] = useState(false);
  const ref = useOutsideClose(open, () => setOpen(false));
  const box = "flex h-8 w-full items-center whitespace-nowrap rounded-lg border border-line bg-white px-2.5 text-xs font-semibold text-ink-soft";
  // Beside "Switch conference" only the role's name fits; alone on the row it says "Viewing as".
  const label = <span className="font-bold text-navy">{ROLE_LABEL[active]}</span>;
  if (roles.length <= 1) return <div title={`Viewing as ${ROLE_LABEL[active]}`} className={compact ? "shrink-0" : "flex-1"}><div className={box}>{compact ? <span className="sr-only">Viewing as </span> : <span className="mr-1">Viewing as</span>}{label}</div></div>;
  return (
    <div ref={ref} className={`relative ${compact ? "shrink-0" : "flex-1"}`}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open} title={`Viewing as ${ROLE_LABEL[active]} — switch role`} className={`${box} justify-between gap-1.5 transition-colors hover:border-primary-soft-border`}>
        <span><span className={compact ? "sr-only" : undefined}>Viewing as </span>{label}</span>
        <ChevronDown size="0.8125rem" aria-hidden="true" className={`shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div role="menu" className="absolute z-20 mt-1.5 w-full min-w-[12rem] overflow-hidden rounded-xl border border-line bg-white p-1 shadow-pop">
          <div className="border-b border-muted px-3 py-2 text-xs font-semibold text-ink-faint">Switch role for this conference</div>
          {roles.map((r) => {
            const on = r === active;
            const cls = "flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors hover:bg-canvas";
            if (on) return <span key={r} role="menuitem" aria-current="true" style={{ background: ROLE_COLOR[r].bg, color: ROLE_COLOR[r].color }} className={cls}>{ROLE_LABEL[r]}<Check size="0.8125rem" aria-hidden="true" /></span>;
            const { href, external } = roleLanding(slug, r);
            return external
              ? <a key={r} role="menuitem" href={href} className={`${cls} text-ink`}>{ROLE_LABEL[r]}</a>
              : <Link key={r} role="menuitem" href={href} onClick={() => setOpen(false)} className={`${cls} text-ink`}>{ROLE_LABEL[r]}</Link>;
          })}
        </div>
      )}
    </div>
  );
}

function ConferenceSwitcher({ others, role }: { others: Conference[]; role: WorkspaceRole }) {
  const [open, setOpen] = useState(false);
  const ref = useOutsideClose(open, () => setOpen(false));
  if (!others.length) return null;
  return (
    <div ref={ref} className="relative min-w-0 flex-1">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-haspopup="listbox" aria-expanded={open} className="flex h-8 w-full items-center justify-between gap-1 whitespace-nowrap rounded-lg border border-primary-soft-border bg-primary-soft px-2 text-xs font-bold text-primary-hover transition hover:brightness-95">
        <span className="inline-flex items-center gap-1.5"><ArrowLeftRight size="0.8125rem" aria-hidden="true" /> Switch conference</span>
        <ChevronDown size="0.8125rem" aria-hidden="true" className={`shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <ul role="listbox" aria-label="Your conferences" className="absolute right-0 z-30 mt-1.5 max-h-72 w-full min-w-[15rem] overflow-y-auto rounded-xl border border-line bg-white p-1 shadow-pop">
          <li className="list-none border-b border-muted px-3 py-2 text-xs font-semibold text-ink-faint">Your conferences as {ROLE_LABEL[role].toLowerCase()}</li>
          {others.map((c) => {
            const { href, external } = roleLanding(c.id, role);
            const cls = "flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left transition-colors hover:bg-slate-50";
            const inner = (
              <>
                <ConferenceMonogram acronym={c.acronym} size={26} />
                <span className="min-w-0">
                  <span className="block truncate text-[0.8125rem] font-bold leading-tight text-navy">{c.acronym}</span>
                  <span className="block truncate text-[0.7188rem] leading-tight text-ink-muted">{c.name}</span>
                </span>
              </>
            );
            return (
              <li key={c.id} role="option" aria-selected="false" className="list-none">
                {external ? <a href={href} className={cls}>{inner}</a> : <Link href={href} onClick={() => setOpen(false)} className={cls}>{inner}</Link>}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

const PANEL = { borderRight: "1px solid #E7E2F5", background: "linear-gradient(180deg, #F5F3FF 0%, #F8F7FC 100%)" } as const;
const TILE_OFF = { background: "#FFFFFF", color: "var(--primary)", boxShadow: "0 1px 2px rgba(15,23,42,0.06)" } as const;
const TILE_ON = { background: "rgba(255,255,255,0.18)", color: "#FFFFFF" } as const;
const ACTIVE = { background: "var(--primary)", color: "#FFFFFF", boxShadow: "0 6px 16px -6px rgba(124, 58, 237,0.55)" } as const;

/** The menu item (and, inside a group, the child) that is lit: "overview", or "submissions/list". */
export type ActiveKey = string | null;

export interface ShellProps {
  role: WorkspaceRole;
  conference: Conference;
  roles: ConferenceRole[];
  /** The user's other conferences in the same role. */
  others: Conference[];
  active: ActiveKey;
  /** The conference runs these screening steps (Conference Settings › Submissions); both are on by default. */
  screening?: { initialCheck: boolean; plagiarism: boolean };
  /** Fold the menu away while this page is open (not remembered). */
  foldMenu?: boolean;
  children: ReactNode;
}

/** Keeps the room of the paused tour's bar while the tour loads, so the page does not move when the bar is drawn. */
const TourBarRoom = ({ slug }: { slug: string }) => (tourUnderWay(slug)?.mode === "paused" ? <div aria-hidden="true" data-tour-bar-room="" style={{ height: barHeight(), background: "linear-gradient(90deg, var(--primary), #8B5CF6)" }} /> : null);

const isOn = (active: ActiveKey, key: string, childKey?: string) => active === (childKey ? `${key}/${childKey}` : key);
const groupOn = (active: ActiveKey, item: MenuItem) => (item.children ?? []).some((c) => isOn(active, item.key, c.key));

function ItemLink({ item, slug, on, className, style, onNavigate, children, label, current, tour, menuKey }: { item: Pick<MenuItem, "app" | "key" | "label">; tour?: string; /** The same entry in the rail and in the full menu (see focusNext). */ menuKey?: string; slug: string; on: boolean; className: string; style?: React.CSSProperties; onNavigate?: () => void; children: ReactNode; label?: string; current?: boolean }) {
  const { href, external } = hrefOf(item, slug);
  return external
    ? <a href={href} aria-label={label} title={label} style={style} className={className} data-tour={tour} data-menu-item={menuKey}>{children}</a>
    // The charts page carries a ~110 KB (compressed) charts library: it is fetched when opened, not in the background of every other page.
    : <Link href={href} prefetch={item.key === "analytics" ? false : undefined} aria-label={label} title={label} aria-current={on || current ? "page" : undefined} style={style} className={className} onClick={onNavigate} data-tour={tour} data-menu-item={menuKey}>{children}</Link>;
}

export function ConferenceShell({ role, conference, roles, others, active, screening = { initialCheck: true, plagiarism: true }, foldMenu = false, children }: ShellProps) {
  const [sideOpen, setSideOpen] = useState(false);
  // The tour module is fetched once the page has had time to show (2.5 s), or at once when the chair asks for it; a press before it has
  // loaded is played when it is ready (tour-events). On a slow phone this keeps it from competing with the page's own data.
  const [tourOn, setTourOn] = useState(false);
  // A tour under way in this tab is there at once (before the page is painted, so nothing moves down later).
  useLayoutEffect(() => { if (role === "chair" && tourUnderWay(conference.id)) setTourOn(true); }, [role, conference.id]); // eslint-disable-line react-hooks/set-state-in-effect
  useEffect(() => {
    if (role !== "chair" || tourOn) return undefined;
    const on = () => setTourOn(true);
    const t = setTimeout(on, 2500);
    window.addEventListener(START_EVENT, on);
    window.addEventListener(SETUP_OPEN_EVENT, on);
    return () => { clearTimeout(t); window.removeEventListener(START_EVENT, on); window.removeEventListener(SETUP_OPEN_EVENT, on); };
  }, [role, tourOn]);
  const tourSlug = role === "chair" ? conference.id : null; // only a chair has the tour
  const collapsed = useSyncExternalStore(subscribeCollapsed, () => readCollapsed(tourSlug), () => true);
  useEffect(() => {
    if (!foldMenu) return undefined;
    foldedByPage = true;
    openForTour = null;
    notifyCollapsed();
    return () => { foldedByPage = false; notifyCollapsed(); };
  }, [foldMenu]);
  const slug = conference.id;
  // A chair whose required setup is not finished (and whose Call for Papers is not out) has the menu locked except Conference Settings, with a card that opens the checklist.
  const setup = useConferenceSetup(slug, role === "chair");
  const locked = role === "chair" && setupLocked(setup);
  // Updates (the notifications of this conference) stays open too: a chair must not lose a request or a message because the setup is not finished.
  const off = (key: string) => locked && key !== "settings" && key !== "updates";
  // The lock also holds for a typed or bookmarked address: while the menu is locked only Conference Settings (and Updates) opens; any other page sends the chair there.
  const router = useRouter();
  const blocked = locked && !(active ?? "").startsWith("settings") && active !== "updates";
  // Until we know whether the menu is locked, a chair page shows a placeholder instead of the page (otherwise a locked page would flash open before the check answers). If the check never answers, the page opens after a few seconds.
  const [gaveUp, setGaveUp] = useState(false);
  useEffect(() => {
    if (role !== "chair" || setup.ready) return undefined;
    const t = setTimeout(() => setGaveUp(true), 6000);
    return () => clearTimeout(t);
  }, [role, setup.ready]);
  const checking = role === "chair" && !setup.ready && !gaveUp;
  useEffect(() => { if (blocked) router.replace(`/chair/${encodeURIComponent(slug)}/settings`); }, [blocked, router, slug]);
  const LOCK_TITLE = "Finish setting up your conference to unlock this";
  const features = usePlatformFeatures();
  const items: MenuItem[] = MENUS[role]
    .map((i) => (i.children ? { ...i, children: i.children.filter((c) => (!c.screening || screening[c.screening]) && (!c.feature || features[c.feature])) } : i))
    .filter((i) => !i.children || i.children.length > 0);
  // Everything not available yet (switched off in lib/config.ts, or announced only) is listed together at the bottom, under "Coming soon".
  const menuItems = items.filter((i) => !i.soon);
  const soonEntries: Array<{ key?: string; label: string; icon: LucideIcon }> = [...items.filter((i) => i.soon).map((i) => ({ key: i.key, label: i.label, icon: i.icon as LucideIcon })), ...SOON[role]].sort((a, b) => { const rank = (k?: string) => { const i = SOON_ORDER.indexOf(k ?? ""); return i < 0 ? SOON_ORDER.length : i; }; return rank(a.key) - rank(b.key); });
  // One group is open at a time, so the menu stays short enough to show without scrolling: the current page's group at first (undefined), then the one the person opens (null: none).
  const [openKey, setOpenKey] = useState<string | null | undefined>(undefined);
  const groupOpen = (item: MenuItem) => (openKey === undefined ? groupOn(active, item) : openKey === item.key);
  const toggle = (item: MenuItem, el: HTMLElement) => {
    setOpenKey(groupOpen(item) ? null : item.key);
    // On a very short window the list still scrolls: bring the pages of the opened group into view.
    requestAnimationFrame(() => el.parentElement?.scrollIntoView({ block: "nearest" }));
  };

  // The guided tour points at menu items: it asks the shell to open a group, bring a hidden menu back, or open the drawer on a small screen. When it ends or is paused, the menu goes back to how the person had it.
  const drawerByTour = useRef(false);
  // On a short screen (a phone on its side) the conference bar makes room while the person scrolls down, and while the tour points at the page; scrolling up brings it back.
  const [barAway, setBarAway] = useState(false);
  const tourOnPage = useRef(false);
  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = Math.max(0, window.scrollY);
      if (Math.abs(y - last) < 8) return;
      setBarAway(tourOnPage.current || (y > last && y > 64));
      last = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => {
    const openGroup = (e: Event) => { const key = (e as CustomEvent<string>).detail; setOpenKey(key); };
    const expand = () => { openForTour = tourSlug; notifyCollapsed(); };
    const openDrawer = () => { drawerByTour.current = true; setSideOpen(true); };
    const closeDrawer = () => { drawerByTour.current = false; setSideOpen(false); tourOnPage.current = true; setBarAway(true); };
    const release = () => {
      if (openForTour !== null) { openForTour = null; notifyCollapsed(); }
      if (drawerByTour.current) { drawerByTour.current = false; setSideOpen(false); }
      tourOnPage.current = false;
      setBarAway(false);
    };
    window.addEventListener("conference-sidebar-open-group", openGroup);
    window.addEventListener("conference-sidebar-expand", expand);
    window.addEventListener("conference-sidebar-open", openDrawer);
    window.addEventListener("conference-sidebar-close", closeDrawer);
    window.addEventListener("conference-sidebar-release", release);
    return () => { window.removeEventListener("conference-sidebar-open-group", openGroup); window.removeEventListener("conference-sidebar-expand", expand); window.removeEventListener("conference-sidebar-open", openDrawer); window.removeEventListener("conference-sidebar-close", closeDrawer); window.removeEventListener("conference-sidebar-release", release); };
  }, [tourSlug]);
  useEffect(() => {
    if (!sideOpen) return undefined;
    const onKey = (ev: KeyboardEvent) => { if (ev.key === "Escape") setSideOpen(false); };
    document.addEventListener("keydown", onKey);
    // A tablet turned to landscape has no drawer any more: the rail (or the pinned menu) takes over.
    const wide = window.matchMedia("(min-width: 64rem)");
    const onWide = () => { if (wide.matches) setSideOpen(false); };
    wide.addEventListener("change", onWide);
    return () => { document.removeEventListener("keydown", onKey); wide.removeEventListener("change", onWide); };
  }, [sideOpen]);

  const here = (() => {
    for (const i of items) {
      if (isOn(active, i.key)) return i.label;
      const c = i.children?.find((x) => isOn(active, i.key, x.key));
      if (c) return `${i.label} › ${c.label}`;
    }
    return "";
  })();
  const roleName = ROLE_LABEL[role];
  const rail = collapsed && !sideOpen;
  useWorkspaceChrome(collapsed ? "rail" : "open");
  // The mouse on the rail (or tabbing into its icons, or tapping a group) opens the full menu over the page; leaving it closes the menu again.
  const [hover, setHover] = useState(false);
  if (hover && !rail) setHover(false); // the rail is gone without a mouse-leave: it must not come back with the menu already open over it
  useEffect(() => { setHover(false); }, [active]); // eslint-disable-line react-hooks/set-state-in-effect -- the menu closes when a page is chosen
  const leaveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const enter = () => { clearTimeout(leaveTimer.current); setHover(true); };
  const leave = () => { clearTimeout(leaveTimer.current); leaveTimer.current = setTimeout(() => setHover(false), 180); };
  const railRef = useRef<HTMLDivElement>(null);
  const flyoutRef = useRef<HTMLDivElement>(null);
  // "Keep menu open" on the rail, or "Hide menu" in the pinned menu: whichever is on the page.
  const toggleRef = useRef<HTMLButtonElement>(null);
  // Where the keyboard goes once the menu has changed: "toggle", or the same entry in the menu that just opened over the rail (its icons are covered then).
  const focusNext = useRef<string | null>(null);
  useLayoutEffect(() => {
    const to = focusNext.current;
    focusNext.current = null;
    if (to === "toggle") toggleRef.current?.focus({ preventScroll: true });
    else if (to) flyoutRef.current?.querySelector<HTMLElement>(`[data-menu-item="${to}"]`)?.focus();
  }, [rail, hover]);
  const keepOpen = (v: boolean) => { focusNext.current = "toggle"; setSideOpen(false); setPinned(v); };
  // The rail's own button never opens the menu over itself, so it can be clicked, tapped and focused (focus also comes back to it after "Hide menu").
  const onRailPointer = (e: React.PointerEvent) => { if (e.pointerType === "mouse" && !toggleRef.current?.contains(e.target as Node)) enter(); };
  const onRailFocus = (e: React.FocusEvent) => {
    const el = e.target as HTMLElement;
    if (flyoutRef.current?.contains(el)) { enter(); return; }
    if (el === toggleRef.current || !el.matches(":focus-visible")) return; // a tap on an icon just follows it
    focusNext.current = el.dataset.menuItem ?? null;
    enter();
  };
  // A menu opened by tap or keyboard has no mouse to leave it: a press elsewhere or Escape closes it.
  useEffect(() => {
    if (!hover) return undefined;
    const onDown = (ev: PointerEvent) => { if (!railRef.current?.contains(ev.target as Node)) setHover(false); };
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key !== "Escape" || flyoutRef.current?.querySelector('[aria-haspopup][aria-expanded="true"]')) return; // Escape closes an open role / conference list first
      if (flyoutRef.current?.contains(document.activeElement)) focusNext.current = "toggle";
      setHover(false);
    };
    document.addEventListener("pointerdown", onDown, true);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("pointerdown", onDown, true); document.removeEventListener("keydown", onKey); };
  }, [hover]);
  // Rail and menu have their own keys: were one turned into the other, the browser would report the mouse as still over the narrow rail after "Hide menu".
  // On a short screen (a phone or tablet on its side) the whole panel scrolls: the list alone would be a few pixels high.
  // The height left over once the whole menu fits with its longest group (Conference Settings) open, 53rem, or 60rem with the setup card. The rows and icons share it, so the
  // menu is roomy on a tall window and tightens on a short one instead of scrolling. It does not depend on which group is open, so the rows never change size on a click.
  const menuRoom = { "--menu-room": `clamp(0rem, 100dvh - ${locked ? 60 : 53}rem, 12rem)` } as React.CSSProperties;
  const fullMenu = (flyout: boolean) => (
    <div key="menu" id={flyout ? undefined : "conference-sidebar"} style={{ ...PANEL, ...menuRoom }} className={flyout ? "flex h-dvh w-72 flex-col shadow-2xl [@media(max-height:640px)]:overflow-y-auto" : `h-[calc(100dvh-4rem)] w-72 max-w-[86vw] shrink-0 flex-col overscroll-contain [@media(max-height:640px)]:overflow-y-auto lg:sticky lg:top-0 lg:z-[21] lg:mt-[calc(-4rem-1px)] lg:flex lg:h-dvh lg:shadow-none ${sideOpen ? "fixed left-0 top-16 z-40 flex shadow-2xl" : "hidden"}`}>
      {/* The Smartconferu logo, on the same line as the top bar (below lg the top bar itself shows it). */}
      <div className="hidden h-[calc(4rem+1px)] shrink-0 items-center justify-between gap-1 border-b border-[#E7E2F5] pl-4 pr-3 lg:flex">
        <Link href="/dashboard" aria-label="Smartconferu home" className="shrink-0 transition-opacity hover:opacity-85">
          <Image src="/smartconferu-lockup.png" alt="Smartconferu" width={127} height={32} className="h-8 w-auto" />
        </Link>
        <button ref={flyout ? undefined : toggleRef} type="button" onClick={() => keepOpen(flyout)} aria-label={flyout ? "Keep menu open" : "Hide menu"} title={flyout ? "Keep menu open" : "Hide menu"} aria-expanded={flyout ? undefined : true} aria-controls="conference-sidebar" className="hidden h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-primary transition-colors hover:bg-white lg:inline-flex">
          {flyout ? <Pin size="1rem" aria-hidden="true" /> : <PanelLeftClose size="1.0625rem" aria-hidden="true" />}
        </button>
      </div>
      <div title={`${conference.acronym} — ${conference.name}`} className="flex shrink-0 items-center gap-2.5 px-4 pt-2.5">
        <ConferenceMonogram acronym={conference.acronym} size={36} logoUrl={conference.logoUrl} onTint />
        <div className="min-w-0">
          <div className="truncate text-[0.9375rem] font-extrabold leading-tight tracking-tight text-navy">{conference.acronym}</div>
          <div className="line-clamp-2 text-[0.6875rem] leading-tight text-ink-muted">{conference.name}</div>
        </div>
      </div>
      <div className="relative z-20 flex shrink-0 gap-1.5 px-4 pb-[calc(0.375rem+var(--menu-room)*0.03)] pt-2">
        <RoleSwitcher roles={roles} active={role} slug={slug} compact={others.length > 0} />
        <ConferenceSwitcher others={others} role={role} />
      </div>
      {locked && (
        <div className="px-4 pt-1">
          <button type="button" onClick={() => { setSideOpen(false); openSetupGuide(); }} style={{ border: "1px solid var(--primary-soft-border)", boxShadow: "0 1px 3px rgba(15,23,42,0.05)" }} className="w-full cursor-pointer rounded-2xl bg-white px-4 py-3 text-left transition-colors hover:bg-primary-soft">
            <span className="flex items-center gap-1.5 text-[0.8125rem] font-bold text-primary"><Sparkles size="0.875rem" aria-hidden="true" /> {readTourState(slug).welcomed ? "Resume setup" : "Finish setup"} <ChevronRight size="0.875rem" aria-hidden="true" className="ml-auto" /></span>
            <span className="mt-0.5 block text-xs text-ink-muted">Required {setup.done} of {setup.total}</span>
            <span className="mt-0.5 block text-[0.6875rem] text-ink-faint">The menu unlocks when the required items are done</span>
            <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-muted"><span style={{ width: `${Math.round((setup.done / setup.total) * 100)}%` }} className="block h-full rounded-full bg-primary transition-all" /></span>
          </button>
        </div>
      )}
      <nav aria-label="Conference menu" className="flex-1 space-y-0.5 overflow-y-auto px-4 pb-2 pt-1 [@media(max-height:640px)]:flex-none [@media(max-height:640px)]:overflow-visible">
        {menuItems.map((item) => {
          const Icon = item.icon as LucideIcon;
          if (item.soon) {
            return (
              <div key={item.key} data-tour={`nav-${item.key}`} title={`${item.label} — coming soon`} aria-disabled="true" className="flex w-full cursor-not-allowed items-center gap-2.5 rounded-lg px-2 py-[calc(0.3125rem+var(--menu-room)*0.02)] max-lg:py-2 text-[0.8438rem] font-semibold text-[#A39AC0]">
                <span className="flex h-[calc(1.625rem+var(--menu-room)*0.03)] w-[calc(1.625rem+var(--menu-room)*0.03)] shrink-0 items-center justify-center rounded-md bg-white/60"><Icon size="0.9375rem" aria-hidden="true" /></span>
                <span className="flex-1">{item.label}</span>
                <SoonBadge />
              </div>
            );
          }
          if (item.children) {
            const lockedGroup = off(item.key);
            const open = groupOpen(item) && !lockedGroup;
            const gOn = groupOn(active, item) && !lockedGroup;
            return (
              <div key={item.key}>
                <button type="button" onClick={(e) => toggle(item, e.currentTarget)} disabled={lockedGroup} title={lockedGroup ? LOCK_TITLE : undefined} aria-expanded={open} data-tour={`nav-${item.key}`} data-menu-item={item.key} style={gOn ? { color: "var(--primary)", background: "#FFFFFF", boxShadow: "0 1px 3px rgba(15,23,42,0.06)" } : lockedGroup ? { opacity: 0.5 } : undefined} className={`flex w-full items-center gap-2.5 rounded-lg px-2 py-[calc(0.3125rem+var(--menu-room)*0.02)] max-lg:py-2 text-left text-[0.8438rem] font-semibold transition-colors ${lockedGroup ? "cursor-not-allowed" : "hover:bg-white"} ${gOn ? "" : "text-[#334155]"}`}>
                  <span style={TILE_OFF} className="flex h-[calc(1.625rem+var(--menu-room)*0.03)] w-[calc(1.625rem+var(--menu-room)*0.03)] shrink-0 items-center justify-center rounded-md"><Icon size="0.9375rem" aria-hidden="true" /></span>
                  <span className="flex-1">{item.label}</span>
                  {lockedGroup ? <Lock size="0.8125rem" aria-hidden="true" className="shrink-0" /> : open ? <ChevronDown size="0.9375rem" aria-hidden="true" className="shrink-0 opacity-70" /> : <ChevronRight size="0.9375rem" aria-hidden="true" className="shrink-0 opacity-70" />}
                </button>
                {open && (
                  <div className="mb-1 ml-5 mt-0.5 border-l-2 border-[#E2DBF5] pl-2.5">
                    {item.children.map((child) => {
                      const cOn = isOn(active, item.key, child.key);
                      return (
                        <ItemLink key={child.key} item={child} slug={slug} on={cOn} tour={`nav-${item.key}-${child.key}`} onNavigate={() => setSideOpen(false)} style={cOn ? { color: "var(--primary)", background: "#FFFFFF", boxShadow: "0 1px 3px rgba(15,23,42,0.08)" } : undefined} className={`flex w-full items-center gap-2 rounded-md px-2.5 py-[calc(0.25rem+var(--menu-room)*0.0175)] max-lg:py-2 text-left text-[0.7813rem] font-semibold transition-colors hover:bg-white ${cOn ? "" : "text-[#475569]"}`}>
                          <span aria-hidden="true" style={{ background: cOn ? "var(--primary)" : "#CFC5E8" }} className="h-1.5 w-1.5 shrink-0 rounded-full" />
                          {child.label}
                        </ItemLink>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          }
          const on = isOn(active, item.key) && !off(item.key);
          if (off(item.key)) {
            return (
              <button key={item.key} type="button" disabled data-tour={`nav-${item.key}`} title={LOCK_TITLE} style={{ color: "#334155", opacity: 0.5 }} className="flex w-full cursor-not-allowed items-center gap-2.5 rounded-lg px-2 py-[calc(0.3125rem+var(--menu-room)*0.02)] max-lg:py-2 text-left text-[0.8438rem] font-semibold">
                <span style={TILE_OFF} className="flex h-[calc(1.625rem+var(--menu-room)*0.03)] w-[calc(1.625rem+var(--menu-room)*0.03)] shrink-0 items-center justify-center rounded-md"><Icon size="0.9375rem" aria-hidden="true" /></span>
                <span className="flex-1">{item.label}</span>
                <Lock size="0.8125rem" aria-hidden="true" className="shrink-0" />
              </button>
            );
          }
          return (
            <ItemLink key={item.key} item={item} slug={slug} on={on} tour={`nav-${item.key}`} menuKey={item.key} onNavigate={() => setSideOpen(false)} style={on ? ACTIVE : undefined} className={`flex w-full items-center gap-2.5 rounded-lg px-2 py-[calc(0.3125rem+var(--menu-room)*0.02)] max-lg:py-2 text-left text-[0.8438rem] font-semibold transition-colors ${on ? "" : "text-[#334155] hover:bg-white"}`}>
              <span style={on ? TILE_ON : TILE_OFF} className="flex h-[calc(1.625rem+var(--menu-room)*0.03)] w-[calc(1.625rem+var(--menu-room)*0.03)] shrink-0 items-center justify-center rounded-md"><Icon size="0.9375rem" aria-hidden="true" /></span>
              <span className="flex-1">{item.label}</span>
            </ItemLink>
          );
        })}
        {soonEntries.length > 0 && (
          <>
            <div className="mx-2 my-2 border-t border-[#E7E2F5]" />
            <div className="mb-0.5 px-2 text-[0.6563rem] font-bold uppercase tracking-wider text-[#9389B2]">Coming soon</div>
            <div className="grid grid-cols-2">
              {soonEntries.map((s) => (
                <div key={s.label} data-tour={s.key ? `nav-${s.key}` : undefined} title={`${s.label} — coming soon`} className="flex min-w-0 cursor-not-allowed items-center gap-1 py-[calc(0.25rem+var(--menu-room)*0.008)] pl-2 text-[0.7188rem] font-semibold text-[#A39AC0]">
                  <s.icon size="0.8125rem" aria-hidden="true" className="shrink-0" />
                  <span className="truncate">{s.label}</span>
                </div>
              ))}
            </div>
          </>
        )}
      </nav>
      <div className="mt-auto flex shrink-0 items-center gap-1 border-t border-[#E7E2F5] px-3 py-1.5">
        {role === "chair" && <button type="button" onClick={() => { setSideOpen(false); startConferenceTour(); }} data-tour="take-tour" data-menu-item="take-tour" className="flex flex-1 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-2 py-2 text-xs font-bold text-primary transition-colors hover:bg-white"><HelpCircle size="0.9375rem" className="shrink-0" aria-hidden="true" /> Take a tour</button>}
        <Link href="/dashboard" data-menu-item="my-conferences" className="flex flex-1 items-center gap-1.5 whitespace-nowrap rounded-lg px-2 py-2 text-xs font-semibold text-ink-soft transition-colors hover:bg-white hover:text-navy">
          <ChevronLeft size="0.9375rem" className="shrink-0" aria-hidden="true" /> My Conferences
        </Link>
      </div>
    </div>
  );

  return (
    <div data-conference-shell="" className="flex items-start">
      {rail ? (
        <div key="rail" ref={railRef} id="conference-sidebar" style={PANEL} onPointerOver={onRailPointer} onPointerLeave={(e) => { if (e.pointerType === "mouse") leave(); }} onFocus={onRailFocus} onBlur={(e) => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget as Node)) leave(); }} className={`sticky top-0 mt-[calc(-4rem-1px)] hidden h-dvh w-[4.75rem] shrink-0 lg:block ${hover ? "z-[95]" : "z-[21]"}`}>
          {/* Covered by the full menu while that is open, so out of reach of the keyboard and screen readers then. */}
          <div inert={hover} className="flex h-full w-full flex-col items-center">
            <Link href="/dashboard" aria-label="Smartconferu home" title="Smartconferu home" className="flex h-[calc(4rem+1px)] w-full shrink-0 items-center justify-center border-b border-[#E7E2F5]"><Image src="/smartconferu-mark.png" alt="" width={34} height={34} className="h-8 w-8 object-contain" /></Link>
            <div className="py-2" title={`${conference.acronym} — ${conference.name}`}><ConferenceMonogram acronym={conference.acronym} size={36} logoUrl={conference.logoUrl} onTint /></div>
            <button ref={toggleRef} type="button" onClick={() => keepOpen(true)} aria-label="Keep menu open" aria-expanded="false" aria-controls="conference-sidebar" title="Keep menu open" className="flex h-10 w-[3.25rem] shrink-0 cursor-pointer flex-col items-center justify-center rounded-xl border border-primary-soft-border bg-white text-primary transition-colors hover:bg-primary-soft">
              <MenuIcon size="1.0625rem" aria-hidden="true" /><span className="text-[0.6563rem] font-bold leading-tight">Menu</span>
            </button>
            <nav aria-label="Conference menu" className="flex w-full flex-1 flex-col items-center space-y-1 overflow-y-auto px-3 pb-2 pt-2">
              {menuItems.map((item) => {
                const Icon = item.icon as LucideIcon;
                const on = item.children ? groupOn(active, item) : isOn(active, item.key);
                const cls = `flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors ${on ? "" : "hover:bg-primary-soft"}`;
                const style = on ? ACTIVE : TILE_OFF;
                if (item.soon) return <span key={item.key} role="img" aria-label={`${item.label} — coming soon`} title={`${item.label} — coming soon`} data-tour={`nav-${item.key}`} className="relative flex h-9 w-9 shrink-0 cursor-not-allowed items-center justify-center rounded-xl bg-white/60 text-[#A39AC0]"><Icon size="1.125rem" aria-hidden="true" /><SoonDot /></span>;
                if (off(item.key)) return <button key={item.key} type="button" disabled aria-label={item.label} title={LOCK_TITLE} style={{ ...TILE_OFF, opacity: 0.5 }} className="flex h-9 w-9 shrink-0 cursor-not-allowed items-center justify-center rounded-xl"><Icon size="1.125rem" aria-hidden="true" /></button>;
                // A group's icon opens the full menu with that group expanded.
                if (item.children) {
                  return <button key={item.key} type="button" aria-label={item.label} title={item.label} data-tour={`nav-${item.key}`} data-menu-item={item.key} style={style} className={cls} onClick={() => { setOpenKey(item.key); focusNext.current = item.key; enter(); }}><Icon size="1.125rem" aria-hidden="true" /></button>;
                }
                return <ItemLink key={item.key} item={item} slug={slug} on={on} label={item.label} menuKey={item.key} className={cls} style={style}><Icon size="1.125rem" aria-hidden="true" /></ItemLink>;
              })}
              {soonEntries.length > 0 && (
                <>
                  <div className="my-1.5 w-8 border-t border-[#E7E2F5]" />
                  {soonEntries.map((s) => <span key={s.label} data-tour={s.key ? `nav-${s.key}` : undefined} role="img" aria-label={`${s.label} — coming soon`} title={`${s.label} — coming soon`} className="relative flex h-9 w-9 shrink-0 cursor-not-allowed items-center justify-center rounded-xl bg-white/60 text-[#A39AC0]"><s.icon size="1.125rem" aria-hidden="true" /><SoonDot /></span>)}
                </>
              )}
            </nav>
            <div className="flex w-full shrink-0 flex-col items-center gap-0.5 border-t border-[#E7E2F5] py-1.5">
              {role === "chair" && <button type="button" onClick={() => startConferenceTour()} data-menu-item="take-tour" aria-label="Take a tour" title="Take a tour" className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-primary transition-colors hover:bg-white"><HelpCircle size="1.125rem" aria-hidden="true" /></button>}
              <Link href="/dashboard" data-menu-item="my-conferences" aria-label="My Conferences" title="My Conferences" className="flex h-9 w-9 items-center justify-center rounded-xl text-ink-soft transition-colors hover:bg-white hover:text-navy"><ChevronLeft size="1.125rem" aria-hidden="true" /></Link>
            </div>
          </div>
          {hover && <div ref={flyoutRef} className="menu-flyout absolute left-0 top-0 z-40">{fullMenu(true)}</div>}
        </div>
      ) : (
        fullMenu(false)
      )}
      {sideOpen && <div aria-hidden="true" onClick={() => setSideOpen(false)} style={{ background: "rgba(15,23,42,0.35)" }} className="fixed inset-x-0 bottom-0 top-16 z-30 lg:hidden" />}
      {/* The page area: at most 1920px (so a 1920 screen is filled), centred in the space right of the menu (the menu itself stays at the screen's left edge). */}
      <div className="min-w-0 flex-1">
      {/* The tour's "paused" bar takes its own room above the page. */}
      {role === "chair" && tourOn && <Suspense fallback={<TourBarRoom slug={slug} />}><ConferenceTour slug={slug} acronym={conference.acronym} setup={setup} /></Suspense>}
      <div className="mx-auto w-full max-w-[120rem]">
        {/* Below lg: which conference and page you're on, and the button that opens its menu. */}
        <button type="button" onClick={() => setSideOpen(true)} aria-controls="conference-sidebar" aria-expanded={sideOpen} style={{ background: "rgba(245,243,255,0.96)", borderBottom: "1px solid #E7E2F5", backdropFilter: "blur(8px)" }} className={`sticky top-[calc(4rem+var(--tour-bar-h,0px))] z-10 flex w-full items-center gap-2.5 px-4 py-2.5 text-left transition-[translate,opacity] duration-200 motion-reduce:transition-none lg:hidden [@media(max-height:500px)]:py-1 ${barAway ? "[@media(max-height:500px)]:not-focus-visible:pointer-events-none [@media(max-height:500px)]:not-focus-visible:-translate-y-full [@media(max-height:500px)]:not-focus-visible:opacity-0" : ""}`}>
          <ConferenceMonogram acronym={conference.acronym} size={28} logoUrl={conference.logoUrl} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[0.8125rem] font-extrabold leading-tight text-navy">{conference.acronym}</span>
            <span className="block truncate text-[0.7188rem] font-semibold leading-tight text-ink-muted">{here ? `${here} · ` : ""}{roleName}</span>
          </span>
          <span className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-primary-soft-border bg-white px-2.5 text-[0.7813rem] font-bold text-primary"><MenuIcon size="0.9375rem" aria-hidden="true" /> Menu</span>
        </button>
        {checking ? (
          <div role="status" aria-label="Loading the page" className="p-4 sm:p-8"><div className="h-64 animate-pulse rounded-2xl border border-line bg-white" /></div>
        ) : blocked ? (
          <div role="status" className="p-4 sm:p-8">
            <div style={{ border: "1px solid var(--primary-soft-border)" }} className="mx-auto max-w-xl rounded-2xl bg-white p-8 text-center">
              <span className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-primary-soft text-primary"><Lock size="1.25rem" aria-hidden="true" /></span>
              <h1 className="text-lg font-extrabold text-navy">This page is locked for now</h1>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">Finish the required setup ({setup.done} of {setup.total} done) to unlock the menu. Taking you to Conference Settings…</p>
              <Link href={`/chair/${encodeURIComponent(slug)}/settings`} className="mt-4 inline-flex rounded-xl bg-primary px-4 py-2 text-sm font-bold text-white hover:bg-primary-hover">Open Conference Settings</Link>
            </div>
          </div>
        ) : children}
      </div>
      </div>
    </div>
  );
}

/** The frame while a workspace page loads: the menu's column stays in place (empty tiles), so neither the page nor the top bar moves when the data arrives. */
export function ConferenceShellSkeleton({ children }: { children: ReactNode }) {
  const collapsed = useSyncExternalStore(subscribeCollapsed, () => readCollapsed(null), () => true);
  useWorkspaceChrome(collapsed ? "rail" : "open");
  return (
    <div data-conference-shell="" className="flex items-start">
      <div aria-hidden="true" style={PANEL} className={`sticky top-0 z-[21] mt-[calc(-4rem-1px)] hidden h-dvh shrink-0 flex-col lg:flex ${collapsed ? "w-[4.75rem] items-center" : "w-72"}`}>
        <div className={`flex h-[calc(4rem+1px)] w-full shrink-0 items-center border-b border-[#E7E2F5] ${collapsed ? "justify-center" : "px-4"}`}><div className="h-9 w-9 animate-pulse rounded-lg bg-white" /></div>
        <div className={`flex flex-col gap-2 pt-4 ${collapsed ? "w-9" : "px-4"}`}>{Array.from({ length: 8 }, (_, i) => <div key={i} className="h-8 w-full animate-pulse rounded-lg bg-white/80" />)}</div>
      </div>
      <div className="min-w-0 flex-1"><div className="mx-auto w-full max-w-[120rem]">{children}</div></div>
    </div>
  );
}
