"use client";
/* The console frame: a dark sidebar (Dashboard; the approval queues with what waits, red once past the review promise; the platform's
   conferences, users and activity; setup lists; and, together at the bottom, what is coming soon), the header (menu, Ctrl K search,
   website home link, the notifications bell, account menu) and the main column. The admin's own account opens inside the console
   (/super-admin/account), never in the user app. */
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { WEBSITE_URL } from "@/lib/config";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import {
  BadgeCheck,
  Bell,
  Building2,
  CalendarPlus,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  FileCheck2,
  Hourglass,
  Landmark,
  LayoutDashboard,
  Library,
  LogOut,
  Mail,
  Megaphone,
  Settings2,
  Menu,
  MonitorX,
  Network,
  ScrollText,
  Search,
  Settings,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserCog,
  UserRound,
  Users,
} from "lucide-react";
import { useAdmin } from "../session";
import { get, post } from "../api";
import { NOTIFICATIONS_CHANGED } from "../notification-events";
import { actionOf } from "@/features/notifications/destinations";
import { whenLabel } from "@/features/notifications/grouping";
import { isLate, loadPending, type PendingItem, type QueueKey } from "../pending";
import { clearWelcome, fmtTrustDate, peekWelcome, trustedUntil } from "../trusted-device";
import { SearchPalette, type SearchPage } from "./search-palette";
import { StepUpHost } from "./step-up-dialog";
import { Avatar, SLA_DAYS, Toast, type Icon } from "./ui";

interface NavLink {
  href: string;
  label: string;
  icon: Icon;
  /** A queue: shows how many are waiting (red once one is past the promise). */
  queue?: QueueKey;
}
interface NavSection {
  caption: string | null;
  links: NavLink[];
}

/** The public website's home page. The user app's own pages do not open for a Super Admin account (they send it back to this console), so the header
 *  link goes to the website itself. */
const WEBSITE_HOME = WEBSITE_URL ? `${WEBSITE_URL}/` : "/";

const NAV: NavSection[] = [
  { caption: null, links: [{ href: "/super-admin", label: "Dashboard", icon: LayoutDashboard }] },
  {
    caption: "Approvals",
    links: [
      { href: "/super-admin/conference-requests", label: "Conference requests", icon: CalendarPlus, queue: "requests" },
      { href: "/super-admin/license-requests", label: "License extensions", icon: Hourglass, queue: "licenses" },
      { href: "/super-admin/cfp-review", label: "CFP page review", icon: FileCheck2, queue: "cfps" },
      { href: "/super-admin/cfp-claims", label: "CFP claims", icon: UserCheck },
      { href: "/super-admin/deletion-requests", label: "Deletion requests", icon: Trash2, queue: "deletions" },
      { href: "/super-admin/profile-verification", label: "Profile verification", icon: BadgeCheck },
    ],
  },
  {
    caption: "Platform",
    links: [
      { href: "/super-admin/conferences", label: "Conferences", icon: Library },
      { href: "/super-admin/users", label: "Users", icon: Users },
      { href: "/super-admin/admins", label: "Admins", icon: UserCog },
      { href: "/super-admin/audit-log", label: "Activity log", icon: ScrollText },
      { href: "/super-admin/system-notice", label: "System update notice", icon: Megaphone },
      { href: "/super-admin/platform-settings", label: "Platform settings", icon: Settings2 },
    ],
  },
  {
    caption: "Setup",
    links: [
      { href: "/super-admin/societies", label: "Societies", icon: Landmark },
      { href: "/super-admin/institutions", label: "Institutions", icon: Building2 },
      { href: "/super-admin/research-areas", label: "Research areas", icon: Network },
      { href: "/super-admin/email-templates", label: "Email templates", icon: Mail },
    ],
  },
];
/** Not in the launch yet: listed together at the bottom of the menu, like the other logins. */
const SOON = ["Billing & plans", "Announcements", "Claim reports", "Names & lists"];

// Every page that exists, flat, for Ctrl K.
const SEARCH_PAGES: SearchPage[] = [
  ...NAV.flatMap((s) => s.links.map(({ href, label, icon }) => ({ href, label, icon, caption: s.caption ?? "Overview" }))),
  { href: "/super-admin/notifications", label: "Notifications", icon: Bell, caption: "Your account" },
  { href: "/super-admin/account", label: "My admin account", icon: UserRound, caption: "Your account" },
];

const POLL_MS = 30_000;

const isActive = (pathname: string, href: string) => (href === "/super-admin" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`));

/** What waits for a decision: reloaded on every page change, every 30 s and when the window gets focus. */
function usePending(pathname: string) {
  const [pending, setPending] = useState<PendingItem[]>([]);
  const reload = useCallback(() => {
    loadPending()
      .then(setPending)
      .catch(() => undefined);
  }, []);
  useEffect(() => {
    reload();
  }, [pathname, reload]);
  useEffect(() => {
    const t = setInterval(reload, POLL_MS);
    window.addEventListener("focus", reload);
    return () => {
      clearInterval(t);
      window.removeEventListener("focus", reload);
    };
  }, [reload]);
  return pending;
}

/** Closes on Escape or a click anywhere else. */
function useDropdown() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return undefined;
    const close = () => setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("click", close);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("click", close);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);
  const toggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    setOpen((o) => !o);
  };
  return [open, toggle, setOpen] as const;
}

export function ConsoleShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { name } = useAdmin();
  const pending = usePending(pathname);
  // The mobile menu closes by itself on navigation: it is open only for the page it was opened on.
  const [navOpenAt, setNavOpenAt] = useState<string | null>(null);
  const navOpen = navOpenAt === pathname;
  const setNavOpen = (open: boolean) => setNavOpenAt(open ? pathname : null);
  const [collapsed, setCollapsed] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  // "Welcome back" right after signing in (the login page leaves a note), shown once.
  const [toast, setToast] = useState<string | null>(() => (peekWelcome() ? `Welcome back, ${name}` : null));
  useEffect(() => clearWelcome(), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const count = (q?: QueueKey) => (q ? pending.filter((p) => p.queue === q).length : 0);
  const late = (q?: QueueKey) => (q ? pending.filter((p) => p.queue === q && isLate(p)).length : 0);
  const overdue = pending.filter(isLate);
  const countTitle = (n: number, l: number) => (l ? `${n} waiting · ${l} past the ${SLA_DAYS}-day promise` : `${n} waiting`);

  const navLink = (l: NavLink) => {
    const active = isActive(pathname, l.href);
    const n = count(l.queue);
    const lateN = late(l.queue);
    return (
      <li key={l.href}>
        <Link href={l.href} className={`sa-nav-link ${active ? "active" : ""}`} aria-current={active ? "page" : undefined}>
          <l.icon size={18} strokeWidth={1.8} aria-hidden="true" />
          <span className="truncate">{l.label}</span>
          {n > 0 && (
            <span className={`sa-count ${lateN ? "is-late" : ""}`} title={countTitle(n, lateN)}>
              {n}
            </span>
          )}
        </Link>
      </li>
    );
  };

  return (
    <div className="sa-root">
      {navOpen && <div className="fixed inset-0 z-30 xl:hidden" style={{ background: "rgba(11,16,32,.45)" }} onClick={() => setNavOpen(false)} />}
      <aside
        className={`fixed top-0 left-0 z-40 h-screen w-[16.5rem] flex flex-col transition-transform duration-200 ${navOpen ? "translate-x-0" : "-translate-x-full"} ${collapsed ? "" : "xl:translate-x-0"}`}
        style={{ background: "var(--side)" }}
        aria-label="Admin navigation"
      >
        <Link href="/super-admin" className="h-[4.5rem] flex items-center gap-2.5 px-5 shrink-0">
          <Image src="/smartconferu-mark.png" alt="" width={34} height={34} className="h-[2.125rem] w-[2.125rem] rounded-[10px] bg-white p-1" />
          <span className="flex flex-col leading-tight">
            <span className="text-[0.9375rem] font-extrabold text-white">Smartconferu</span>
            <span className="text-[0.7188rem]" style={{ color: "var(--side-faint)" }}>Super Admin console</span>
          </span>
        </Link>
        <nav className="flex-1 overflow-y-auto px-3 pb-4" aria-label="Sections">
          {NAV.map((section) => {
            const n = section.links.reduce((s, l) => s + count(l.queue), 0);
            const lateN = section.links.reduce((s, l) => s + late(l.queue), 0);
            return (
              <div key={section.caption ?? "top"}>
                {section.caption ? (
                  <p className="sa-caption flex items-center justify-between">
                    <span>{section.caption}</span>
                    {n > 0 && (
                      <span className={`sa-caption-count ${lateN ? "is-late" : ""}`} title={countTitle(n, lateN)}>
                        {n}
                      </span>
                    )}
                  </p>
                ) : (
                  <div className="h-2" />
                )}
                <ul className="flex flex-col gap-0.5">{section.links.map(navLink)}</ul>
              </div>
            );
          })}
          <div className="mt-5 pt-1" style={{ borderTop: "1px solid var(--side-line)" }}>
            <p className="sa-caption !mt-3">Coming soon</p>
            <ul className="flex flex-col">
              {SOON.map((label) => (
                <li key={label} className="sa-nav-soon" title="Coming soon">
                  <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: "#6D5FC4" }} aria-hidden="true" />
                  <span className="truncate">{label}</span>
                  <span className="sa-soon-pill">Soon</span>
                </li>
              ))}
            </ul>
          </div>
        </nav>
        <AccountCard overdue={overdue.length} onOverdue={() => overdue[0] && router.push(overdue[0].href)} />
      </aside>

      <div className={`transition-[margin] duration-200 ${collapsed ? "" : "xl:ml-[16.5rem]"}`}>
        <header className="sticky top-0 z-20 h-[4.5rem] flex items-center justify-between gap-3 px-4 sm:px-6 bg-white/90 backdrop-blur" style={{ borderBottom: "1px solid var(--border)" }}>
          <div className="flex items-center gap-1">
            <button className="sa-icon-btn cursor-pointer" aria-label="Toggle navigation" onClick={() => (window.matchMedia("(min-width: 1280px)").matches ? setCollapsed((c) => !c) : setNavOpen(!navOpen))}>
              <Menu size="1.25rem" />
            </button>
            <button
              onClick={() => setSearchOpen(true)}
              className="hidden md:inline-flex items-center gap-2 h-10 ml-2 pl-3 pr-2 rounded-lg text-[0.8438rem] w-[17.5rem] transition-colors hover:border-[var(--primary-soft-border)] cursor-pointer"
              style={{ border: "1px solid var(--border)", color: "var(--text-faint)" }}
              aria-label="Search (Ctrl K)"
            >
              <Search size="1rem" className="shrink-0" /> <span className="flex-1 text-left truncate whitespace-nowrap">Search conferences, people…</span>
              <kbd className="text-[0.6875rem] font-semibold rounded-md px-1.5 py-0.5" style={{ background: "var(--muted)", color: "var(--text-muted)" }}>
                Ctrl K
              </kbd>
            </button>
            {/* Wrapped: .sa-icon-btn sets its own display, which would beat md:hidden on the button. */}
            <span className="md:hidden">
              <button onClick={() => setSearchOpen(true)} className="sa-icon-btn cursor-pointer" aria-label="Search">
                <Search size="1.25rem" />
              </button>
            </span>
          </div>
          <div className="flex items-center gap-3">
            <a href={WEBSITE_HOME} target="_blank" rel="noopener noreferrer" className="sa-btn hidden sm:inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-[0.8125rem] font-semibold bg-white" style={{ border: "1px solid var(--border)", color: "var(--text-soft)" }}>
              Website home <ExternalLink size="0.875rem" />
            </a>
            <NotificationsMenu />
            <ProfileMenu onToast={setToast} />
          </div>
        </header>
        <main className="px-4 sm:px-6 py-6 max-w-[87.5rem] mx-auto">{children}</main>
        <footer className="text-center text-[0.7813rem] py-6" style={{ color: "var(--text-faint)" }}>
          Smartconferu Super Admin · connected to the database
        </footer>
      </div>

      {searchOpen && <SearchPalette onClose={() => setSearchOpen(false)} pages={SEARCH_PAGES} pending={pending} />}
      <StepUpHost />
      <Toast text={toast} onDone={() => setToast(null)} />
    </div>
  );
}

/** The bottom of the sidebar: who is signed in (opens their admin account), and a warning while something is past the review promise. */
function AccountCard({ overdue, onOverdue }: { overdue: number; onOverdue: () => void }) {
  const { name, photoUrl } = useAdmin();
  return (
    <div className="p-3 pt-0 shrink-0 flex flex-col gap-2">
      {overdue > 0 && (
        <button type="button" onClick={onOverdue} className="flex items-center gap-2 rounded-xl px-3 py-2 text-left text-[0.7813rem] font-semibold text-white cursor-pointer" style={{ background: "#7F1D1D" }}>
          <ShieldCheck size="1rem" className="shrink-0" aria-hidden="true" />
          <span className="flex-1">{overdue} past the {SLA_DAYS}-day promise</span>
          <ChevronRight size="0.9375rem" aria-hidden="true" />
        </button>
      )}
      <Link href="/super-admin/account" className="flex items-center gap-2.5 rounded-xl p-2.5 transition-colors hover:brightness-125" style={{ background: "var(--side-raised)" }}>
        <Avatar name={name} photoUrl={photoUrl} size={34} />
        <span className="min-w-0 flex-1 flex flex-col leading-tight">
          <span className="text-[0.8125rem] font-bold text-white truncate">{name}</span>
          <span className="text-[0.7188rem]" style={{ color: "var(--side-faint)" }}>My admin account</span>
        </span>
        <Settings size="1rem" aria-hidden="true" style={{ color: "#C4BEEA" }} />
      </Link>
    </div>
  );
}

interface BellRow {
  id: string; kind: string; title: string; body: string | null; readAt: string | null; createdAt: string;
  conferenceSlug: string | null; conferenceAcronym: string | null; paperLabel: string | null;
}

/** The bell on the right of the header: the red count is this account's unread notifications, and the list shows the newest few. Clicking one marks it
 *  read and opens where it is answered (the same places as the Notifications page); "View all notifications" opens that page. It counts again every
 *  minute, and at once when the Notifications page marks something read. While something is unread the bell rings and the count pulses. */
function NotificationsMenu() {
  const router = useRouter();
  const [open, toggle, setOpen] = useDropdown();
  const [rows, setRows] = useState<BellRow[]>([]);
  const [unread, setUnread] = useState(0);
  const load = useCallback(() => {
    // `unreadNotifications`: the console lists notifications only, so emails sent to this account are not counted here (`unread`, which the
    // web app's bell shows, includes them). An older API without it: fall back to `unread`.
    get<{ data: BellRow[]; unread: number; unreadNotifications?: number }>("/me/notifications?limit=6")
      .then((r) => { setRows(r.data); setUnread(r.unreadNotifications ?? r.unread); })
      .catch(() => undefined); // a failed count keeps the last one
  }, []);
  useEffect(() => {
    load();
    const t = setInterval(load, 60_000);
    window.addEventListener(NOTIFICATIONS_CHANGED, load);
    return () => { clearInterval(t); window.removeEventListener(NOTIFICATIONS_CHANGED, load); };
  }, [load]);
  const openRow = async (r: BellRow) => {
    setOpen(false);
    const action = actionOf({ kind: r.kind, paperLabel: r.paperLabel, conference: r.conferenceSlug && r.conferenceAcronym ? { slug: r.conferenceSlug, acronym: r.conferenceAcronym } : null });
    if (!r.readAt) {
      await post("/me/notifications/read", { ids: [r.id] }).catch(() => undefined);
      load();
    }
    router.push(action && !action.external ? action.href : "/super-admin/notifications");
  };
  const count = unread > 99 ? "99+" : String(unread);
  return (
    <div className="relative">
      <button
        className={`sa-icon-btn relative cursor-pointer${unread > 0 ? " sa-bell-alert" : ""}`}
        aria-label={`Notifications, ${unread} unread`}
        aria-expanded={open}
        onClick={(e) => {
          if (!open) load();
          toggle(e);
        }}
      >
        <Bell size="1.25rem" />
        {unread > 0 && (
          <span
            aria-hidden="true"
            className="absolute -top-0.5 -right-0.5 min-w-[1.125rem] h-[1.125rem] px-1 rounded-full inline-flex items-center justify-center text-[0.6563rem] font-bold leading-none text-white sa-badge-alert"
            style={{ background: "var(--danger)", boxShadow: "0 0 0 2px #fff" }}
          >
            {count}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 top-12 w-[22.5rem] max-w-[calc(100vw-2rem)] bg-white rounded-xl py-2 sa-pop z-30" style={{ boxShadow: "var(--shadow-pop)" }} onClick={(e) => e.stopPropagation()}>
          <div className="flex items-center justify-between px-5 py-2">
            <p className="font-semibold text-[0.9375rem]" style={{ color: "var(--text)" }}>
              Notifications
            </p>
            {unread > 0 && (
              <span className="rounded-full px-2 py-0.5 text-[0.7188rem] font-bold text-white" style={{ background: "var(--primary)" }}>
                {count} new
              </span>
            )}
          </div>
          <ul className="max-h-[21.25rem] overflow-y-auto">
            {rows.map((r) => (
              <li key={r.id}>
                <button onClick={() => void openRow(r)} className="w-full flex items-start gap-3 px-5 py-2.5 text-left hover:bg-[var(--primary-soft)] cursor-pointer">
                  <span className="mt-1.5 w-2 h-2 rounded-full shrink-0" style={{ background: r.readAt ? "transparent" : "var(--primary)" }} aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className={`block text-[0.8438rem] truncate ${r.readAt ? "font-medium" : "font-semibold"}`} style={{ color: "var(--text)" }}>
                      {r.title}
                    </span>
                    <span className="block text-[0.7813rem] truncate" style={{ color: "var(--text-muted)" }}>
                      {[r.conferenceAcronym, whenLabel(r.createdAt)].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                  {!r.readAt && <span className="sr-only">Unread</span>}
                </button>
              </li>
            ))}
            {rows.length === 0 && (
              <li className="px-5 py-6 text-[0.8125rem] text-center" style={{ color: "var(--text-muted)" }}>
                No notifications yet.
              </li>
            )}
          </ul>
          <div className="px-5 pt-2 pb-1" style={{ borderTop: "1px solid var(--border)" }}>
            <Link href="/super-admin/notifications" onClick={() => setOpen(false)} className="block py-1.5 text-center text-[0.8125rem] font-semibold" style={{ color: "var(--primary)" }}>
              View all notifications
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

function ProfileMenu({ onToast }: { onToast: (text: string) => void }) {
  const { me, name, photoUrl, signOut, signOutEverywhere, forgetDevice } = useAdmin();
  const [open, toggle, setOpen] = useDropdown();
  const until = open ? trustedUntil(me.email ?? "") : null; // read fresh each time the menu opens
  const item = "w-full flex items-center gap-3 px-3 py-2 rounded-lg text-[0.8438rem] cursor-pointer";
  return (
    <div className="relative">
      <button onClick={toggle} className="flex items-center gap-1.5 rounded-full cursor-pointer" aria-label="Account menu" aria-expanded={open}>
        <Avatar name={name} photoUrl={photoUrl} size={38} />
        <ChevronDown size="0.875rem" className="hidden sm:block" style={{ color: "var(--text-muted)" }} />
      </button>
      {open && (
        <div className="absolute right-0 top-12 w-[16.25rem] bg-white rounded-xl p-2 sa-pop z-30" style={{ boxShadow: "var(--shadow-pop)" }} onClick={(e) => e.stopPropagation()}>
          <div className="flex items-center gap-3 px-3 py-3 border-b mb-1" style={{ borderColor: "var(--border)" }}>
            <Avatar name={name} photoUrl={photoUrl} size={42} />
            <div className="min-w-0">
              <p className="font-semibold text-[0.875rem]" style={{ color: "var(--text)" }}>
                {name}
              </p>
              <p className="text-[0.7813rem] truncate" style={{ color: "var(--text-muted)" }}>
                {me.email}
              </p>
            </div>
          </div>
          <Link href="/super-admin/account" onClick={() => setOpen(false)} className={`${item} hover:bg-[var(--primary-soft)] hover:text-[var(--primary)]`} style={{ color: "var(--text-soft)" }}>
            <UserRound size="1.0625rem" />
            My admin account
          </Link>
          <Link href="/super-admin/notifications" onClick={() => setOpen(false)} className={`${item} hover:bg-[var(--primary-soft)] hover:text-[var(--primary)]`} style={{ color: "var(--text-soft)" }}>
            <Bell size="1.0625rem" />
            Notifications
          </Link>
          <div className="mt-1 pt-2 border-t" style={{ borderColor: "var(--border)" }}>
            <div className="flex items-start gap-3 px-3 py-2">
              <ShieldCheck size="1.0625rem" className="shrink-0 mt-px" style={{ color: until ? "var(--success-ink)" : "var(--text-faint)" }} />
              <div className="text-[0.7813rem] leading-snug">
                <p className="font-semibold" style={{ color: "var(--text)" }}>
                  This device
                </p>
                <p style={{ color: "var(--text-muted)" }}>{until ? `Trusted until ${fmtTrustDate(until)}. No code asked here.` : "Not trusted. A code is asked at every sign-in."}</p>
              </div>
            </div>
            {until && (
              <button
                onClick={() => {
                  setOpen(false);
                  forgetDevice()
                    .then(() => onToast("This device will ask for a code at the next sign-in"))
                    .catch(() => onToast("Couldn't forget this device. Try again."));
                }}
                className={`${item} hover:bg-[var(--primary-soft)] hover:text-[var(--primary)]`}
                style={{ color: "var(--text-soft)" }}
              >
                <MonitorX size="1.0625rem" />
                Forget this device
              </button>
            )}
            <button onClick={() => void signOutEverywhere()} className={`${item} hover:bg-[var(--danger-soft)] hover:text-[var(--danger)]`} style={{ color: "var(--text-soft)" }}>
              <LogOut size="1.0625rem" />
              Log out of all devices
            </button>
          </div>
          <button onClick={() => void signOut()} className="mt-1 w-full flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-[0.8438rem] font-semibold border cursor-pointer" style={{ borderColor: "var(--primary)", color: "var(--primary)" }}>
            <LogOut size="1rem" />
            Log out
          </button>
        </div>
      )}
    </div>
  );
}
