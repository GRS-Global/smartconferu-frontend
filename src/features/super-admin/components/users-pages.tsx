"use client";
/* Users (the prototype's UsersPage + UserDetailPage): everyone with an account, what they do on the
   platform, how their account stands and when they were last here. The counts on top come from the
   server and filter the list (role, account state, when they joined: filtered by the API, 50 at a
   time, "Load more"). Suspend is a quiet button (red only on hover); your own row is tagged "You".
   "View as user", "Reset 2-step", "Merge accounts" and signed-in devices need backend work: shown,
   disabled, "Coming soon". */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ApiError } from "../api";
import { useEffect, useState } from "react";
import { publicFileUrl } from "@/lib/api-client";
import { Ban, Download, Eye, GitMerge, KeyRound, LogOut, Monitor, RotateCcw, Smartphone, Users as UsersIcon } from "lucide-react";
import { useAdmin } from "../session";
import { loadConferencePage, loadDeletionRequests, loadUser, loadUserSessions, loadUsers, loadUsersSummary, mergeUsers, reactivateUser, resetUserMfa, revokeUserSession, suspendUser, type AdminSession, type AdminUser, type UserRoleFilter, type UserSeenFilter, type UserStateFilter } from "../services";
import { DateRange } from "./date-range";
import { ViewAsPanel } from "./view-as";
import { useData } from "../use-data";
import { CONF_STATUS } from "./conferences-page";
import { Avatar, Badge, Button, Card, CardTitle, downloadCsv, ScrollMore, errorText, Failed, FilterTile, fmtDate, fmtDateTime, fmtNum, Loading, PageTitle, SelectFilter, seenLabel, SortTh, Toast, useSort, type Tone, deviceOf } from "./ui";

const ROLE_LABEL: Record<string, [string, Tone]> = {
  super_admin: ["Super admin", "neutral"],
  chair: ["Chair", "primary"],
  cfp_manager: ["CFP manager", "warning"],
  reviewer: ["Reviewer", "accent"],
  author: ["Author", "secondary"],
};
const RoleBadges = ({ roles }: { roles: string[] }) => (
  <div className="flex gap-1 flex-wrap">
    {roles.length === 0 ? (
      <span style={{ color: "var(--text-faint)" }}>—</span>
    ) : (
      roles.map((r) => (
        <Badge key={r} tone={(ROLE_LABEL[r] ?? [r, "neutral"])[1]}>
          {(ROLE_LABEL[r] ?? [r])[0]}
        </Badge>
      ))
    )}
  </div>
);
const StatusBadge = ({ status }: { status: AdminUser["status"] }) => (status === "disabled" ? <Badge tone="danger">Suspended</Badge> : status === "deleted" ? <Badge tone="danger">Deleted</Badge> : <Badge tone="success">Active</Badge>);

const plural = (n: number, one: string, many = `${one}s`) => `${fmtNum(n)} ${n === 1 ? one : many}`;
/** "Chairs 2 conferences · 6 papers (2 accepted) · 18 reviews, 2 overdue" — what they do here. */
function WorkCell({ u }: { u: AdminUser }) {
  const w = u.work;
  const parts: React.ReactNode[] = [];
  if (w.chairs) parts.push(<span key="c">Chairs {plural(w.chairs, "conference")}</span>);
  if (w.papers) parts.push(<span key="p">{plural(w.papers, "paper")}{w.accepted ? ` (${fmtNum(w.accepted)} accepted)` : ""}</span>);
  if (w.reviews || w.overdue)
    parts.push(
      <span key="r">
        {plural(w.reviews, "review")}
        {w.overdue > 0 && <b style={{ color: "var(--danger-ink)" }}>, {fmtNum(w.overdue)} overdue</b>}
      </span>,
    );
  if (parts.length === 0) return <span style={{ color: "var(--text-faint)" }}>Nothing yet</span>;
  return <span className="text-[0.8125rem] leading-snug" style={{ color: "var(--text-soft)" }}>{parts.flatMap((p, i) => (i ? [<span key={`s${i}`}> · </span>, p] : [p]))}</span>;
}
/** The account column: can they sign in, and how well is it protected. */
function accountOf(u: AdminUser): { label: string; tone: Tone; note: string } {
  if (u.status === "disabled") return { label: "Suspended", tone: "danger", note: "Can't sign in" };
  if (u.status === "deleted") return { label: "Deleted", tone: "danger", note: "Deleted by the user · can be restored" };
  if (!u.emailVerified) return { label: "Email not verified", tone: "warning", note: "Can't submit yet" };
  return { label: "Active", tone: "success", note: u.twoStepOn ? "2-step on" : "Password only" };
}

/* The counts on top; each filters the list. */
type Tile = "all" | "chair" | "reviewer" | "author" | "unverified" | "suspended";
type JoinedFilter = "any" | "7" | "30" | "365";
/** Suspend / reactivate straight away (as in the prototype); calls back with the updated user. */
function useStatusToggle(onDone: (u: AdminUser) => void, onError: (text: string) => void) {
  const [busy, setBusy] = useState<string | null>(null);
  const toggle = async (u: AdminUser) => {
    setBusy(u.id);
    try {
      onDone(u.status === "active" ? await suspendUser(u.id) : await reactivateUser(u.id));
    } catch (e) {
      onError(errorText(e));
    } finally {
      setBusy(null);
    }
  };
  return { busy, toggle };
}

const USERS_EXPORT_MAX = 5000;

export function UsersPage() {
  const router = useRouter();
  const { me } = useAdmin();
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [role, setRole] = useState<"any" | UserRoleFilter>("any");
  const [state, setState] = useState<"any" | UserStateFilter>("any");
  const [joined, setJoined] = useState<JoinedFilter>("any");
  const [joinedRange, setJoinedRange] = useState({ from: "", to: "" });
  const [seen, setSeen] = useState<UserSeenFilter | "any">("any");
  const [rows, setRows] = useState<AdminUser[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const summary = useData(loadUsersSummary);
  const { busy, toggle: toggleStatus } = useStatusToggle(
    (next) => {
      setRows((r) => r.map((x) => (x.id === next.id ? { ...next, work: next.work ?? x.work } : x)));
      setToast(next.status === "disabled" ? `${next.name} is suspended` : `${next.name} can sign in again`);
      summary.reload();
    },
    (text) => setToast(text),
  );

  useEffect(() => {
    const t = setTimeout(() => setSearch(query.trim()), 300);
    return () => clearTimeout(t);
  }, [query]);

  const filters = { search: search || undefined, role: role === "any" ? undefined : role, state: state === "any" ? undefined : state, joinedDays: joined === "any" ? undefined : Number(joined), joinedFrom: joinedRange.from || undefined, joinedTo: joinedRange.to || undefined, lastSeen: seen === "any" ? undefined : seen };
  const { error, loading, reload } = useData(async () => {
    const page = await loadUsers(filters);
    setRows(page.data);
    setCursor(page.nextCursor);
    return page;
  }, [search, role, state, joined, joinedRange.from, joinedRange.to, seen]);

  const loadMore = async () => {
    if (!cursor) return;
    setMore(true);
    try {
      const page = await loadUsers({ ...filters, cursor });
      setRows((r) => [...r, ...page.data]);
      setCursor(page.nextCursor);
    } catch (e) {
      setToast(errorText(e));
    } finally {
      setMore(false);
    }
  };

  /** The users matching the filters (the first 5,000, a page at a time), as a spreadsheet. */
  const exportCsv = async () => {
    setExporting(true);
    try {
      const everyone: AdminUser[] = [];
      let next: string | undefined;
      do {
        const page = await loadUsers({ ...filters, limit: 100, cursor: next });
        everyone.push(...page.data);
        next = page.nextCursor ?? undefined;
      } while (next && everyone.length < USERS_EXPORT_MAX);
      downloadCsv(
        `users-${new Date().toISOString().slice(0, 10)}.csv`,
        ["Name", "Email", "Institution", "Country", "Roles", "Conferences chaired", "Papers", "Accepted", "Reviews done", "Reviews overdue", "Account", "Two-step", "Last signed in", "Joined"],
        everyone.map((u) => [u.name, u.email, u.affiliation, u.country, u.roles.map((r) => (ROLE_LABEL[r] ?? [r])[0]).join(", "), u.work.chairs, u.work.papers, u.work.accepted, u.work.reviews, u.work.overdue, accountOf(u).label, u.twoStepOn ? "On" : "Off", u.lastSignInAt?.slice(0, 10), u.createdAt.slice(0, 10)]),
      );
    } catch (e) {
      setToast(errorText(e));
    } finally {
      setExporting(false);
    }
  };

  const { sorted, sort, toggle } = useSort(rows, {
    user: { get: (u) => u.name },
    institution: { get: (u) => u.affiliation ?? "" },
    work: { get: (u) => u.work.chairs * 1000 + u.work.papers + u.work.reviews, first: "desc" },
    seen: { get: (u) => u.lastSignInAt ?? "", first: "desc" },
  });
  const th = (label: string, key: string, className?: string) => <SortTh label={label} sortKey={key} sort={sort} onSort={toggle} className={className} />;
  const isMe = (u: AdminUser) => u.id === me.id;

  const sum = summary.data;
  const tile: Tile = state === "unverified" ? "unverified" : state === "suspended" ? "suspended" : role === "chair" || role === "reviewer" || role === "author" ? role : "all";
  const pickTile = (t: Tile) => {
    const next = tile === t ? "all" : t;
    setRole(next === "chair" || next === "reviewer" || next === "author" ? next : "any");
    setState(next === "unverified" || next === "suspended" ? next : "any");
  };
  const tiles: { t: Tile; label: string; n: number | undefined; note: string }[] = [
    { t: "all", label: "All users", n: sum?.total, note: sum ? `+${fmtNum(sum.joinedWeek)} this week` : "" },
    { t: "chair", label: "Chairs", n: sum?.chairs, note: "Chair or track chair" },
    { t: "reviewer", label: "Reviewers", n: sum?.reviewers, note: sum ? `${fmtNum(sum.activeReviewers)} reviewed this year` : "" },
    { t: "author", label: "Authors", n: sum?.authors, note: "On at least one paper" },
    { t: "unverified", label: "Email not verified", n: sum?.unverified, note: "Can't submit yet" },
    { t: "suspended", label: "Suspended", n: sum?.suspended, note: "Can't sign in" },
  ];
  const filtered = !!search || role !== "any" || state !== "any" || joined !== "any" || Boolean(joinedRange.from || joinedRange.to) || seen !== "any";

  return (
    <>
      <PageTitle
        title="Users"
        icon={UsersIcon}
        description="Everyone with an account: what they do on the platform, how their account stands and when they were last here."
        actions={<Button variant="outline" tone="neutral" busy={exporting} onClick={() => void exportCsv()}><Download size="0.9375rem" aria-hidden="true" />Export CSV</Button>}
      />
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 mb-5">
        {tiles.map((x) => (
          <FilterTile key={x.t} label={x.label} n={x.n === undefined ? "…" : fmtNum(x.n)} note={x.note} active={tile === x.t} onClick={() => pickTile(x.t)} />
        ))}
      </div>
      <Card className="!p-0">
        <div className="flex flex-wrap items-center gap-2 px-5 py-4" style={{ borderBottom: "1px solid var(--border)" }}>
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, email or institution" aria-label="Search users" className="sa-input !w-full sm:!w-72" />
          <SelectFilter<"any" | UserRoleFilter> label="Role" value={role} onChange={(v) => setRole(v)} options={[["any", "Every role"], ["chair", "Chairs"], ["reviewer", "Reviewers"], ["author", "Authors"]]} />
          <SelectFilter<"any" | UserStateFilter> label="Account" value={state} onChange={(v) => setState(v)} options={[["any", "Any account"], ["active", "Active"], ["unverified", "Email not verified"], ["suspended", "Suspended"], ["deleted", "Deleted by user"]]} />
          <SelectFilter<JoinedFilter> label="Joined" value={joined} onChange={setJoined} options={[["any", "Joined any time"], ["7", "This week"], ["30", "Last 30 days"], ["365", "This year"]]} />
          <DateRange label="Joined" from={joinedRange.from} to={joinedRange.to} onChange={(from, to) => setJoinedRange({ from, to })} />
          <SelectFilter<UserSeenFilter | "any"> label="Last seen" value={seen} onChange={setSeen} options={[["any", "Last seen any time"], ["week", "Signed in this week"], ["quiet30", "Not for 30 days"], ["quiet90", "Not for 90 days"], ["never", "Never signed in"]]} />
          {filtered && <button type="button" className="text-[0.8125rem] font-semibold cursor-pointer px-2" style={{ color: "var(--primary)" }} onClick={() => { setQuery(""); setRole("any"); setState("any"); setJoined("any"); setJoinedRange({ from: "", to: "" }); setSeen("any"); }}>Clear filters</button>}
          <span className="ml-auto text-[0.8125rem]" style={{ color: "var(--text-muted)" }}>{filtered ? `${fmtNum(rows.length)}${cursor ? "+" : ""} found` : sum ? `${fmtNum(sum.total)} users` : ""}</span>
        </div>
        {error ? (
          <div className="p-6">
            <Failed error={error} onRetry={reload} />
          </div>
        ) : loading && rows.length === 0 ? (
          <Loading />
        ) : (
          <table className="sa-table sa-fit">
            <thead>
              <tr>
                {th("User", "user", "!pl-5 w-[34%] xl:w-[24%]")}
                {th("Institution", "institution", "hidden xl:table-cell w-[16%]")}
                <th className="w-[14%] xl:w-[11%]">Roles</th>
                {th("Work on the platform", "work", "w-[20%] xl:w-[18%]")}
                <th className="w-[15%] xl:w-[12%]">Account</th>
                {th("Last seen", "seen", "w-[12%] xl:w-[13%]")}
                <th className="!pr-5 w-[3.5rem]" aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {sorted.map((u) => {
                const acc = accountOf(u);
                const place = [u.affiliation, u.country].filter(Boolean).join(" · ");
                return (
                  <tr key={u.id} className="sa-clickable cursor-pointer" onClick={() => router.push(`/super-admin/users/${u.id}`)} style={u.status !== "active" ? { opacity: 0.75 } : undefined}>
                    <td className="!pl-5">
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar name={u.name} photoUrl={publicFileUrl(u.photoPath)} />
                        <div className="min-w-0">
                          <p className="font-semibold flex items-center gap-1.5 min-w-0" style={{ color: "var(--text)" }}>
                            <span className="truncate">{u.name}</span>
                            {isMe(u) && <Badge tone="primary">You</Badge>}
                          </p>
                          <p className="text-[0.7813rem] truncate" style={{ color: "var(--text-muted)" }} title={u.email ?? undefined}>
                            {u.email ?? "No email"}
                          </p>
                          {/* Below xl the institution sits here (its column is hidden). */}
                          {place && <p className="xl:hidden text-[0.75rem] truncate" style={{ color: "var(--text-faint)" }} title={place}>{place}</p>}
                        </div>
                      </div>
                    </td>
                    <td className="hidden xl:table-cell">
                      <p className="text-[0.8125rem] line-clamp-2" style={{ color: u.affiliation ? "var(--text)" : "var(--text-faint)" }} title={u.affiliation ?? undefined}>{u.affiliation ?? "Not given"}</p>
                      {u.country && <p className="text-[0.75rem] truncate" style={{ color: "var(--text-muted)" }}>{u.country}</p>}
                    </td>
                    <td>
                      <RoleBadges roles={u.roles} />
                    </td>
                    <td>
                      <WorkCell u={u} />
                    </td>
                    <td>
                      <Badge tone={acc.tone}>{acc.label}</Badge>
                      <p className="text-[0.75rem] mt-1" style={{ color: "var(--text-muted)" }}>{acc.note}</p>
                    </td>
                    <td className="text-[0.8125rem]">
                      <span style={{ color: u.lastSignInAt ? "var(--text-soft)" : "var(--text-faint)" }}>{seenLabel(u.lastSignInAt)}</span>
                      <span className="block text-[0.75rem]" style={{ color: "var(--text-muted)" }}>Joined {fmtDate(u.createdAt)}</span>
                    </td>
                    <td className="!pr-5 text-right" onClick={(e) => e.stopPropagation()}>
                      {/* Suspend is a quiet icon (red only on hover), so it isn't mistaken for the user's status. */}
                      {isMe(u) ? null : u.status === "active" ? (
                        <button type="button" disabled={busy === u.id} onClick={() => void toggleStatus(u)} title={`Suspend ${u.name}`} aria-label={`Suspend ${u.name}`} className="sa-icon-btn hover:!text-[var(--danger)]">
                          <Ban size="1rem" />
                        </button>
                      ) : (
                        <button type="button" disabled={busy === u.id} onClick={() => void toggleStatus(u)} title={u.status === "deleted" ? `Restore ${u.name}'s deleted account` : `Let ${u.name} sign in again`} aria-label={u.status === "deleted" ? `Restore ${u.name}` : `Reactivate ${u.name}`} className="sa-icon-btn" style={{ color: "var(--success-ink)" }}>
                          <RotateCcw size="1rem" />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
              {sorted.length === 0 && (
                <tr>
                  <td colSpan={7} className="!pl-5 py-8 text-[0.8438rem]" style={{ color: "var(--text-muted)" }}>
                    {filtered ? "No one matches these filters." : "No users yet."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
        <ScrollMore shown={rows.length} total={filtered ? undefined : sum?.total} hasMore={!!cursor} busy={more} onMore={() => void loadMore()} noun="users" />
      </Card>
      <Toast text={toast} onDone={() => setToast(null)} />
    </>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[0.8125rem] py-3" style={{ color: "var(--text-muted)" }}>
      {children}
    </p>
  );
}

export function UserDetailPage({ id }: { id: string }) {
  const router = useRouter();
  const { me } = useAdmin();
  const { data, error, loading, reload, setData } = useData(async () => {
    const [user, conferences, deletions] = await Promise.all([loadUser(id), loadConferencePage({ requesterId: id, limit: 200 }).then((p) => p.rows).catch(() => []), loadDeletionRequests(undefined, id).catch(() => [])]);
    // What this person asked for: conference requests and deletion requests.
    const requests = [
      ...conferences
        .filter((c) => c.requester?.id === id)
        .map((c) => ({ key: `c-${c.id}`, title: c.acronym, queue: "conference request", status: c.status === "pending_approval" ? "pending" : c.status === "rejected" ? "declined" : "approved", href: `/super-admin/conference-requests?open=${c.id}` })),
      ...deletions
        .filter((d) => d.requestedBy.id === id)
        .map((d) => ({ key: `d-${d.id}`, title: d.acronym, queue: "deletion request", status: d.status, href: `/super-admin/conferences/${d.conferenceId}` })),
    ];
    const sessions = await loadUserSessions(id).catch(() => [] as AdminSession[]);
    return { user, requests, sessions };
  }, [id]);
  const [toast, setToast] = useState<string | null>(null);
  const [panel, setPanel] = useState<"view" | "merge" | null>(null);
  const [mergeQuery, setMergeQuery] = useState("");
  const [mergeHits, setMergeHits] = useState<AdminUser[]>([]);
  const [mergeWith, setMergeWith] = useState("");
  const [working, setWorking] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  useEffect(() => {
    const q = mergeQuery.trim();
    if (panel !== "merge" || q.length < 2) return undefined;
    const t = setTimeout(() => {
      loadUsers({ search: q, limit: 10 })
        .then((p) => setMergeHits(p.data.filter((x) => x.id !== id && x.status === "active" && !x.roles.includes("super_admin"))))
        .catch(() => undefined);
    }, 250);
    return () => clearTimeout(t);
  }, [mergeQuery, panel, id]);
  const act = async (key: string, work: () => Promise<unknown>, done: string, after?: () => void) => {
    setWorking(key);
    setActionError(null);
    try {
      await work();
      setToast(done);
      after?.();
      reload();
    } catch (e) {
      setActionError(errorText(e));
    } finally {
      setWorking(null);
    }
  };
  const { busy, toggle } = useStatusToggle(
    (next) => {
      if (data) setData({ ...data, user: Object.assign({}, data.user, next) });
      setToast(next.status === "disabled" ? `${next.name} suspended` : `${next.name} reactivated (they can sign in again)`);
    },
    (text) => setToast(text),
  );
  if (loading && !data) return <Loading />;
  if (error instanceof ApiError && (error.status === 400 || error.status === 404)) {
    return (
      <Card className="text-center">
        <p className="text-[0.875rem] font-semibold" style={{ color: "var(--text)" }}>User not found</p>
        <p className="text-[0.8125rem] mt-1 mb-4" style={{ color: "var(--text-muted)" }}>There is no user with this address. It may have been removed, or the link is wrong.</p>
        <Link href="/super-admin/users" className="text-[0.8125rem] font-semibold hover:underline" style={{ color: "var(--primary)" }}>Back to users</Link>
      </Card>
    );
  }
  if (error || !data) return <Failed error={error} onRetry={reload} />;
  const u = data.user;
  const acc = accountOf(u);
  // Chaired first, then the rest, each by name.
  const theirs = [...u.conferences].sort((a, b) => Number(b.roles.includes("chair")) - Number(a.roles.includes("chair")) || a.acronym.localeCompare(b.acronym));
  const figures: [string, string, string, Tone?][] = [
    ["Conferences chaired", fmtNum(u.work.chairs), u.conferences.length > u.work.chairs ? `On ${plural(u.conferences.length, "conference")} in all` : ""],
    ["Papers", fmtNum(u.work.papers), u.work.papers ? `${fmtNum(u.work.accepted)} accepted` : "None yet"],
    ["Reviews handed in", fmtNum(u.work.reviews), u.work.overdue ? `${fmtNum(u.work.overdue)} overdue` : "None overdue", u.work.overdue ? "danger" : undefined],
    ["Account", acc.label, acc.note, acc.tone === "success" ? undefined : acc.tone],
    ["Last seen", seenLabel(u.lastSignInAt), `Joined ${fmtDate(u.createdAt)}`],
  ];
  const outcome: Record<string, [string, Tone]> = {
    pending: ["Pending", "warning"],
    approved: ["Approved", "success"],
    declined: ["Declined", "danger"],
    rejected: ["Rejected", "danger"],
    cancelled: ["Cancelled by chair", "neutral"],
  };

  return (
    <>
      <PageTitle title={u.name} crumb={u.name} icon={UsersIcon} parent={{ label: "Users", href: "/super-admin/users" }} />

      <Card className="mb-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <Avatar name={u.name} size={56} photoUrl={publicFileUrl(u.photoPath)} />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-[1.1875rem] font-bold" style={{ color: "var(--text)" }}>
                  {u.name}
                </h2>
                <StatusBadge status={u.status} />
              </div>
              <p className="text-[0.8438rem] mt-0.5" style={{ color: "var(--text-muted)" }}>
                {[u.email ?? "No email", u.affiliation, u.country].filter(Boolean).join(" · ")}
              </p>
              <div className="flex gap-1 mt-2 items-center flex-wrap">
                <RoleBadges roles={u.roles} />
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <Button tone="primary" variant="soft" disabled={u.status !== "active" || u.roles.includes("super_admin")} onClick={() => setPanel((p) => (p === "view" ? null : "view"))} title="Open the user app as this person, read-only — recorded in the audit log">
              <Eye size="0.9375rem" />
              View as user
            </Button>
            <Button tone="primary" variant="soft" busy={working === "mfa"} disabled={u.id === me.id} onClick={() => void act("mfa", () => resetUserMfa(u.id), `${u.name} sets up two-step verification again at the next sign-in`)} title="They set up two-step verification again at their next sign-in">
              <KeyRound size="0.9375rem" />
              Reset 2-step
            </Button>
            <Button tone="primary" variant="soft" onClick={() => setPanel((p) => (p === "merge" ? null : "merge"))}>
              <GitMerge size="0.9375rem" />
              Merge accounts
            </Button>
            {u.id === me.id || u.roles.includes("super_admin") ? null : u.status === "active" ? (
              <Button tone="neutral" variant="outline" busy={busy === u.id} className="hover:!text-[var(--danger)] hover:!border-[var(--danger)]" onClick={() => void toggle(u)}>
                <Ban size="0.9375rem" />
                Suspend
              </Button>
            ) : (
              <Button tone="success" variant="soft" busy={busy === u.id} onClick={() => void toggle(u)}>
                <RotateCcw size="0.9375rem" />
                {u.status === "deleted" ? "Restore account" : "Reactivate"}
              </Button>
            )}
          </div>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 mt-5">
          {figures.map(([label, value, note, tone]) => (
            <div key={label} className="rounded-xl p-4" style={{ background: "var(--canvas)", border: "1px solid var(--border)" }}>
              <p className="text-[0.7813rem]" style={{ color: "var(--text-muted)" }}>{label}</p>
              <p className="text-[1.1875rem] font-bold mt-1" style={{ color: "var(--text)" }}>{value}</p>
              {note && <p className="text-[0.75rem] mt-0.5 font-medium" style={{ color: tone === "danger" ? "var(--danger-ink)" : tone === "warning" ? "var(--warning-ink)" : "var(--text-muted)" }}>{note}</p>}
            </div>
          ))}
        </div>
        {panel === "view" && <ViewAsPanel who={u.name} userId={u.id} next="/dashboard" onCancel={() => setPanel(null)} onStarted={(text) => { setPanel(null); setToast(text); }} />}
        {panel === "merge" && (
          <div className="mt-5 rounded-xl p-4 sa-pop" style={{ background: "var(--primary-soft)" }}>
            <label className="block">
              <span className="block text-[0.8125rem] font-semibold mb-1.5" style={{ color: "var(--text)" }}>
                Merge this account with
              </span>
              <input className="sa-input mb-2" value={mergeQuery} onChange={(e) => setMergeQuery(e.target.value)} placeholder="Search name or email" autoFocus />
              <select className="sa-input cursor-pointer" value={mergeWith} onChange={(e) => setMergeWith(e.target.value)} aria-label="Account to merge">
                <option value="">{mergeHits.length ? "Choose the other account" : "Search above to find it"}</option>
                {mergeHits.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name} · {x.email ?? "no email"}
                  </option>
                ))}
              </select>
            </label>
            <p className="text-[0.7813rem] mt-2" style={{ color: "var(--text-soft)" }}>
              Papers, reviews, roles and profile links move to <b>{u.name}</b>; the other account is closed and its email becomes a secondary email here. Both people are emailed.
            </p>
            <div className="flex justify-end gap-2 mt-3">
              <Button tone="neutral" variant="soft" onClick={() => setPanel(null)}>
                Cancel
              </Button>
              <Button
                tone="primary"
                busy={working === "merge"}
                disabled={!mergeWith}
                onClick={() => {
                  const other = mergeHits.find((x) => x.id === mergeWith);
                  void act("merge", () => mergeUsers(u.id, mergeWith), `${other?.email ?? "The account"} merged into ${u.name}`, () => {
                    setPanel(null);
                    setMergeWith("");
                    setMergeQuery("");
                  });
                }}
              >
                Merge
              </Button>
            </div>
          </div>
        )}
      </Card>

      {actionError && (
        <p role="alert" className="text-[0.8125rem] -mt-3 mb-4" style={{ color: "var(--danger-ink)" }}>
          {actionError}
        </p>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardTitle title="Their conferences" subtitle="Where they chair, review or have a paper." />
          {theirs.length ? (
            theirs.map((c) => {
              const [label, tone] = CONF_STATUS[c.status as keyof typeof CONF_STATUS] ?? [c.status, "neutral"];
              return (
                <button key={c.id} onClick={() => router.push(`/super-admin/conferences/${c.id}`)} className="w-full flex items-center justify-between gap-3 py-2.5 border-t first:border-t-0 text-left hover:bg-[var(--row-hover)] cursor-pointer" style={{ borderColor: "var(--border)" }}>
                  <span className="text-[0.8438rem] min-w-0">
                    <b style={{ color: "var(--text)" }}>{c.acronym}</b>
                    <span className="block text-[0.7813rem] truncate" style={{ color: "var(--text-muted)" }}>
                      {c.title}
                    </span>
                    <span className="flex items-center gap-1.5 mt-1 flex-wrap">
                      <RoleBadges roles={c.roles} />
                      {c.papers > 0 && <span className="text-[0.75rem]" style={{ color: "var(--text-muted)" }}>{plural(c.papers, "paper")}</span>}
                    </span>
                  </span>
                  <Badge tone={tone}>{label}</Badge>
                </button>
              );
            })
          ) : (
            <Empty>Not on any conference yet.</Empty>
          )}
        </Card>
        <Card>
          <CardTitle title="Requests and reports" />
          {data.requests.length ? (
            data.requests.map((r) => {
              const [label, tone] = outcome[r.status] ?? [r.status, "neutral"];
              return (
                <button key={r.key} onClick={() => router.push(r.href)} className="w-full flex items-center justify-between gap-3 py-2.5 border-t first:border-t-0 text-left hover:bg-[var(--row-hover)] cursor-pointer" style={{ borderColor: "var(--border)" }}>
                  <span className="text-[0.8438rem] min-w-0">
                    <span className="block truncate" style={{ color: "var(--text)" }}>
                      {r.title}
                    </span>
                    <span className="block text-[0.7813rem]" style={{ color: "var(--text-muted)" }}>
                      {r.queue}
                    </span>
                  </span>
                  <Badge tone={tone}>{label}</Badge>
                </button>
              );
            })
          ) : (
            <Empty>Nothing waiting or decided.</Empty>
          )}
        </Card>
        <Card className="lg:col-span-2">
          <CardTitle title="Signed-in devices" />
          {data.sessions.map((s) => {
            const d = deviceOf(s.userAgent);
            const DeviceIcon = d.phone ? Smartphone : Monitor;
            return (
              <div key={s.id} className="flex items-center justify-between gap-3 py-2.5 border-t first:border-t-0" style={{ borderColor: "var(--border)" }}>
                <span className="flex items-center gap-3 text-[0.8438rem]">
                  <span className="w-9 h-9 rounded-lg inline-flex items-center justify-center" style={{ background: "var(--muted)", color: "var(--text-soft)" }}>
                    <DeviceIcon size={17} />
                  </span>
                  <span>
                    <span className="block" style={{ color: "var(--text)" }}>
                      {d.label}
                    </span>
                    <span className="block text-[0.7813rem]" style={{ color: "var(--text-muted)" }}>
                      {s.ipAddress ?? "Unknown place"} · last active {fmtDateTime(s.lastActiveAt)}
                    </span>
                  </span>
                </span>
                <Button tone="danger" variant="soft" busy={working === s.id} className="!px-3 !py-1.5 !text-[0.7813rem]" onClick={() => void act(s.id, () => revokeUserSession(u.id, s.id), `Signed ${u.name} out of ${d.label}`)}>
                  <LogOut size="0.875rem" />
                  Sign out
                </Button>
              </div>
            );
          })}
          {!data.sessions.length && <Empty>Not signed in anywhere.</Empty>}
        </Card>
      </div>
      <Toast text={toast} onDone={() => setToast(null)} />
    </>
  );
}
