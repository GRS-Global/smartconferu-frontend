"use client";

import { ArrowLeft, Bell, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ListScrollEnd, useScrollPaging } from "@/components/ui/scroll-paging";
import { SessionEnded } from "@/features/auth/components/session-ended";
import { cn } from "@/lib/cn";
import { openPrototypePage } from "@/lib/navigation";
import { actionOf, audienceOf, type NotificationAction } from "../destinations";
import { lastConferencePage } from "../last-conference";
import { GROUPS, groupOf } from "../grouping";
import { TABS, inTab, type TabKey } from "../kinds";
import { useNotifications } from "../use-notifications";
import type { AppNotification } from "@/types/notification";
import { EmailViewer } from "./email-viewer";
import { NotificationCard } from "./notification-card";
import { SMS_ALERTS_ENABLED } from "@/lib/config";
import { STICKY_SIDE_XL } from "@/components/layout/sticky-side";

/** Notifications: one inbox for everything addressed to the signed-in user — the prototype's NotificationsPage
 *  (src/author-module/NotificationsPage.jsx) on the global page: the four tabs (All, Paper updates, Announcements, Emails), the
 *  conference filter, day groups, each card's action and its read / unread and Dismiss buttons, "Mark all as read", and the
 *  "How should we tell you?" box. "Mark all as read" marks the whole account's unread notifications, whichever tab or
 *  conference is showing. */
/** The list draws 20 rows at a time as you scroll; when the loaded rows are all shown, the next older ones are read from the server by the same scrolling. */
const ROWS_PER_STEP = 20;

export function NotificationsPage({ scope }: { scope?: { slug: string; role: "author" | "reviewer" | "chair"; acronym: string } } = {}) {
  const router = useRouter();
  // The days the list is kept to (the server keeps to them; empty = every day).
  const [days, setDays] = useState({ from: "", to: "" });
  const n = useNotifications(days);
  // The prototype's "How should we tell you?" boxes: its own page state (not saved there either).
  const [prefs, setPrefs] = useState({ email: true, whatsapp: false });
  const [tab, setTab] = useState<TabKey>("all");
  const [conference, setConference] = useState("all");
  const [openEmail, setOpenEmail] = useState<AppNotification | null>(null); // an email copy being read in full
  const tabRefs = useRef<Partial<Record<TabKey, HTMLButtonElement | null>>>({});

  const ready = n.state.status === "ready" ? n.state.items : null;
  // The header number counts notifications only; the emails' own unread count is on the Emails tab.
  const loadedUnread = ready ? ready.filter((x) => !x.read && !x.email).length : 0;
  const unreadTotal = n.unreadCount ?? loadedUnread;

  // Inside a conference (the prototype's conference mode) only what that conference sent to that role is shown, and only that is marked read.
  const scopedItems = ready && scope ? ready.filter((x) => !n.dismissed.has(x.id) && x.conference?.slug === scope.slug && audienceOf(x, n.chairOf) === scope.role) : null;
  const scopedUnread = scopedItems ? scopedItems.filter((x) => !x.read) : [];
  const [markingScoped, setMarkingScoped] = useState(false);
  const markScoped = async () => { setMarkingScoped(true); try { await Promise.all(scopedUnread.map((x) => n.markRead(x.id))); } finally { setMarkingScoped(false); } };
  const header = (
    <>
    <BackLink scope={scope} />
    <PageHeader
      title={scope ? "Updates" : "Notifications"}
      breadcrumbs={scope ? [{ label: "My Conferences", href: "/dashboard" }, { label: `${scope.acronym} · Updates` }] : undefined}
      actions={ready && (
        (scope ? scopedUnread.length > 0 : (unreadTotal > 0 || ready.some((x) => x.email && !x.read))) && (
          <button
            type="button"
            onClick={() => { void (scope ? markScoped() : n.markAll()); }}
            disabled={n.markingAll || markingScoped || n.pending.size > 0}
            className="shrink-0 text-[0.8125rem] font-bold text-primary hover:underline disabled:cursor-not-allowed disabled:opacity-60 disabled:no-underline"
          >
            {n.markingAll || markingScoped ? "Marking all as read…" : "Mark all as read"}
          </button>
        )
      )}
    />
    </>
  );
  const intro = <p className="mt-1 px-4 text-sm text-ink-muted sm:px-8">{scope ? (scope.role === "chair" ? `New submissions, reviewer answers and requests for ${scope.acronym}. Notifications of your other conferences are not shown here.` : scope.role === "reviewer" ? `Your review assignments, deadlines and news from the ${scope.acronym} chair.` : `Everything about your papers and news from the ${scope.acronym} organisers.`) : "Everything about your papers and conferences, in one place."}</p>;

  if (n.state.status === "loading") {
    return (
      <>
        {header}{intro}
        <div role="status" aria-label="Loading notifications" className="space-y-3 p-4 sm:p-8">
          <div className="h-9 w-72 max-w-full animate-pulse rounded-xl bg-muted" />
          <div className="h-80 max-w-4xl animate-pulse rounded-2xl border border-line bg-white" />
        </div>
      </>
    );
  }
  if (n.state.status === "auth") {
    return (
      <>
        {header}{intro}
        <div role="status" aria-label="Loading notifications" className="p-4 sm:p-8"><div className="h-80 max-w-4xl animate-pulse rounded-2xl border border-line bg-white" /></div>
        <SessionEnded onRecovered={n.retry} />
      </>
    );
  }
  if (n.state.status === "error") {
    return (
      <>
        {header}{intro}
        <div className="p-4 sm:p-8">
          <div className="max-w-4xl rounded-2xl border border-line bg-white">
            <EmptyState
              icon={TriangleAlert}
              title={n.state.config ? "The database connection isn't set up." : "Couldn't load your notifications."}
              description={n.state.message}
              action={n.state.config ? undefined : <Button size="sm" onClick={n.retry}>Try again</Button>}
            />
          </div>
        </div>
      </>
    );
  }

  // Inside a conference (Updates in the Author or Reviewer menu): only what that conference sent to that role.
  const items = n.state.items.filter((x) => !n.dismissed.has(x.id)).filter((x) => !scope || (x.conference?.slug === scope.slug && audienceOf(x, n.chairOf) === scope.role));
  const conferences = [...new Map(items.filter((x) => x.conference).map((x) => [x.conference!.slug, x.conference!.acronym])).entries()].sort((a, b) => a[1].localeCompare(b[1]));
  const activeConference = conferences.some(([slug]) => slug === conference) ? conference : "all";
  const inConference = items.filter((x) => activeConference === "all" || x.conference?.slug === activeConference);
  // Newest first within each day group.
  // What the list is showing right now (the older rows read from the server are looked at the same way).
  const showing = (x: AppNotification) => !n.dismissed.has(x.id) && (!scope || (x.conference?.slug === scope.slug && audienceOf(x, n.chairOf) === scope.role)) && (activeConference === "all" || x.conference?.slug === activeConference) && inTab(x, tab);
  const shown = inConference.filter((x) => inTab(x, tab)).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const act = async (item: AppNotification, action: NotificationAction) => {
    // The prototype marks it read, then goes. Here it is read first; if that fails nothing is shown as read and the person stays to see why.
    if (!item.read && !(await n.markRead(item.id))) return;
    // A page of this app, or (until it is ported) the prototype's own page.
    if (action.external) openPrototypePage(action.href);
    else router.push(action.href);
  };

  const pickTab = (key: TabKey) => { setTab(key); };
  const onTabKey = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const last = TABS.length - 1;
    const next = e.key === "ArrowRight" ? (index + 1) % TABS.length : e.key === "ArrowLeft" ? (index + last) % TABS.length : e.key === "Home" ? 0 : e.key === "End" ? last : -1;
    if (next < 0) return;
    e.preventDefault();
    pickTab(TABS[next].key);
    tabRefs.current[TABS[next].key]?.focus();
  };

  return (
    <>
      {header}{intro}
      <p role="status" aria-live="polite" className="sr-only">{n.announcement}</p>
      <div className="flex flex-col gap-4 p-4 sm:p-8 sm:pt-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div role="tablist" aria-label="Filter notifications" className="flex flex-wrap gap-1.5">
            {TABS.map((t, i) => {
              const on = tab === t.key;
              return (
                <button
                  key={t.key}
                  ref={(el) => { tabRefs.current[t.key] = el; }}
                  type="button"
                  role="tab"
                  id={`notifications-tab-${t.key}`}
                  aria-selected={on}
                  aria-controls="notifications-list"
                  tabIndex={on ? 0 : -1}
                  onClick={() => pickTab(t.key)}
                  onKeyDown={(e) => onTabKey(e, i)}
                  className={cn("rounded-full border px-3.5 py-2 text-[0.8125rem] font-bold transition-colors", on ? "border-navy bg-navy text-white" : "border-line bg-white text-ink-soft hover:bg-canvas hover:text-navy")}
                >
                  {scope && t.key === "update" ? (scope.role === "reviewer" ? "Review updates" : scope.role === "chair" ? "Conference updates" : "Paper updates") : t.label}
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-1.5">
            <input type="date" aria-label="From date" value={days.from} max={days.to || undefined} onChange={(e) => { setDays((d) => ({ ...d, from: e.target.value })); }} style={{ border: "1px solid var(--border)", color: days.from ? "var(--ink)" : "var(--ink-faint)" }} className="rounded-lg bg-white px-2.5 py-2 text-[0.8125rem] outline-none" />
            <span className="text-xs text-ink-faint">to</span>
            <input type="date" aria-label="To date" value={days.to} min={days.from || undefined} onChange={(e) => { setDays((d) => ({ ...d, to: e.target.value })); }} style={{ border: "1px solid var(--border)", color: days.to ? "var(--ink)" : "var(--ink-faint)" }} className="rounded-lg bg-white px-2.5 py-2 text-[0.8125rem] outline-none" />
            {(days.from || days.to) && <button type="button" onClick={() => { setDays({ from: "", to: "" }); }} className="text-xs font-bold text-primary hover:underline">Clear dates</button>}
          </div>
          {!scope && conferences.length > 1 && (
            <label className="flex items-center gap-2 text-[0.8125rem] font-semibold text-ink-soft">
              Conference
              <select value={activeConference} onChange={(e) => { setConference(e.target.value); }} className="w-52 max-w-full rounded-lg border border-line bg-white px-2.5 py-2 text-[0.8125rem] text-ink outline-none focus:border-primary">
                <option value="all">All conferences</option>
                {conferences.map(([slug, acronym]) => <option key={slug} value={slug}>{acronym}</option>)}
              </select>
            </label>
          )}
        </div>

        {n.emailsError && (
          <div role="alert" className="rounded-lg bg-danger-soft px-3.5 py-2.5 text-sm font-medium text-danger-ink">
            Couldn&apos;t load your emails. {n.emailsError} <button type="button" onClick={n.retry} className="font-bold underline">Try again</button>
          </div>
        )}

        {n.actionError && (
          <div role="alert" className="flex items-start justify-between gap-3 rounded-lg bg-danger-soft px-3.5 py-2.5 text-sm font-medium text-danger-ink">
            <span>{n.actionError}</span>
            <button type="button" onClick={n.clearError} className="shrink-0 text-xs font-bold underline">Dismiss</button>
          </div>
        )}

        <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-3">
          <section id="notifications-list" role="tabpanel" aria-labelledby={`notifications-tab-${tab}`} className="overflow-hidden rounded-2xl border border-line bg-white shadow-card xl:col-span-2">
            <ScrollList rows={shown} resetKey={`${tab}|${activeConference}|${days.from}|${days.to}`} hasOlder={n.hasOlder} loadingOlder={n.loadingOlder} loadOlder={() => n.loadOlder(showing)}>
              {(rows) => {
                const groups = GROUPS.map((g) => ({ g, items: rows.filter((x) => groupOf(x.createdAt) === g) })).filter((x) => x.items.length);
                return (
                  <>
                    {groups.length === 0 && <div className="py-14 text-center"><Bell size="1.75rem" aria-hidden="true" className="mx-auto mb-2 text-line-strong" /><p className="text-sm text-ink-faint">Nothing here right now.</p></div>}
                    {groups.map(({ g, items: dayRows }) => (
                      <div key={g}>
                        <h2 className="border-b border-muted bg-canvas px-4 py-2.5 text-xs font-extrabold uppercase tracking-wide text-ink-muted sm:px-5">{g}</h2>
                        <ul>
                          {dayRows.map((item) => {
                            const action = actionOf(item, n.chairOf);
                            return (
                              <li key={item.id}>
                                <NotificationCard
                                  item={item}
                                  action={action}
                                  audience={audienceOf(item, n.chairOf)}
                                  busy={n.markingAll || n.pending.has(item.id)}
                                  onAction={() => { if (action) void act(item, action); }}
                                  onViewEmail={() => { void n.markRead(item.id); setOpenEmail(item); }}
                                  onToggleRead={() => { void (item.read ? n.markUnread(item.id) : n.markRead(item.id)); }}
                                  onDismiss={() => n.dismiss(item.id)}
                                />
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    ))}
                  </>
                );
              }}
            </ScrollList>
          </section>

          <aside className={`flex flex-col gap-4 ${STICKY_SIDE_XL}`}>
            <section aria-labelledby="notification-prefs" className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-5 shadow-card">
              <h2 id="notification-prefs" className="text-[0.9375rem] font-extrabold text-navy">How should we tell you?</h2>
              {([
                ["email", "Email me as well", false],
                ["whatsapp", "WhatsApp / SMS for urgent ones", true],
              ] as const).filter(([key]) => SMS_ALERTS_ENABLED || key !== "whatsapp").map(([key, label, soon]) => (
                <label key={key} className={`flex items-center justify-between gap-2 text-[0.8438rem] font-semibold ${soon ? "cursor-not-allowed text-ink-faint" : "cursor-pointer text-ink"}`}>
                  <span className="flex items-center gap-2">{label}{soon && <span className="rounded-full bg-muted px-2 py-0.5 text-[0.6563rem] font-bold text-ink-muted">Coming soon</span>}</span>
                  <input type="checkbox" checked={prefs[key]} disabled={soon} onChange={(e) => setPrefs((p) => ({ ...p, [key]: e.target.checked }))} className="h-[1.125rem] w-[1.125rem] cursor-pointer accent-primary disabled:cursor-not-allowed disabled:opacity-50" />
                </label>
              ))}
              {/* Back with WhatsApp / SMS: <p className="text-xs text-ink-faint">WhatsApp / SMS uses the mobile number in your profile.</p> */}
            </section>
          </aside>
        </div>
      </div>
      <EmailViewer item={openEmail} onClose={() => setOpenEmail(null)} />
    </>
  );
}

/** The list's rows 20 at a time while you scroll. At the end of what is loaded, the older notifications are read from the server and the list simply
 *  carries on: there are no pages and no button to press (the line at the end is also a button, for keyboards and for a read that failed). */
function ScrollList<T>({ rows, resetKey, hasOlder, loadingOlder, loadOlder, children }: { rows: T[]; resetKey: string; hasOlder: boolean; loadingOlder: boolean; loadOlder: () => Promise<void>; children: (rows: T[]) => ReactNode }) {
  const paging = useScrollPaging(rows, resetKey, ROWS_PER_STEP);
  const more = () => {
    if (paging.hasMore) paging.more();
    else void loadOlder().then(() => paging.more());
  };
  return (
    <>
      {children(paging.rows)}
      <ListScrollEnd paging={{ shown: paging.shown, total: paging.total, hasMore: paging.hasMore || hasOlder, more, busy: loadingOlder }} noun={paging.total === 1 ? "notification" : "notifications"} />
    </>
  );
}

/** The way back. Account-wide Notifications page: always My Conferences. A conference's own Updates page: the page of that conference this tab had open before
 *  (none known = no link, the menu and breadcrumb are there). Read after the page is drawn, because the page it came from is only known in the browser. */
function BackLink({ scope }: { scope?: { slug: string; role: string } }) {
  const [href, setHref] = useState<string | null>(null);
  useEffect(() => { setHref(scope ? lastConferencePage(scope.slug, scope.role) : "/dashboard"); }, [scope?.slug, scope?.role]); // eslint-disable-line react-hooks/set-state-in-effect, react-hooks/exhaustive-deps
  if (!href) return null;
  return (
    <div className="px-4 pt-4 sm:px-8 sm:pt-3">
      <Link href={href} className="inline-flex items-center gap-1.5 text-[0.8125rem] font-bold text-primary hover:underline">
        <ArrowLeft size="0.875rem" aria-hidden="true" /> {scope ? "Back to previous page" : "Back to My Conferences"}
      </Link>
    </div>
  );
}
