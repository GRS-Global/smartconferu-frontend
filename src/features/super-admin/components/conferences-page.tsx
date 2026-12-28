"use client";
/* Conferences: every conference on the platform, what it is doing and when its license ends.
   The counts on top filter the list; stage, license and country narrow it further. Deleted ones keep
   "Bring back" (they return archived). */
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Download, Library, RotateCcw } from "lucide-react";
import { loadConferencePage, loadDeletionRequests, undeleteConference, type AdminConference, type DeletionRequest, type ConferenceCounts, type ConferenceStatus } from "../services";
import { useDebounced, usePagedList, useServerSort } from "../use-paged-list";
import { DateRange } from "./date-range";
import { DeletionRequestsBanner } from "./deletion-banner";
import { Badge, Button, Card, downloadCsv, errorText, Failed, FilterTile, fmtDate, fmtMoney, fmtNum, Loading, MiniMeter, PageTitle, ScrollMore, SelectFilter, SortTh, Toast, waitingLabel, type Tone } from "./ui";

export const CONF_STATUS: Record<ConferenceStatus, [string, Tone]> = {
  pending_approval: ["Waiting for approval", "warning"],
  active: ["Active", "success"],
  archived: ["Archived", "warning"],
  rejected: ["Declined", "danger"],
  deleted: ["Deleted", "danger"],
};

/* What the list shows: a live conference is on its trial, past its license, or finished (its dates are over). */
export type ShownStatus = ConferenceStatus | "trial" | "expired" | "finished" | "suspended";
export const SHOWN_STATUS: Record<"trial" | "expired" | "finished" | "suspended", [string, Tone]> = { trial: ["Trial", "warning"], expired: ["Expired", "neutral"], finished: ["Finished", "neutral"], suspended: ["Suspended", "danger"] };
const todayIso = () => new Date().toISOString().slice(0, 10);
export function shownStatus(c: AdminConference): ShownStatus {
  if (c.suspended) return "suspended";
  if (c.status !== "active") return c.status;
  if (c.licenseExpiry < todayIso()) return "expired";
  if (c.endDate && c.endDate.slice(0, 10) < todayIso()) return "finished";
  return c.onTrial ? "trial" : "active";
}
export const statusBadge = (c: AdminConference): [string, Tone] => {
  const s = shownStatus(c);
  return s === "trial" || s === "expired" || s === "finished" || s === "suspended" ? SHOWN_STATUS[s] : CONF_STATUS[s];
};
export const daysLeft = (iso: string) => Math.round((new Date(iso).getTime() - new Date(todayIso()).getTime()) / 86_400_000);

/** Where a live conference stands, from its dates. */
export type StageKey = "setup" | "open" | "review" | "now" | "over";
export function stageOf(c: AdminConference, today = todayIso()): StageKey {
  if (c.endDate && c.endDate.slice(0, 10) < today) return "over";
  if (c.startDate && c.startDate.slice(0, 10) <= today) return "now";
  if (!c.submissionDeadline) return "setup";
  return c.submissionDeadline.slice(0, 10) >= today ? "open" : "review";
}
export const STAGE_LABEL: Record<StageKey, [string, Tone]> = {
  setup: ["Setting up", "neutral"],
  open: ["Call for papers", "success"],
  review: ["Reviewing", "primary"],
  now: ["Happening now", "warning"],
  over: ["Event over", "neutral"],
};

const place = (c: AdminConference) => [c.city, c.country].filter(Boolean).join(", ");
const modeLabel = (m: string | null) => (!m ? "" : /hybrid/i.test(m) ? "Hybrid" : /online|virtual/i.test(m) ? "Online" : /person|physical|offline/i.test(m) ? "In person" : m);
const dateRange = (c: AdminConference) => {
  if (!c.startDate) return "Dates not set";
  const a = new Date(c.startDate);
  const b = c.endDate ? new Date(c.endDate) : a;
  const month = (d: Date) => d.toLocaleDateString("en-GB", { month: "short" });
  if (a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth()) return a.getDate() === b.getDate() ? fmtDate(c.startDate) : `${a.getDate()}–${b.getDate()} ${month(b)} ${b.getFullYear()}`;
  return `${fmtDate(c.startDate)} – ${fmtDate(c.endDate)}`;
};
const shortDate = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

/* The counts on top: each is a group of statuses. */
type Group = "all" | "live" | "trial" | "waiting" | "finished" | "closed";
type StageFilter = "any" | StageKey;
type LicenseFilter = "any" | "week" | "soon" | "trial" | "ended";
/** The columns that start with the biggest number. */
const DESC_FIRST = ["papers", "reviews", "registered"] as const;

/** The stage column: for a live conference where it stands (with a note), otherwise its status. */
function stageCell(c: AdminConference, deletedReason: string | undefined): { label: string; tone: Tone; note: string } {
  const s = shownStatus(c);
  const f = c.figures;
  if (s === "pending_approval") return { label: "Waiting approval", tone: "warning", note: c.createdAt ? `Asked ${waitingLabel(c.createdAt).toLowerCase()}` : "" };
  if (s === "rejected") return { label: "Declined", tone: "danger", note: "" };
  if (s === "deleted") return { label: "Deleted", tone: "danger", note: deletedReason ?? "" };
  if (s === "suspended") return { label: "Suspended", tone: "danger", note: "Read-only for its team" };
  if (s === "archived") return { label: "Archived", tone: "neutral", note: "Closed by its chair" };
  if (s === "expired") return { label: "License ended", tone: "neutral", note: `On ${fmtDate(c.licenseExpiry)}` };
  const stage = stageOf(c);
  const [label, tone] = STAGE_LABEL[stage];
  const note =
    stage === "open" && c.submissionDeadline ? `Deadline ${shortDate(c.submissionDeadline)}`
    : stage === "review" ? (f && f.reviews.total ? (f.reviews.overdue ? `${f.reviews.overdue} reviews overdue` : f.reviews.done === f.reviews.total ? "Reviews done" : "Reviews coming in") : "No reviewers yet")
    : stage === "now" ? `Until ${shortDate(c.endDate ?? c.startDate!)}`
    : stage === "over" ? `Ended ${shortDate(c.endDate!)}`
    : "No deadline set yet";
  return { label, tone, note };
}

/** The license column: how long is left, and whether it's the trial. */
function licenseCell(c: AdminConference): { label: string; tone: Tone; note: string } {
  if (c.status !== "active" && c.status !== "archived") return { label: c.status === "pending_approval" ? "No license yet" : "—", tone: "neutral", note: "" };
  const left = daysLeft(c.licenseExpiry);
  const label = left < 0 ? `Ended ${-left} day${left === -1 ? "" : "s"} ago` : left === 0 ? "Ends today" : left <= 60 ? `Ends in ${left} day${left === 1 ? "" : "s"}` : `${Math.round(left / 30)} months left`;
  const tone: Tone = left < 0 ? "neutral" : left <= 7 ? "danger" : left <= 30 ? "warning" : "neutral";
  return { label, tone, note: c.onTrial ? "Trial · 30 days" : `Until ${fmtDate(c.licenseExpiry)}` };
}

export function ConferencesPage() {
  const router = useRouter();
  // The conferences come one page at a time from the server, which filters, sorts and counts them; the reason a conference was deleted is read only for the deleted rows shown.
  const [dels, setDels] = useState<DeletionRequest[]>([]);
  // The Dashboard opens this page on a group / license (?group=live&license=week), so its figure is the figure here.
  const asked = useSearchParams();
  const [group, setGroup] = useState<Group>(() => (["live", "trial", "waiting", "finished", "closed"] as const).find((g) => g === asked.get("group")) ?? "all");
  const [stage, setStage] = useState<StageFilter>("any");
  const [license, setLicense] = useState<LicenseFilter>(() => (["week", "soon", "trial", "ended"] as const).find((l) => l === asked.get("license")) ?? "any");
  const [country, setCountry] = useState("any");
  const [created, setCreated] = useState({ from: "", to: "" });
  const [starts, setStarts] = useState({ from: "", to: "" });
  const [query, setQuery] = useState("");
  const [bringBack, setBringBack] = useState<AdminConference | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const searched = useDebounced(query, 300);
  const { sort, toggle } = useServerSort({ key: "created", dir: "desc" }, DESC_FIRST);
  const list = usePagedList<AdminConference, { counts: ConferenceCounts; countries: string[] }>(
    `${group}|${stage}|${license}|${country}|${searched}|${sort.key}|${sort.dir}|${created.from}|${created.to}|${starts.from}|${starts.to}`,
    (offset) => loadConferencePage({ group, stage, license, country, search: searched, sort: sort.key, dir: sort.dir, offset, createdFrom: created.from, createdTo: created.to, startFrom: starts.from, startTo: starts.to }).then((p) => ({ rows: p.rows, total: p.total, extra: { counts: p.counts, countries: p.countries } })),
  );
  const [exporting, setExporting] = useState(false);
  const sorted = list.rows;
  const reload = list.reload;
  const deletedIds = useMemo(() => list.rows.filter((c) => c.status === "deleted").map((c) => c.id), [list.rows]);
  const deletedKey = deletedIds.filter((id) => !dels.some((d) => d.conferenceId === id)).join(",");
  useEffect(() => {
    if (!deletedKey) return;
    let current = true;
    const ids = deletedKey.split(",");
    (async () => {
      const found: DeletionRequest[] = [];
      for (let i = 0; i < ids.length; i += 100) found.push(...(await loadDeletionRequests("approved", undefined, ids.slice(i, i + 100))));
      if (current) setDels((all) => [...all, ...found.filter((d) => !all.some((x) => x.id === d.id))]);
    })().catch(() => undefined);
    return () => { current = false; };
  }, [deletedKey]);
  const deletions = dels;
  // Who asked for a deleted conference to go, and why.
  const deletedBy = useMemo(() => new Map(deletions.filter((d) => d.status === "approved").map((d) => [d.conferenceId, d])), [deletions]);
  if (list.extra === null && list.loading) return <Loading />;
  if (list.extra === null) return <Failed error={list.error} onRetry={list.reload} />;
  const counts = list.extra.counts;
  const countries = list.extra.countries;
  const count = (g: Group) => counts[g];

  const th = (label: string, key: string, className?: string) => <SortTh label={label} sortKey={key} sort={sort} onSort={toggle} className={className} />;
  const endingSoon = counts.endingSoon;
  const tiles: { g: Group; label: string; note: string }[] = [
    { g: "all", label: "All conferences", note: `${count("closed")} suspended, declined or deleted` },
    { g: "live", label: "Live", note: endingSoon ? `${endingSoon} license${endingSoon === 1 ? "" : "s"} end in 30 days` : "No license ends in 30 days" },
    { g: "trial", label: "On trial", note: "First 30 days, no license yet" },
    { g: "waiting", label: "Waiting approval", note: "Conference requests" },
    { g: "finished", label: "Finished", note: "Over, archived or license ended" },
    { g: "closed", label: "Suspended or deleted", note: "Declined ones too" },
  ];
  const filtered = stage !== "any" || license !== "any" || country !== "any" || query.trim() !== "" || Boolean(created.from || created.to || starts.from || starts.to);

  // The file holds every conference that matches the filters, not only the ones shown: they are read 200 at a time.
  const exportCsv = async () => {
    setExporting(true);
    try {
      const all: AdminConference[] = [];
      for (;;) {
        const page = await loadConferencePage({ group, stage, license, country, search: searched, sort: sort.key, dir: sort.dir, limit: 200, offset: all.length, createdFrom: created.from, createdTo: created.to, startFrom: starts.from, startTo: starts.to });
        all.push(...page.rows);
        if (page.rows.length === 0 || all.length >= page.total) break;
      }
      downloadCsv(
      `conferences-${todayIso()}.csv`,
      ["Acronym", "Title", "Status", "Stage", "Chair", "Chair email", "Institution", "Start", "End", "City", "Country", "Mode", "Papers", "Accepted", "Withdrawn", "Reviews done", "Reviews asked", "Reviews overdue", "Registered", "Paid", "Fees", "License ends", "On trial", "Created"],
      all.map((c) => {
        const f = c.figures;
        return [c.acronym, c.title, statusBadge(c)[0], c.status === "active" ? STAGE_LABEL[stageOf(c)][0] : "", c.requester?.name, c.requester?.email, c.requester?.affiliation, c.startDate?.slice(0, 10), c.endDate?.slice(0, 10), c.city, c.country, modeLabel(c.mode), c.papers, f?.accepted, f?.withdrawn, f?.reviews.done, f?.reviews.total, f?.reviews.overdue, f?.registrations.total, f?.registrations.paid, f?.fees.map((x) => fmtMoney(x.total, x.currency)).join(" + "), c.licenseExpiry, c.onTrial ? "Yes" : "No", c.createdAt?.slice(0, 10)];
      }),
    );
    } catch (e) {
      setToast(errorText(e));
    } finally {
      setExporting(false);
    }
  };

  const confirmBringBack = async () => {
    if (!bringBack) return;
    setBusy(true);
    setActionError(null);
    try {
      await undeleteConference(bringBack.id);
      setToast(`${bringBack.acronym} is back (archived). Its chair is told.`);
      setBringBack(null);
      reload();
    } catch (e) {
      setActionError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageTitle
        title="Conferences"
        description="Every conference on the platform: where it stands, how busy it is and when its license ends."
        icon={Library}
        actions={<Button variant="outline" tone="neutral" onClick={() => void exportCsv()} busy={exporting} disabled={sorted.length === 0}><Download size="0.9375rem" aria-hidden="true" />Export CSV</Button>}
      />
      <div className="mb-6 empty:hidden">
        <DeletionRequestsBanner requests={deletions} />
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 mb-5">
        {tiles.map((t) => (
          <FilterTile key={t.g} label={t.label} n={fmtNum(count(t.g))} note={t.note} active={group === t.g} onClick={() => setGroup(group === t.g ? "all" : t.g)} />
        ))}
      </div>
      <Card className="!p-0">
        <div className="flex flex-wrap items-center gap-2 px-5 py-4" style={{ borderBottom: "1px solid var(--border)" }}>
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, chair, institution or place" aria-label="Search conferences" className="sa-input !w-full sm:!w-72" />
          <SelectFilter<StageFilter> label="Stage" value={stage} onChange={setStage} options={[["any", "Any stage"], ["setup", "Setting up"], ["open", "Call for papers open"], ["review", "Reviewing"], ["now", "Happening now"], ["over", "Event over"]]} />
          <SelectFilter<LicenseFilter> label="License" value={license} onChange={setLicense} options={[["any", "Any license"], ["week", "Ends in 7 days"], ["soon", "Ends in 30 days"], ["trial", "On trial"], ["ended", "Ended"]]} />
          <SelectFilter<string> label="Country" value={country} onChange={setCountry} options={[["any", "All countries"], ...countries.map((x) => [x, x] as [string, string])]} />
          <DateRange label="Created" from={created.from} to={created.to} onChange={(from, to) => setCreated({ from, to })} />
          <DateRange label="Starts" from={starts.from} to={starts.to} onChange={(from, to) => setStarts({ from, to })} />
          {filtered && <button type="button" className="text-[0.8125rem] font-semibold cursor-pointer px-2" style={{ color: "var(--primary)" }} onClick={() => { setStage("any"); setLicense("any"); setCountry("any"); setQuery(""); setCreated({ from: "", to: "" }); setStarts({ from: "", to: "" }); }}>Clear filters</button>}
          <span className="ml-auto text-[0.8125rem]" style={{ color: "var(--text-muted)" }}>Showing {fmtNum(list.total)} of {fmtNum(count("all"))}</span>
        </div>
        <table className="sa-table sa-fit">
          <thead>
            <tr>
              {th("Conference", "conference", "!pl-5 w-[30%] xl:w-[27%]")}
              {th("When & where", "dates", "hidden xl:table-cell w-[15%]")}
              <th className="w-[16%] xl:w-[14%]">Stage</th>
              {th("Papers", "papers", "w-[10%] xl:w-[8%]")}
              {th("Reviews", "reviews", "w-[15%] xl:w-[12%]")}
              {th("Registered", "registered", "w-[13%] xl:w-[11%]")}
              {th("License", "license", "!pr-5 w-[16%] xl:w-[13%]")}
            </tr>
          </thead>
          <tbody>
            {sorted.map((c) => {
              const f = c.figures;
              const st = stageCell(c, deletedBy.get(c.id)?.reason);
              const lic = licenseCell(c);
              const deleted = c.status === "deleted";
              const pct = f && f.reviews.total ? (f.reviews.done / f.reviews.total) * 100 : 0;
              const where = [place(c), modeLabel(c.mode)].filter(Boolean).join(" · ");
              const chair = c.requester ? [c.requester.name, c.requester.affiliation].filter(Boolean).join(" · ") + (f && f.chairs > 1 ? ` (+${f.chairs - 1})` : "") : "";
              return (
                <tr key={c.id} className={deleted ? undefined : "sa-clickable cursor-pointer"} onClick={deleted ? undefined : () => router.push(`/super-admin/conferences/${c.id}`)} style={deleted ? { opacity: 0.85 } : undefined}>
                  <td className="!pl-5">
                    <div className="flex items-start gap-3 min-w-0">
                      <span className="sa-mark hidden lg:flex" style={{ background: "#EDE9FE", color: "#5B21B6" }} aria-hidden="true">{c.acronym.replace(/[^A-Za-z0-9]/g, "").slice(0, 2).toUpperCase()}</span>
                      <div className="min-w-0">
                        <Link href={`/super-admin/conferences/${c.id}`} onClick={(e) => e.stopPropagation()} className="font-bold hover:underline" style={{ color: "var(--text)" }}>{c.acronym}</Link>
                        <p className="text-[0.7813rem] truncate" style={{ color: "var(--text-muted)" }} title={c.title}>{c.title}</p>
                        {chair && <p className="text-[0.75rem] truncate" style={{ color: "var(--text-faint)" }} title={chair}>Chair: {chair}</p>}
                        {/* Below xl the date and place sit here (their column is hidden). */}
                        <p className="xl:hidden text-[0.75rem] truncate" style={{ color: "var(--text-faint)" }}>{[dateRange(c), where].filter(Boolean).join(" · ")}</p>
                      </div>
                    </div>
                  </td>
                  <td className="hidden xl:table-cell">
                    <p className="text-[0.8125rem]" style={{ color: "var(--text)" }}>{dateRange(c)}</p>
                    <p className="text-[0.75rem] truncate" style={{ color: "var(--text-muted)" }} title={where}>{where || "Place not set"}</p>
                  </td>
                  <td>
                    <Badge tone={st.tone}>{st.label}</Badge>
                    {st.note && <p className="text-[0.75rem] mt-1 line-clamp-2" style={{ color: "var(--text-muted)" }} title={st.note}>{st.note}</p>}
                    {deleted && (
                      <button type="button" onClick={() => setBringBack(c)} className="mt-1.5 inline-flex items-center gap-1 text-[0.7813rem] font-semibold cursor-pointer hover:underline" style={{ color: "var(--success-ink)" }}>
                        <RotateCcw size="0.8125rem" aria-hidden="true" />
                        Bring back
                      </button>
                    )}
                  </td>
                  <td>
                    <p className="font-bold" style={{ color: "var(--text)" }}>{fmtNum(c.papers)}</p>
                    {f && c.papers > 0 && <p className="text-[0.75rem]" style={{ color: "var(--text-muted)" }}>{f.accepted ? `${fmtNum(f.accepted)} accepted` : "None accepted"}</p>}
                  </td>
                  <td>
                    {f && f.reviews.total ? (
                      <>
                        <p className="text-[0.8125rem]" style={{ color: "var(--text)" }}><b>{fmtNum(f.reviews.done)}</b> of {fmtNum(f.reviews.total)}</p>
                        <MiniMeter pct={pct} />
                        <p className="text-[0.7188rem] mt-0.5" style={{ color: f.reviews.overdue ? "var(--danger-ink)" : "var(--text-muted)" }}>{f.reviews.overdue ? `${fmtNum(f.reviews.overdue)} overdue` : `${Math.round(pct)}% done`}</p>
                      </>
                    ) : (
                      <span className="text-[0.8125rem]" style={{ color: "var(--text-faint)" }}>Not started</span>
                    )}
                  </td>
                  <td>
                    {f && (f.registrations.total || f.registrations.paid) ? (
                      <>
                        <p className="font-bold" style={{ color: "var(--text)" }}>{fmtNum(f.registrations.total)}</p>
                        <p className="text-[0.75rem]" style={{ color: "var(--text-muted)" }}>{f.fees[0] ? `${fmtNum(f.registrations.paid)} paid · ${fmtMoney(f.fees[0].total, f.fees[0].currency)}${f.fees.length > 1 ? " +" : ""}` : "None paid yet"}</p>
                      </>
                    ) : (
                      <span className="text-[0.8125rem]" style={{ color: "var(--text-faint)" }}>None yet</span>
                    )}
                  </td>
                  <td className="!pr-5">
                    {lic.label === "—" ? <span style={{ color: "var(--text-faint)" }}>—</span> : <Badge tone={lic.tone}>{lic.label}</Badge>}
                    {lic.note && <p className="text-[0.75rem] mt-1" style={{ color: "var(--text-muted)" }}>{lic.note}</p>}
                  </td>
                </tr>
              );
            })}
            {sorted.length === 0 && (
              <tr>
                <td colSpan={7} className="!pl-5 py-8 text-[0.8438rem]" style={{ color: "var(--text-muted)" }}>
                  {filtered ? "No conference matches these filters." : "No conferences here."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
        <ScrollMore shown={sorted.length} total={list.total} hasMore={list.hasMore} onMore={list.more} busy={list.loadingMore} noun="conferences" />
      </Card>
      {bringBack && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center px-4" onKeyDown={(e) => e.key === "Escape" && setBringBack(null)}>
          <div className="absolute inset-0" style={{ background: "rgba(11,16,32,0.45)" }} onClick={() => setBringBack(null)} />
          <div className="relative w-full max-w-[27.5rem] max-h-[calc(100dvh-2rem)] overflow-y-auto bg-white rounded-2xl p-6 sa-pop" style={{ boxShadow: "var(--shadow-pop)" }} role="dialog" aria-modal="true" aria-labelledby="sa-bringback-title">
            <span className="inline-flex w-11 h-11 rounded-xl items-center justify-center mb-4" style={{ background: "var(--success-soft)", color: "var(--success-ink)" }}>
              <RotateCcw size="1.375rem" />
            </span>
            <h2 id="sa-bringback-title" className="text-[1.1875rem] font-bold" style={{ color: "var(--text)" }}>
              Bring back {bringBack.acronym}?
            </h2>
            <p className="text-[0.8438rem] mt-1.5 mb-5" style={{ color: "var(--text-muted)" }}>
              It returns as <b style={{ color: "var(--text)" }}>archived</b>, with all its papers, reviews and authors. {bringBack.requester?.name ?? "Its chair"} is told. They can restore it to active from Conference Settings.
            </p>
            {actionError && (
              <p role="alert" className="text-[0.8125rem] -mt-2 mb-4" style={{ color: "var(--danger-ink)" }}>
                {actionError}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <Button tone="neutral" variant="soft" onClick={() => setBringBack(null)}>
                Cancel
              </Button>
              <Button tone="success" autoFocus busy={busy} onClick={() => void confirmBringBack()}>
                <RotateCcw size="0.9375rem" />
                Bring back
              </Button>
            </div>
          </div>
        </div>
      )}
      <Toast text={toast} onDone={() => setToast(null)} />
    </>
  );
}
