"use client";

import { ArrowRight, ChevronLeft, ChevronRight, History, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Dialog } from "@/components/ui/dialog";
import { ConferenceShell } from "@/features/workspace/components/conference-shell";
import { workspaceGate } from "@/features/workspace/components/workspace-gate";
import { useConferenceFrame } from "@/features/workspace/use-conference-frame";
import { Spinner } from "@/components/ui/load-more";
import { loadMyActivityPage } from "@/services/activity";
import { getChairService } from "@/services/chair";
import type { ChairActivityLog, LogPage } from "@/types/chair";
import { useActivityLogs } from "../use-activity-logs";
import { useOlderRows } from "../use-older-rows";
import { localTime, localZoneName } from "@/lib/local-time";
import { settingsCrumbs } from "../settings-crumbs";

/* Conference Settings › Activity Logs (the prototype's ActivityLogsPage, chair view): what was done in the conference, newest first, with filters on module,
   action, person and dates, a search on the activity or the person, 8 a page and a detail window (the previous and new value, and the reviewer, which only
   the chair sees). The database keeps no activity log yet, so outside mock mode the page shows its empty state. */

const CARD = { border: "1px solid var(--border)", boxShadow: "var(--shadow-card)" } as const;
const PAGE = 8;
const MODULES = ["Submissions", "Submissions Settings", "Screening", "Peer Review", "Decision", "Email Templates", "Program", "Registration", "Conference Details", "Conference", "Call for Papers", "Committee"];
const ACTIONS = ["Created", "Updated", "Deleted", "Enabled", "Disabled", "Assigned", "Unassigned", "Published", "Submitted", "Approved", "Rejected", "Changed", "Sent"];
const ROLE = { chair: "Chair", author: "Author", reviewer: "Reviewer", system: "System" } as const;
// The app's three semantic tokens (and primary / neutral), so the colour-blind remap of success / warning / danger holds for these badges too.
const TONE: Record<string, { color: string; bg: string }> = {
  Created: { color: "var(--primary)", bg: "var(--primary-soft)" }, Updated: { color: "var(--primary)", bg: "var(--primary-soft)" }, Deleted: { color: "var(--danger-ink)", bg: "var(--danger-soft)" },
  Enabled: { color: "var(--success-ink)", bg: "var(--success-soft)" }, Disabled: { color: "var(--ink-muted)", bg: "var(--muted)" }, Assigned: { color: "var(--primary)", bg: "var(--primary-soft)" },
  Unassigned: { color: "var(--warning-ink)", bg: "var(--warning-soft)" }, Published: { color: "var(--success-ink)", bg: "var(--success-soft)" }, Submitted: { color: "var(--primary)", bg: "var(--primary-soft)" },
  Sent: { color: "var(--primary)", bg: "var(--primary-soft)" }, Approved: { color: "var(--success-ink)", bg: "var(--success-soft)" }, Rejected: { color: "var(--danger-ink)", bg: "var(--danger-soft)" }, Changed: { color: "var(--primary)", bg: "var(--primary-soft)" },
};
// Shown in the viewer's time zone (it was already local, but labelled "UTC").
const parts = (iso: string) => localTime(iso);

function ActionBadge({ action }: { action: string }) {
  const t = TONE[action] ?? TONE.Updated;
  return <span style={{ color: t.color, background: t.bg }} className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold"><span style={{ background: t.color }} className="h-1.5 w-1.5 shrink-0 rounded-full" />{action}</span>;
}

function Select({ value, onChange, options, all, label }: { value: string; onChange: (v: string) => void; options: string[]; all: string; label: string }) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} style={{ border: "1px solid var(--border)" }} className="w-48 min-w-0 max-w-full cursor-pointer truncate rounded-lg bg-canvas px-3 py-2 text-xs font-semibold text-ink outline-none">
      <option value="all">{all}</option>
      {options.map((o) => <option key={o} value={o}>{o}</option>)}
    </select>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  if (value == null || value === "") return null;
  return <div className="flex items-start justify-between gap-4"><span className="shrink-0 pt-0.5 text-xs font-semibold text-ink-faint">{label}</span><span className="text-right text-sm font-medium text-ink">{value}</span></div>;
}

function Detail({ log, onClose, chair }: { log: ChairActivityLog | null; onClose: () => void; chair: boolean }) {
  return (
    <Dialog open={log !== null} onClose={onClose} title="Activity Details" description={log?.module} icon={History} size="md">
      {log && (
        <div className="space-y-3">
          <p className="pb-1 text-sm font-semibold leading-snug text-navy">{log.description}</p>
          <Row label="Performed By" value={log.actorName} />
          <Row label="Role" value={ROLE[log.actorRole]} />
          <Row label="Date & Time" value={localTime(log.datetime).full} />
          <Row label="Action" value={<ActionBadge action={log.action} />} />
          {chair && <Row label="Reviewer" value={log.reviewerName} />}
          {(log.previousValue || log.newValue) && (
            <div style={{ border: "1px solid var(--border)" }} className="mt-1 rounded-xl bg-canvas p-3.5">
              <div className="mb-2.5 text-[0.6875rem] font-bold uppercase tracking-wide text-ink-faint">What changed</div>
              <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3">
                <div className="min-w-0"><div className="mb-0.5 text-xs font-semibold text-ink-faint">Before</div><div className={`break-words text-sm font-medium ${log.previousValue ? "text-ink-soft" : "italic text-ink-faint"}`}>{log.previousValue || "Not set yet"}</div></div>
                <ArrowRight size="1rem" aria-hidden="true" className="shrink-0 text-ink-faint" />
                <div className="min-w-0"><div className="mb-0.5 text-xs font-semibold text-ink-faint">After</div><div style={{ color: (TONE[log.action] ?? TONE.Updated).color }} className={`break-words text-sm font-bold ${log.newValue ? "" : "italic opacity-70"}`}>{log.newValue || "Removed"}</div></div>
              </div>
              <p className="mt-3 border-t border-line pt-2.5 text-xs leading-relaxed text-ink-soft">
                <b className="text-navy">{log.actorName}</b>{" "}
                {log.previousValue && log.newValue ? <>changed this from “{log.previousValue}” to <b className="text-navy">“{log.newValue}”</b>.</> : log.newValue ? <>set this to <b className="text-navy">“{log.newValue}”</b> (nothing was set before).</> : <>removed “{log.previousValue}”.</>}
              </p>
            </div>
          )}
        </div>
      )}
    </Dialog>
  );
}

/** The page itself (filters, table, paging, details), shared by the chair's Conference Settings › Activity Logs and the author's Activity Log. The chair sees
 *  everything and can filter by person; an author sees only their own entries (see `my_activity_log`, migration 0040), so there is no "All Users" filter. */
function LogsView({ logs, chair, crumbs, older }: { logs: ChairActivityLog[]; chair: boolean; crumbs: Array<{ label: string; href?: string; strong?: boolean }>; older: { hasMore: boolean; loading: boolean; error: string; load: () => Promise<void> } }) {
  const [search, setSearch] = useState("");
  const [module, setModule] = useState("all");
  const [action, setAction] = useState("all");
  const [who, setWho] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<ChairActivityLog | null>(null);
  const performers = [...new Set(logs.map((l) => l.actorName))];
  const q = search.trim().toLowerCase();
  const filtered = logs
    .filter((l) => (module === "all" || l.module === module) && (action === "all" || l.action === action) && (who === "all" || l.actorName === who)
      && (!from || l.datetime.slice(0, 10) >= from) && (!to || l.datetime.slice(0, 10) <= to)
      && (!q || l.description.toLowerCase().includes(q) || l.actorName.toLowerCase().includes(q)))
    .sort((a, b) => new Date(b.datetime).getTime() - new Date(a.datetime).getTime());
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE));
  const safe = Math.min(page, pages);
  const shown = filtered.slice((safe - 1) * PAGE, safe * PAGE);
  const reset = (set: (v: string) => void) => (v: string) => { set(v); setPage(1); };
  const arrow = (disabled: boolean) => ({ border: "1px solid var(--border)", color: disabled ? "var(--ink-faint)" : "var(--ink-muted)" });

  return (
    <>
      <PageHeader title="Activity Logs" breadcrumbs={crumbs} />
      <div className="hd-page p-8 [&.hd-page]:!p-8 sm:[&.hd-page]:!pt-4">
        <div style={{ border: "1px solid var(--border)" }} className="mb-6 max-w-3xl rounded-xl bg-canvas p-5 sm:mb-4 sm:px-4 sm:py-3"><p className="text-sm leading-relaxed text-ink-soft">Track relevant changes and actions performed across this conference{chair ? "" : " that involve your work"}.</p></div>
        <div data-tour="al-filters" className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Select label="Module" value={module} onChange={reset(setModule)} options={MODULES} all="All Modules" />
            <Select label="Action" value={action} onChange={reset(setAction)} options={ACTIONS} all="All Actions" />
            {chair && <Select label="Performed by" value={who} onChange={reset(setWho)} options={performers} all="All Users" />}
            <div className="flex items-center gap-1.5">
              <input type="date" aria-label="From date" value={from} onChange={(e) => reset(setFrom)(e.target.value)} style={{ border: "1px solid var(--border)", color: from ? "var(--ink)" : "var(--ink-faint)" }} className="rounded-lg bg-canvas px-2.5 py-2 text-xs outline-none" />
              <span className="text-xs text-ink-faint">to</span>
              <input type="date" aria-label="To date" value={to} onChange={(e) => reset(setTo)(e.target.value)} style={{ border: "1px solid var(--border)", color: to ? "var(--ink)" : "var(--ink-faint)" }} className="rounded-lg bg-canvas px-2.5 py-2 text-xs outline-none" />
            </div>
          </div>
          <div style={{ border: "1px solid var(--border)" }} className="flex items-center gap-2 rounded-lg bg-canvas px-3 py-2"><Search size="0.9375rem" aria-hidden="true" className="text-ink-faint" /><input value={search} onChange={(e) => reset(setSearch)(e.target.value)} placeholder="Search activity..." aria-label="Search activity" className="-my-2 w-52 bg-transparent py-2 text-sm text-ink outline-none placeholder:text-slate-400" /></div>
        </div>
        <div style={CARD} className="overflow-hidden rounded-2xl bg-white">
          {shown.length > 0 ? (
            <>
              <div className="overflow-x-auto">
                <table className="ui-table w-full text-sm">
                  <thead>
                    <tr style={{ borderBottom: "1px solid var(--border)" }} className="bg-canvas">
                      <th className="w-px whitespace-nowrap px-4 py-3 text-left text-xs font-semibold text-ink-muted" title="Times are in your device's time zone; hover a time for UTC">Date &amp; Time ({localZoneName()})</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-ink-muted">Performed By</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-ink-muted">Action</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-ink-muted">Module</th>
                      <th className="w-[38%] px-4 py-3 text-left text-xs font-semibold text-ink-muted">Activity</th>
                      <th className="w-px whitespace-nowrap px-4 py-3 text-left text-xs font-semibold text-ink-muted">Status</th>
                      <th className="w-px whitespace-nowrap px-4 py-3 text-center text-xs font-semibold text-ink-muted">Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shown.map((l, i) => {
                      const t = parts(l.datetime);
                      return (
                        <tr key={l.id} style={{ borderBottom: i < shown.length - 1 ? "1px solid var(--muted)" : "none" }} className="transition-colors">
                          <td className="whitespace-nowrap px-4 py-3.5" title={t.utc}><div className="text-xs font-semibold text-ink">{t.date}</div><div className="text-xs text-ink-faint">{t.time} {t.zone}</div></td>
                          <td className="px-4 py-3.5"><div className="font-semibold text-navy">{l.actorName}</div><div className="text-xs text-ink-faint">{ROLE[l.actorRole]}</div></td>
                          <td className="px-4 py-3.5"><ActionBadge action={l.action} /></td>
                          <td className="px-4 py-3.5 text-ink-muted">{l.module}</td>
                          <td className="px-4 py-3.5 text-ink max-lg:min-w-[15rem]">{l.description}</td>
                          <td className="px-4 py-3.5"><span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${l.status === "failed" ? "bg-danger-soft text-danger-ink" : "bg-success-soft text-success-ink"}`}>{l.status}</span></td>
                          <td className="px-4 py-3.5 text-center"><button type="button" onClick={() => setOpen(l)} className="cursor-pointer whitespace-nowrap text-xs font-semibold text-primary hover:underline">View Details</button></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div style={{ borderTop: "1px solid var(--border)" }} className="flex items-center justify-between px-5 py-3">
                <span className="text-xs text-ink-faint">Showing {(safe - 1) * PAGE + 1}–{Math.min(safe * PAGE, filtered.length)} of {filtered.length}</span>
                <div className="flex items-center gap-1.5">
                  <button type="button" onClick={() => setPage(Math.max(1, safe - 1))} disabled={safe === 1} style={arrow(safe === 1)} aria-label="Previous page" className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg transition-colors hover:bg-canvas disabled:cursor-not-allowed"><ChevronLeft size="0.875rem" aria-hidden="true" /></button>
                  <span className="px-1 text-xs font-semibold text-ink-muted">Page {safe} of {pages}</span>
                  <button type="button" onClick={() => setPage(Math.min(pages, safe + 1))} disabled={safe === pages} style={arrow(safe === pages)} aria-label="Next page" className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg transition-colors hover:bg-canvas disabled:cursor-not-allowed"><ChevronRight size="0.875rem" aria-hidden="true" /></button>
                </div>
              </div>
            </>
          ) : (
            <div className="py-14 text-center">
              <History size="1.75rem" aria-hidden="true" className="mx-auto mb-2 text-line-strong" />
              <p className="mb-1 text-sm font-semibold text-ink">{logs.length ? "No activity matches these filters" : "No activity yet"}</p>
              <p className="text-xs text-ink-faint">{logs.length ? "Change or clear the filters." : chair ? "Conference activities will appear here as users perform actions." : "Relevant changes and actions related to your work will appear here."}</p>
            </div>
          )}
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-ink-faint" aria-live="polite">
          <span>{logs.length} {logs.length === 1 ? "entry" : "entries"} loaded, newest first.{older.hasMore ? " Filters and search look through the entries loaded so far." : " That is everything."}</span>
          {older.hasMore && <button type="button" onClick={() => void older.load()} disabled={older.loading} className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line-strong bg-white px-3 py-1.5 text-xs font-semibold text-ink-soft hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-60">{older.loading && <Spinner size={13} label="Loading older activity" />} {older.loading ? "Loading…" : "Load older activity"}</button>}
          {older.error && <span role="alert" className="font-semibold text-danger-ink">{older.error}</span>}
        </div>
      </div>
      <Detail log={open} onClose={() => setOpen(null)} chair={chair} />
    </>
  );
}

/** Conference Settings › Activity Logs (the chair). */
export function ActivityLogsPage({ slug }: { slug: string }) {
  const { state, retry } = useActivityLogs(slug);
  const older = useOlderRows(state.status === "ready" ? state.first : null, (cursor) => getChairService().then((s) => s.loadActivityPage!(slug, cursor)));
  const gate = workspaceGate(state, retry, { title: "Activity Logs", loadingLabel: "Loading the activity logs", missingTitle: "We couldn't find that conference.", missingText: "It doesn't exist, or you are not a chair of it. Pick one from My Conferences.", errorTitle: "Couldn't load the activity logs." });
  if (gate || state.status !== "ready") return gate;
  const { conference, roles, others, screening } = state;
  return (
    <ConferenceShell role="chair" conference={conference} roles={roles} others={others} active="settings/activity-logs" screening={screening}>
      <LogsView logs={older.rows} older={older} chair crumbs={[{ label: "My Conferences", href: "/dashboard" }, ...settingsCrumbs(conference.id, conference.acronym), { label: "Activity Logs", strong: true }]} />
    </ConferenceShell>
  );
}

/** Author › Activity Log and Reviewer › Activity Log: the person's own view (an author: what they did and what the chair did to their papers; a reviewer:
 *  their reviews and the chair assigning or removing them). */
export function MyActivityLogsPage({ slug, role }: { slug: string; role: "author" | "reviewer" }) {
  const { state, retry } = useConferenceFrame(slug, role);
  const [first, setFirst] = useState<LogPage<ChairActivityLog> | null>(null);
  const [problem, setProblem] = useState("");
  useEffect(() => {
    let alive = true;
    loadMyActivityPage(slug, role).then((p) => { if (alive) setFirst(p); }, (e: unknown) => { if (alive) setProblem(e instanceof Error ? e.message : "Something went wrong."); });
    return () => { alive = false; };
  }, [slug, role]);
  const older = useOlderRows(first, (cursor) => loadMyActivityPage(slug, role, cursor));
  const logs = first ? older.rows : null;
  const gate = workspaceGate(state, retry, { title: "Activity Logs", loadingLabel: "Loading the activity log", missingTitle: "We couldn't find that conference.", missingText: `It doesn't exist, or you hold no ${role} role in it. Pick one from My Conferences.`, errorTitle: "Couldn't load the activity log." });
  if (gate || state.status !== "ready") return gate;
  const { conference, roles, others } = state;
  return (
    <ConferenceShell role={role} conference={conference} roles={roles} others={others} active="activity-log">
      {problem ? (
        <><PageHeader title="Activity Logs" breadcrumbs={[{ label: "My Conferences", href: "/dashboard" }, { label: conference.acronym }]} /><p role="alert" className="m-8 rounded-xl sm:mt-4 border border-danger bg-danger-soft px-4 py-3 text-sm font-semibold text-danger-ink">{problem}</p></>
      ) : logs === null ? (
        <><PageHeader title="Activity Logs" breadcrumbs={[{ label: "My Conferences", href: "/dashboard" }, { label: conference.acronym }]} /><div role="status" aria-label="Loading the activity log" className="p-8 sm:pt-4"><div className="h-48 animate-pulse rounded-2xl border border-line bg-white" /></div></>
      ) : (
        <LogsView logs={logs} older={older} chair={false} crumbs={[{ label: "My Conferences", href: "/dashboard" }, { label: conference.acronym }]} />
      )}
    </ConferenceShell>
  );
}
