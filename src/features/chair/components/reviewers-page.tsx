"use client";

import { ListScrollEnd } from "@/components/ui/scroll-paging";
import { useDebounced } from "@/lib/use-debounced";
import { tickIds, useRangeSelect } from "@/lib/use-range-select";
import { paperNo, showPaperId } from "@/lib/paper-id";
import { Bell, Check, ChevronDown, ChevronsUpDown, ChevronUp, Pencil, Plus, RefreshCw, Search, Trash2, X } from "lucide-react";
import Link from "next/link";
import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { FlowToast, type FlowToastData } from "@/components/ui/flow-toast";
import { ConferenceShell } from "@/features/workspace/components/conference-shell";
import { workspaceGate } from "@/features/workspace/components/workspace-gate";
import { sendActionEmails } from "@/services/action-emails";
import { getChairService } from "@/services/chair";
import type { PaperQuery, PoolReviewer, ReviewerRow, ReviewerRowsQuery } from "@/types/chair";
import type { Screening } from "../stage";
import { usePagedPapers } from "../use-paged-papers";
import { useReviewerRows } from "../use-reviewer-rows";
import { newAssignmentDue, reviewerConflict } from "../assign-rules";
import { prRowOf, REVIEWER_STATE } from "../peer-review";
import { useChairConference } from "../use-chair-conference";
import { chairPaperHref } from "@/lib/routes";
import { isValidEmail } from "@/lib/email";

/* The chair's reviewer committee (the prototype's PeerReviewReviewersPane): everyone invited, with the papers each one has (and
   where each review stands), the workload, the review status, and the actions: add a reviewer (an invitation email goes out),
   edit the name, remove, and "Assign papers". Not ported yet: the on-time rate column (it needs every conference's
   history), the matching of a reviewer's expertise to a paper's keywords. */

const CARD = { border: "1px solid var(--border)", boxShadow: "var(--shadow-card)" } as const;
const FCTL = "h-7 w-full rounded-md border-[1.5px] border-line bg-white text-[0.6875rem] normal-case tracking-normal outline-none focus:border-primary";
const STATUS_CFG = {
  not_started: { label: "Not started", color: "var(--warning-ink)", bg: "var(--warning-soft)" },
  in_progress: { label: "In progress", color: "var(--secondary)", bg: "var(--primary-soft)" },
  completed: { label: "Completed", color: "var(--success-ink)", bg: "var(--success-soft)" },
} as const;
/** The number of a paper id: "ISBM-12" → "12". */
const numberOf = (id: string) => /(\d+)\s*$/.exec(id)?.[1]?.replace(/^0+(?=\d)/, "") ?? id;
/** One overdue review a reminder can go to. */
interface RemindTarget { paperDbId: string; paperId: string; title: string; assignmentId: string; due: string }
const AREA = "w-full resize-none rounded-xl border-[1.5px] border-line bg-white px-3.5 py-2.5 text-sm outline-none focus:border-primary focus:ring-4 focus:ring-primary-soft placeholder:text-ink-faint";
/** The reviews of this reviewer that are overdue on a paper still open (a reminder makes sense for these only). */
const overdueOf = (papers: ReviewerRow["papers"]): RemindTarget[] => papers.filter((p) => p.state === "overdue" && !p.decided && !p.assignmentId.startsWith("pending-")).map((p) => ({ paperDbId: p.paperDbId, paperId: p.paperId, title: p.title, assignmentId: p.assignmentId, due: p.due }));
const initials = (n: string) => n.split(/\s+/).map((p) => p[0]).join("").slice(0, 2).toUpperCase();
const day = (iso: string) => (iso ? new Date(`${iso}T00:00:00`).toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" }) : "—");
const plusDays = (n: number) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);

/** A reviewer as the dialogs and forms take them (the server's row without its workload). */
const asPool = (r: ReviewerRow): PoolReviewer => ({ memberId: r.memberId, userId: r.userId, name: r.name, email: r.email, affiliation: r.affiliation, tracks: r.tracks, status: r.status, invitedAt: r.invitedAt ? new Date(r.invitedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "" });
const ONTIME_OPTS: Array<[string, string]> = [["all", "All"], ["high", "90% and above"], ["mid", "70–89%"], ["low", "Below 70%"], ["new", "New reviewer"], ["overdue", "Overdue now"]];

/** The Tracks picker (the prototype's Fourwaves-style multi-select): a trigger that shows the chosen tracks and a checkbox list to pick more than one. */
function TrackPicker({ tracks, picked, onChange }: { tracks: string[]; picked: string[]; onChange: (v: string[]) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button type="button" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="flex w-full cursor-pointer items-center gap-2 rounded-xl border-[1.5px] border-line bg-white px-3.5 py-2.5 text-left text-sm outline-none focus:border-primary">
        <span className={`min-w-0 flex-1 truncate ${picked.length ? "text-ink" : "text-slate-400"}`}>{picked.length ? picked.join(", ") : "Select one or more tracks"}</span>
        <ChevronDown size="1rem" aria-hidden="true" className="shrink-0 text-ink-faint" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} aria-hidden="true" />
          <div role="listbox" aria-multiselectable="true" style={{ border: "1px solid var(--border)", boxShadow: "0 12px 28px rgba(11,16,32,0.12)" }} className="absolute left-0 right-0 top-full z-20 mt-1 max-h-56 overflow-y-auto rounded-xl bg-white p-1.5">
            {tracks.map((t) => (
              <label key={t} className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-ink hover:bg-canvas">
                <input type="checkbox" className="cursor-pointer accent-primary" checked={picked.includes(t)} onChange={() => onChange(picked.includes(t) ? picked.filter((x) => x !== t) : [...picked, t])} /> {t}
              </label>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function ReviewerForm({ mode, initial, tracks, onClose, onSave, busy, error, canAssign }: { mode: "add" | "edit"; initial: { name: string; email: string; tracks: string[] }; tracks: string[]; onClose: () => void; onSave: (v: { name: string; email: string; tracks: string[] }, assign: boolean) => void; busy: boolean; error: string; /** A paper is ready to take a reviewer (else "Add & assign papers" would open an empty list). */ canAssign: boolean }) {
  const [name, setName] = useState(initial.name);
  const [email, setEmail] = useState(initial.email);
  const [picked, setPicked] = useState(initial.tracks);
  const ok = name.trim().length > 0 && isValidEmail(email.trim());
  const v = { name: name.trim(), email: email.trim(), tracks: picked };
  const changed = v.name !== initial.name.trim() || JSON.stringify([...picked].sort()) !== JSON.stringify([...initial.tracks].sort());
  return (
    <>
      <div className="space-y-4">
        <div><label htmlFor="rv-name" className="mb-1 block text-xs font-semibold text-ink-soft">Full name <span className="text-danger-ink">*</span></label><input id="rv-name" autoFocus value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-lg border-[1.5px] border-line px-3.5 py-2.5 text-sm outline-none focus:border-primary" /></div>
        <div><label htmlFor="rv-email" className="mb-1 block text-xs font-semibold text-ink-soft">Email address <span className="text-danger-ink">*</span></label><input id="rv-email" value={email} readOnly={mode === "edit"} onChange={(e) => setEmail(e.target.value)} className="w-full rounded-lg border-[1.5px] border-line px-3.5 py-2.5 text-sm outline-none focus:border-primary read-only:bg-canvas read-only:text-ink-muted" /></div>
        {(
          <div>
            <div className="mb-1 text-xs font-semibold text-ink-soft">Tracks</div>
            {tracks.length === 0 ? <p className="text-xs text-ink-faint">No tracks defined for this conference yet — add them under Settings to scope reviewers by track.</p> : (
              <TrackPicker tracks={tracks} picked={picked} onChange={setPicked} />
            )}
            <p className="mt-1 text-xs text-ink-faint">Optional — scopes this reviewer to submissions in the chosen track(s).{mode === "add" ? " They are emailed an invitation to join the committee." : ""}</p>
          </div>
        )}
      </div>
      {error && <p role="alert" className="mt-3 text-sm font-semibold text-danger-ink">{error}</p>}
      <div className="mt-5 flex flex-wrap items-center gap-2">
        <Button disabled={!ok || busy || (mode === "edit" && !changed)} title={mode === "edit" && !changed ? "No changes to save" : undefined} onClick={() => onSave(v, false)}>{busy ? "Saving…" : mode === "edit" ? "Save" : "Add reviewer"}</Button>
        {mode === "add" && <Button variant="outline" disabled={!ok || busy || !canAssign} title={canAssign ? "Adds the reviewer, then opens the list of papers so you can assign some to them right away" : "No paper is ready for a reviewer yet (papers need their file and, when it is on, the screening first)"} onClick={() => onSave(v, true)}>Add &amp; assign papers</Button>}
        <Button variant="ghost" onClick={onClose} disabled={busy}>Cancel</Button>
      </div>
    </>
  );
}

function AssignDialog({ slug, rev, screening, deadline, load, maxLoad, onClose, onAssign, busy, error }: { slug: string; rev: PoolReviewer; screening: Screening; deadline: string; load: number; maxLoad: number | null; onClose: () => void; onAssign: (ids: string[], due: string) => void; busy: boolean; error: string }) {
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const range = useRangeSelect();
  const [due, setDue] = useState(deadline || plusDays(28));
  // The papers that can take a reviewer are read from the server a page (50) at a time; the search waits a moment after typing.
  const dq = useDebounced<PaperQuery>({ stage: "all", sort: null, dir: "asc", filters: {}, from: "", to: "", list: "peer", peer: { filter: "assignable", track: "all", id: "", title: "", q, reviewers: "all", due: "all", score: "all", decision: "all", ic: "all", pl: "all", keep: [], sort: null } }, 300);
  const paged = usePagedPapers(slug, dq, { board: true });
  // Only papers that are through the initial and plagiarism checks reach this list (the server asks for them), in paper-number order, so "Jump to" can find a number.
  const items = useMemo(() => paged.papers.map((p) => prRowOf(p, { target: paged.peer?.target ?? 2, deadline: paged.peer?.deadline ?? "", papers: paged.board?.papers ?? {} }, screening))
    .filter((r) => !r.decided && !r.paper.withdrawn && r.stage !== "upload" && r.canAssign && r.reviewers.length < r.target).map((r) => {
      const mine = r.reviewers.some((x) => (x.r.awaitingInvite ? x.r.reviewerId === rev.memberId : rev.userId !== null && x.r.reviewerId === rev.userId));
      const conflict = reviewerConflict(rev, r.paper);
      const block = mine ? "Already assigned" : conflict ? `Conflict · ${conflict}` : null;
      return { r, block, mine, no: numberOf(r.paper.id), needs: r.reviewers.length < r.target };
    }).sort((a, b) => Number(a.no) - Number(b.no) || a.r.paper.id.localeCompare(b.r.paper.id, undefined, { numeric: true })),
  [paged.papers, paged.peer?.target, paged.peer?.deadline, paged.board, screening, rev]);
  // "Jump to": the number the chair typed; the list is read a page at a time until that paper is on screen (or the end is reached).
  const [jumpText, setJumpText] = useState("");
  const [seek, setSeek] = useState<string | null>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const { loading, loadingMore, hasMore, error: pagedError, more } = paged;
  const hit = seek ? items.find((x) => x.no === seek) : undefined;
  const flash = hit?.r.paper.dbId ?? null;
  const searching = Boolean(seek) && !hit && !pagedError && (loading || loadingMore || hasMore);
  const jumpNote = !seek || hit || searching ? "" : pagedError ? "Couldn't read the rest of the list. Try again." : `#${seek} is not in this list: only papers that passed the initial and plagiarism checks, are not decided yet and still need reviewers can be assigned.${q ? " Clear the search to look in every paper." : ""}`;
  useEffect(() => { if (searching && !loading && !loadingMore && hasMore) more(); }, [searching, loading, loadingMore, hasMore, more, items]);
  useEffect(() => {
    if (!hit) return;
    const no = hit.no;
    const raf = requestAnimationFrame(() => listRef.current?.querySelector(`[data-paper-no="${no}"]`)?.scrollIntoView({ block: "center" }));
    const t = setTimeout(() => setSeek(null), 2500);
    return () => { cancelAnimationFrame(raf); clearTimeout(t); };
  }, [hit?.no]); // eslint-disable-line react-hooks/exhaustive-deps
  const jump = () => { const n = jumpText.replace(/\D/g, "").replace(/^0+(?=\d)/, ""); if (n) setSeek(n); };
  const room = maxLoad === null ? Infinity : Math.max(0, maxLoad - load);
  const pick = range({ ids: items.filter((x) => !x.block).map((x) => x.r.paper.dbId), isSelected: (id) => picked.includes(id), setMany: (ids, on) => setPicked((l) => tickIds(l, ids, on, room)) });
  const atLimit = picked.length >= room;
  return (
    <>
      {rev.status === "invited" && <p className="mb-3 rounded-lg bg-warning-soft px-3 py-2 text-xs text-warning-ink">{rev.name} hasn&apos;t accepted the committee invitation yet. These papers reach them once they do, and they can still accept or decline each one.</p>}
      <p className="mb-3 text-xs font-semibold text-ink-soft">{load}{maxLoad ? ` of ${maxLoad}` : ""} paper{load === 1 ? "" : "s"} now · {picked.length} selected</p>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <label className="flex h-9 w-72 max-w-full items-center gap-2 rounded-lg border border-line bg-white px-3"><Search size="0.875rem" aria-hidden="true" className="text-ink-faint" /><input autoFocus value={q} onChange={(e) => { setQ(e.target.value); setSeek(null); }} placeholder="Search ID, title or track" aria-label="Search papers" className="min-w-0 flex-1 bg-transparent text-[0.8125rem] outline-none" /></label>
        <form onSubmit={(e) => { e.preventDefault(); jump(); }} className="flex h-9 items-center gap-1.5">
          <label className="flex h-9 w-36 items-center gap-1.5 rounded-lg border border-line bg-white px-3 focus-within:border-primary"><span className="text-[0.8125rem] font-semibold text-ink-faint" aria-hidden="true">#</span><input value={jumpText} onChange={(e) => { setJumpText(e.target.value.replace(/\D/g, "").slice(0, 8)); setSeek(null); }} inputMode="numeric" placeholder="Jump to paper" aria-label="Jump to paper number" style={{ outline: "none" }} className="min-w-0 flex-1 bg-transparent text-[0.8125rem]" /></label>
          <Button type="submit" variant="outline" size="sm" disabled={!jumpText || searching}>{searching ? "Finding…" : "Go"}</Button>
        </form>
      </div>
      {jumpNote && <p role="status" className="mb-2 text-xs font-semibold text-warning-ink">{jumpNote}</p>}
      {atLimit && maxLoad !== null && <p className="mb-2 text-xs font-semibold text-warning-ink">{rev.name} would reach the maximum of {maxLoad} papers — no more can be selected.</p>}
      <ul ref={listRef} className="max-h-[44vh] divide-y divide-muted overflow-y-auto rounded-xl border border-line">
        {items.length === 0 && <li className="px-4 py-8 text-center text-sm text-ink-faint">{paged.error ?? (paged.loading ? "Loading the papers…" : "No paper can take another reviewer right now: none has passed the plagiarism check yet, or each already has all the reviewers it needs.")}</li>}
        {items.map(({ r, block, mine, no, needs }) => {
          const on = picked.includes(r.paper.dbId);
          const off = Boolean(block) || (!on && atLimit);
          return (
            <li key={r.paper.dbId} data-paper-no={no} {...(block ? {} : pick.row(r.paper.dbId))} className={`${block && !mine ? "opacity-55" : ""} ${on ? "bg-primary-soft" : mine ? "bg-success-soft/60" : ""} ${flash === r.paper.dbId ? "outline outline-2 -outline-offset-2 outline-primary" : ""}`}>
              <label className={`flex items-start gap-3 px-4 py-2.5 ${off ? "cursor-not-allowed" : "cursor-pointer hover:bg-canvas"}`} title={block ?? (off ? "Reached the maximum papers per reviewer" : undefined)}>
                <input type="checkbox" checked={on} disabled={off} aria-label={`Select ${showPaperId(r.paper.id)}`} {...pick.box(r.paper.dbId)} className="mt-1" />
                <span className="w-[4.5rem] shrink-0 pt-0.5 text-xs font-semibold text-ink-muted">{paperNo(r.paper.id)}</span>
                <span className="min-w-0 flex-1"><span className="line-clamp-2 block text-[0.8125rem] font-semibold leading-snug text-navy">{r.paper.title}</span><span className="mt-1 flex flex-wrap items-center gap-2">{r.paper.track && <span className="rounded bg-muted px-1.5 py-0.5 text-[0.6563rem] font-bold text-ink-soft">{r.paper.track}</span>}{mine ? <span className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2 py-0.5 text-[0.6875rem] font-bold text-success-ink"><Check size="0.6875rem" strokeWidth={3} aria-hidden="true" /> Already assigned to {rev.name.split(" ")[0]}</span> : block && <span className={`text-[0.6875rem] font-semibold ${block.startsWith("Conflict") ? "text-danger-ink" : "text-ink-faint"}`}>{block}</span>}</span></span>
                <span className={`shrink-0 whitespace-nowrap pt-0.5 text-[0.6875rem] font-bold tabular-nums ${block ? "text-ink-faint" : needs ? "text-warning-ink" : "text-success-ink"}`}>{r.reviewers.length} of {r.target} reviewers</span>
              </label>
            </li>
          );
        })}
        <li className="list-none"><ListScrollEnd paging={{ shown: paged.papers.length, total: paged.total, hasMore: paged.hasMore, more: paged.more, busy: paged.loadingMore }} noun="papers" /></li>
      </ul>
      {error && <p role="alert" className="mt-3 text-sm font-semibold text-danger-ink">{error}</p>}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-xs font-semibold text-ink-soft">Review due <input type="date" value={due} onChange={(e) => setDue(e.target.value)} className="h-9 rounded-lg border-[1.5px] border-line px-2 text-[0.8125rem] outline-none focus:border-primary" /></label>
        <span className="ml-auto inline-flex gap-2"><Button variant="ghost" onClick={onClose} disabled={busy}>Cancel</Button><Button disabled={!picked.length || !due || busy} onClick={() => onAssign(picked, due)}><Check size="0.9375rem" aria-hidden="true" /> {busy ? "Assigning…" : `Assign ${picked.length || ""} paper${picked.length === 1 ? "" : "s"}`}</Button></span>
      </div>
    </>
  );
}

type Modal = null | { kind: "add" } | { kind: "edit"; rev: PoolReviewer } | { kind: "assign"; rev: PoolReviewer; fresh?: boolean } | { kind: "remove"; rev: PoolReviewer };

export function ReviewersPage({ slug }: { slug: string }) {
  const { state, retry, reload } = useChairConference(slug, { lite: true, settings: true, info: true });
  const [f, setF] = useState({ search: "", track: "all", load: "all", status: "all", ontime: "all" });
  const [sort, setSort] = useState<{ key: "name" | "assigned" | "ontime" | null; dir: "asc" | "desc" }>({ key: null, dir: "asc" });
  const [open, setOpen] = useState<string[]>([]);
  // Reminders to overdue reviewers: the assignments reminded from this page in this tab (the database keeps no "last reminded" yet), and the open confirm box.
  const [reminded, setReminded] = useState<string[]>([]);
  const [remindFor, setRemindFor] = useState<{ name: string; targets: RemindTarget[] } | null>(null);
  const [remindNote, setRemindNote] = useState("");
  const [remindBusy, setRemindBusy] = useState(false);
  const [remindError, setRemindError] = useState("");
  const [modal, setModal] = useState<Modal>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState<FlowToastData | null>(null);
  const closeToast = useCallback(() => setToast(null), []);
  // The reviewers are read from the server a page (50) at a time: the search, filters and sort are the query.
  const query = useDebounced<ReviewerRowsQuery>({ search: f.search, track: f.track, load: f.load, ontime: f.ontime, status: f.status, sort: sort.key, dir: sort.dir }, 300);
  const paged = useReviewerRows(slug, query, state.status === "ready");
  const refresh = () => { reload(); paged.reload(); };

  const gate = workspaceGate(state, retry, { title: "Peer Review / Reviewers", loadingLabel: "Loading the reviewers", missingTitle: "We couldn't find that conference.", missingText: "It doesn't exist, or you are not a chair of it. Pick one from My Conferences.", errorTitle: "Couldn't load the reviewers." });
  if (gate || state.status !== "ready") return gate;
  const { conference, roles, others, data, settings, info } = state;
  const trackNames = settings?.tracks.map((t) => t.name) ?? [];
  // The same papers the Assign dialog offers (a conflict depends on the reviewer, so it is not counted here).
  const canAssign = paged.canAssign;
  const q = f.search.trim().toLowerCase();
  const rows = paged.rows;
  const filtersOn = Boolean(q) || f.track !== "all" || f.load !== "all" || f.status !== "all" || f.ontime !== "all";
  const set = (k: keyof typeof f) => (v: string) => setF((s) => ({ ...s, [k]: v }));
  const toggleSort = (key: "name" | "assigned" | "ontime") => setSort((s) => (s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: key === "name" ? "asc" : "desc" }));
  const nameOf = (r: PoolReviewer) => r.name;

  const th = (label: string, o: { sortKey?: "name" | "assigned" | "ontime"; filter?: ReactNode; className?: string; title?: string } = {}) => {
    const on = o.sortKey && sort.key === o.sortKey;
    const Icon = on ? (sort.dir === "asc" ? ChevronUp : ChevronDown) : ChevronsUpDown;
    return (
      <th title={o.title} aria-sort={o.sortKey ? (on ? (sort.dir === "asc" ? "ascending" : "descending") : "none") : undefined} className={`sticky top-0 z-10 bg-[#F8FAFC] px-3 pb-2 pt-2.5 text-left align-top sm:pt-2 text-ink-muted shadow-[inset_0_-1px_0_var(--border)] ${o.className ?? ""}`}>
        <div className="mb-1.5 flex items-center gap-1 whitespace-nowrap text-[0.6563rem] sm:mb-1 font-bold uppercase tracking-wider">{o.sortKey ? <button type="button" onClick={() => toggleSort(o.sortKey!)} className={`inline-flex items-center gap-1 font-bold uppercase tracking-wider hover:text-navy ${on ? "text-navy" : ""}`}>{label} <Icon size="0.75rem" className={on ? "" : "opacity-40"} aria-hidden="true" /></button> : label}</div>
        {o.filter ?? <div className="h-7" />}
      </th>
    );
  };
  const sel = (label: string, value: string, onChange: (v: string) => void, options: Array<[string, string]>) => (
    <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} className={`${FCTL} cursor-pointer px-1.5 font-semibold ${value === "all" ? "text-ink-faint" : "text-primary"}`}>{options.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
  );

  const fail = (e: unknown) => setError(e instanceof Error ? e.message : "Something went wrong.");
  const mailNote = (m: string | null, ok: FlowToastData): FlowToastData => (m ? { title: ok.title, text: `${ok.text} ${m}` } : ok);
  const assign = async (rev: PoolReviewer, ids: string[], due: string) => {
    const svc = await getChairService();
    const given = await svc.assignPapers(rev, ids, due, { conference: slug });
    let mail: string | null = given.mailProblem ?? null;
    const refused = [...new Set((given.skipped ?? []).map((x) => x.reason))].slice(0, 2);
    if (refused.length) mail = [`${given.skipped!.length} paper${given.skipped!.length === 1 ? " was" : "s were"} not assigned: ${refused.join(" ")}`, mail].filter(Boolean).join(" ");
    if (!given.mailProblem && rev.userId) for (const id of given) { mail = (await sendActionEmails("reviews_assigned", { submissionId: id, reviewerIds: [rev.userId] })) ?? mail; }
    setToast(mailNote(mail, { title: `${given.length} paper${given.length === 1 ? "" : "s"} assigned to ${nameOf(rev)}`, text: `Review due ${day(due)}. ${nameOf(rev)} is emailed to accept ${given.length === 1 ? "it" : "them"}.` }));
  };
  const save = async (v: { name: string; email: string; tracks: string[] }, andAssign: boolean) => {
    setBusy(true); setError("");
    try {
      const svc = await getChairService();
      if (modal?.kind === "edit") {
        const was = modal.rev;
        if (v.name !== was.name) await svc.renameReviewer(slug, was.memberId, v.name);
        const tracksChanged = v.tracks.length !== was.tracks.length || v.tracks.some((t) => !was.tracks.includes(t));
        if (tracksChanged) await svc.setReviewerTracks(slug, was.memberId, v.tracks);
        setToast({ title: "Reviewer updated", text: `${v.name}${tracksChanged ? " — tracks saved." : " was saved."}` }); setModal(null); refresh(); return; }
      const res = await svc.inviteReviewer(slug, v);
      let mail: string | null = null;
      if (res.created) mail = await sendActionEmails("reviewer_invited", { memberId: res.memberId });
      const fresh: PoolReviewer = { memberId: res.memberId, userId: res.userId, name: v.name, email: v.email, tracks: v.tracks, status: "invited", invitedAt: "" };
      if (andAssign) { setModal({ kind: "assign", rev: fresh, fresh: true }); refresh(); return; }
      setToast(mailNote(mail, { title: res.created ? "Reviewer invited" : "Already on the committee", text: res.created ? `${v.name} was invited to the reviewer committee.` : `${v.email} is already on the committee.` }));
      setModal(null); refresh();
    } catch (e) { fail(e); } finally { setBusy(false); }
  };
  const askRemind = (name: string, targets: RemindTarget[]) => {
    const todo = targets.filter((t) => !reminded.includes(t.assignmentId));
    if (!todo.length) return;
    setRemindNote(""); setRemindError(""); setRemindFor({ name, targets: todo });
  };
  const sendRemind = async () => {
    if (!remindFor) return;
    setRemindBusy(true); setRemindError("");
    const ok: string[] = []; let notice: string | null = null;
    for (const t of remindFor.targets) {
      const problem = await sendActionEmails("reviewer_reminder", { submissionId: t.paperDbId, assignmentId: t.assignmentId, note: remindNote });
      if (problem) notice = problem; else ok.push(t.assignmentId);
    }
    setRemindBusy(false);
    if (ok.length) setReminded((l) => [...new Set([...l, ...ok])]);
    if (!ok.length) { setRemindError(notice ?? "The reminder couldn't be sent."); return; }
    const sent = remindFor.targets.filter((t) => ok.includes(t.assignmentId));
    setRemindFor(null);
    setToast({ title: `Reminder sent to ${remindFor.name}`, text: `${sent.length === 1 ? showPaperId(sent[0].paperId) : `${sent.length} papers`} · a bell notification and an email went out.${notice ? ` ${sent.length < remindFor.targets.length ? "Not sent for the others: " : ""}${notice}` : ""}` });
  };
  const doAssign = async (ids: string[], due: string) => {
    if (modal?.kind !== "assign") return;
    setBusy(true); setError("");
    try { await assign(modal.rev, ids, due); setModal(null); refresh(); } catch (e) { fail(e); } finally { setBusy(false); }
  };
  const doRemove = async () => {
    if (modal?.kind !== "remove") return;
    setBusy(true); setError("");
    try { await (await getChairService()).removeReviewer(slug, modal.rev, []); setToast({ title: "Reviewer removed", text: `${nameOf(modal.rev)} and their assignments were removed.` }); setModal(null); refresh(); } catch (e) { fail(e); } finally { setBusy(false); }
  };
  const close = () => { if (!busy) { setModal(null); setError(""); } };
  // A dialog closes only itself: when one closes because the next one opens (Add & assign papers: the form, then the papers), its close must not
  // take the new one away too.
  const closeOnly = (...kinds: Array<NonNullable<Modal>["kind"]>) => () => { if (!busy) { setModal((m) => (m && kinds.includes(m.kind) ? null : m)); setError(""); } };

  return (
    <ConferenceShell role="chair" conference={conference} roles={roles} others={others} active="peer-review/reviewers" screening={data.screening}>
      <PageHeader title="Peer Review / Reviewers" breadcrumbs={[{ label: "My Conferences", href: "/dashboard" }, { label: conference.acronym }]} />
      <div className="hd-page p-8">
        <div className="mb-4 flex flex-wrap items-center justify-end gap-3 sm:mb-3">
          {filtersOn && (<><span className="text-xs text-ink-muted"><b className="text-navy">{paged.total}</b> reviewer{paged.total === 1 ? "" : "s"} match</span><button type="button" onClick={() => setF({ search: "", track: "all", load: "all", status: "all", ontime: "all" })} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-xs font-semibold text-ink-soft hover:text-primary"><X size="0.8125rem" aria-hidden="true" /> Clear filters</button></>)}
          <Button size="sm" variant="outline" disabled={paged.loading} onClick={refresh} title="Read the reviewers again"><RefreshCw size="0.875rem" aria-hidden="true" className={paged.loading ? "animate-spin" : ""} /> {paged.loading ? "Refreshing…" : "Refresh"}</Button>
          <Button size="sm" onClick={() => { setError(""); setModal({ kind: "add" }); }}><Plus size="0.875rem" aria-hidden="true" /> Add reviewer</Button>
        </div>
        {/* From 640px the table ends with the window, so it scrolls and the page does not (below lg the conference bar takes 53px more). The
            minimum shrinks with the window, so a phone on its side still sees the table's head and rows together. */}
        <div style={CARD} className="isolate mb-6 max-h-[calc(100vh-14.375rem-var(--tour-bar-h,0px))] min-h-[20rem] overflow-auto rounded-2xl bg-white sm:mb-0 sm:max-h-[calc(100svh-17.0625rem-var(--tour-bar-h,0px))] sm:min-h-[min(320px,calc(100svh-8.375rem-var(--tour-bar-h,0px)))] lg:max-h-[calc(100svh-13.75rem-var(--tour-bar-h,0px))]">
          <table className="ui-table w-full border-separate border-spacing-0 text-sm [&_tbody_td]:border-b [&_tbody_td]:border-muted">
            <thead>
              <tr>
                {th("Name", { sortKey: "name", className: "min-w-[13.75rem]", filter: <input value={f.search} onChange={(e) => set("search")(e.target.value)} placeholder="Search name or email" aria-label="Search reviewers" className={`${FCTL} px-2 font-medium`} /> })}
                {th("Tracks", { className: "min-w-[8.125rem]", filter: sel("Track", f.track, set("track"), [["all", "All"], ...trackNames.map((t): [string, string] => [t, t])]) })}
                {th("Papers", { className: "min-w-[13.125rem]" })}
                {th("Assigned reviews", { sortKey: "assigned", className: "min-w-[9.375rem]", filter: sel("Assigned reviews", f.load, set("load"), [["all", "All"], ["none", "None"], ["some", "Has papers"], ["alldone", "All reviewed"]]) })}
                {th("On-time rate", { sortKey: "ontime", className: "min-w-[8.125rem]", title: "Reviews sent by their deadline (shown from 3 reviews). Counts this conference only for now.", filter: sel("On-time rate", f.ontime, set("ontime"), ONTIME_OPTS) })}
                {th("Review status", { className: "min-w-[9.375rem]", filter: sel("Review status", f.status, set("status"), [["all", "All"], ...Object.entries(STATUS_CFG).map(([k, c]): [string, string] => [k, c.label]), ["invited", "Invited · not accepted"], ["declined", "Declined invitation"]]) })}
                {th("Actions", { className: "min-w-[16.25rem] text-right" })}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const r = { ...row, rev: asPool(row) };
                const cfg = STATUS_CFG[row.reviewStatus];
                const isOpen = r.papers.length > 0 && open.includes(r.rev.memberId);
                const declined = r.rev.status === "declined";
                return (
                  <Fragment key={r.rev.memberId}>
                    <tr className={isOpen ? "bg-canvas" : ""}>
                      <td className="px-5 py-3 sm:py-2.5">
                        <div className="flex items-center gap-3">
                          <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-soft text-[0.6875rem] font-bold text-primary">{initials(r.rev.name)}</span>
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5 font-medium text-ink">{r.rev.name}
                              {r.rev.status === "invited" && <span title={`Invited ${r.rev.invitedAt} — hasn't accepted yet`} className="rounded-full bg-warning-soft px-1.5 py-0.5 text-[0.625rem] font-bold text-warning-ink">Invited · not accepted</span>}
                              {declined && <span className="rounded-full bg-danger-soft px-1.5 py-0.5 text-[0.625rem] font-bold text-danger-ink">Declined invitation</span>}
                            </div>
                            <div className="text-xs text-ink-faint">{r.rev.email}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3 sm:py-2.5">{r.rev.tracks.length ? <div className="flex flex-wrap gap-1">{r.rev.tracks.map((t) => <span key={t} className="rounded-md bg-canvas px-2 py-0.5 text-[0.6563rem] font-medium text-ink-soft">{t}</span>)}</div> : <span className="text-xs text-ink-faint">All tracks</span>}</td>
                      <td className="px-5 py-3 sm:py-2.5">
                        {r.papers.length === 0 ? <span className="text-xs text-ink-faint">No papers yet</span> : (
                          <button type="button" aria-expanded={isOpen} onClick={() => setOpen((l) => (l.includes(r.rev.memberId) ? l.filter((x) => x !== r.rev.memberId) : [...l, r.rev.memberId]))} title={isOpen ? "Hide their papers" : "Show their papers"} className={`-ml-1.5 flex items-center gap-1.5 rounded-xl border py-1 pl-1.5 pr-2 text-left transition-colors hover:border-primary hover:bg-primary-soft ${isOpen ? "border-primary bg-primary-soft" : "border-transparent"}`}>
                            <span className="flex max-w-[18.125rem] flex-wrap items-center gap-1">
                              {r.papers.slice(0, 3).map(({ paperDbId, paperId, title, state: st, decided }) => { const moot = decided && st !== "done"; return <span key={paperDbId} title={`${title} — ${moot ? "Paper decided" : REVIEWER_STATE[st].word}`} className={`inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-md border px-2 text-[0.6875rem] font-bold tabular-nums ${st === "overdue" && !moot ? "border-danger bg-danger-soft text-danger-ink" : "border-line bg-white text-ink"}`}><span aria-hidden="true" style={{ background: moot ? "var(--text-muted)" : REVIEWER_STATE[st].color }} className="h-1.5 w-1.5 shrink-0 rounded-full" />{showPaperId(paperId)}</span>; })}
                              {r.papers.length > 3 && <span className="text-[0.6875rem] font-bold text-ink-muted">+{r.papers.length - 3} more</span>}
                            </span>
                            <ChevronDown size="0.8125rem" aria-hidden="true" className={`shrink-0 text-primary transition-transform ${isOpen ? "rotate-180" : ""}`} />
                          </button>
                        )}
                      </td>
                      <td className="px-5 py-3 sm:py-2.5">
                        <div title={r.assigned ? `${r.done} of ${r.assigned} review${r.assigned === 1 ? "" : "s"} submitted` : "No papers assigned yet"} className="whitespace-nowrap text-[0.8125rem] tabular-nums">
                          <span className={`font-bold ${r.assigned > 0 && r.done >= r.assigned ? "text-success-ink" : r.done > 0 ? "text-primary" : "text-ink-muted"}`}>{r.done}</span><span className="text-ink-muted"> reviewed / </span><span className="font-semibold text-navy">{r.assigned}</span><span className="text-ink-muted"> paper{r.assigned === 1 ? "" : "s"}</span>
                        </div>
                        {r.assigned > 0 && <div role="progressbar" aria-label="Reviews submitted" aria-valuemin={0} aria-valuemax={r.assigned} aria-valuenow={r.done} className="mt-1.5 h-1.5 w-28 overflow-hidden rounded-full bg-muted"><div style={{ width: `${Math.min(100, Math.round((r.done / r.assigned) * 100))}%`, background: r.done >= r.assigned ? "var(--success-ink)" : "var(--primary)" }} className="h-full rounded-full" /></div>}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 sm:py-2.5">
                        {r.rate == null
                          ? <span title={`${r.sent} sent so far`} className="text-xs font-semibold text-ink-faint">New reviewer</span>
                          : <span title={`${r.onTime} of ${r.sent} on time`} style={{ color: r.rate >= 0.9 ? "var(--success-ink)" : r.rate >= 0.7 ? "#B45309" : "var(--danger-ink)" }} className="font-bold tabular-nums">{Math.round(r.rate * 100)}%</span>}
                        {r.overdueNow > 0 && <div className="text-[0.6875rem] font-semibold text-danger-ink">{r.overdueNow} overdue now</div>}
                        {(() => {
                          const all = overdueOf(r.papers); const todo = all.filter((t) => !reminded.includes(t.assignmentId));
                          if (!all.length) return null;
                          return todo.length
                            ? <button type="button" onClick={() => askRemind(r.rev.name, all)} title={`Remind ${r.rev.name} about the overdue review${todo.length === 1 ? "" : "s"}`} className="mt-1 inline-flex h-6 items-center gap-1 rounded-full border border-danger bg-danger-soft px-2 text-[0.6875rem] font-bold text-danger-ink hover:bg-white"><Bell size="0.6875rem" aria-hidden="true" /> Remind{todo.length > 1 ? ` (${todo.length})` : ""}</button>
                            : <span className="mt-1 inline-flex items-center gap-1 text-[0.6875rem] font-bold text-success-ink"><Check size="0.6875rem" strokeWidth={3} aria-hidden="true" /> Reminded</span>;
                        })()}
                      </td>
                      <td className="px-5 py-3 sm:py-2.5"><span style={{ color: cfg.color, background: cfg.bg }} className="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold">{cfg.label}</span></td>
                      <td className="px-5 py-3 sm:py-2.5">
                        <div className="flex items-center justify-end gap-3">
                          <button type="button" disabled={declined} onClick={() => { setError(""); setModal({ kind: "assign", rev: r.rev }); }} title={declined ? "Declined the committee invitation" : `Choose papers for ${r.rev.name}`} className="group inline-flex h-8 items-center gap-2 whitespace-nowrap rounded-full border border-line bg-white pl-1.5 pr-3 text-xs font-bold text-navy transition-all enabled:hover:border-primary enabled:hover:bg-primary-soft enabled:hover:text-primary disabled:cursor-not-allowed disabled:opacity-60"><span aria-hidden="true" className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-primary-soft text-primary"><Plus size="0.75rem" strokeWidth={2.5} /></span> Assign papers</button>
                          <button type="button" onClick={() => { setError(""); setModal({ kind: "edit", rev: r.rev }); }} aria-label={`Edit ${r.rev.name}`} className="text-ink-faint transition-colors hover:text-primary"><Pencil size="0.875rem" /></button>
                          <button type="button" onClick={() => { setError(""); setModal({ kind: "remove", rev: r.rev }); }} aria-label={`Remove ${r.rev.name}`} className="text-ink-faint transition-colors hover:text-danger-ink"><Trash2 size="0.875rem" /></button>
                        </div>
                      </td>
                    </tr>
                    {isOpen && (
                      <tr className="bg-canvas"><td colSpan={8} className="pb-4 pl-[4.25rem] pr-5">
                        <ul className="divide-y divide-muted rounded-xl border border-line bg-white">
                          {r.papers.map(({ paperDbId, paperId, assignmentId, title, state: st, due, decided }) => (
                            <li key={paperDbId} className="flex flex-wrap items-center gap-3 px-4 py-2 text-[0.8125rem]">
                              <span className="w-[4.5rem] shrink-0 text-xs font-semibold text-ink-muted">{paperNo(paperId)}</span>
                              <Link href={chairPaperHref(slug, paperId)} className="min-w-0 flex-1 truncate font-semibold text-navy hover:text-primary">{title}</Link>
                              {decided && st !== "done"
                                ? <>
                                  {st === "overdue" && <><span title="This review was past its due date when the paper was decided" style={{ color: REVIEWER_STATE.overdue.color }} className="text-[0.6875rem] font-bold">Overdue</span><span className="text-xs text-ink-muted">Due {day(due)}</span></>}
                                  <span title="A decision has been made on this paper, so its review is no longer needed and no reminder is sent." className="inline-flex items-center rounded-full bg-muted px-2.5 py-0.5 text-[0.6875rem] font-bold text-ink-soft">Paper decided</span>
                                </>
                                : <>
                                  <span style={{ color: REVIEWER_STATE[st].color }} className="text-[0.6875rem] font-bold">{REVIEWER_STATE[st].word}</span>
                                  <span className="text-xs text-ink-muted">{st === "done" ? "" : `Due ${day(due)}`}</span>
                                </>}
                              {st === "overdue" && !decided && !assignmentId.startsWith("pending-") && (reminded.includes(assignmentId)
                                ? <span className="inline-flex h-7 items-center gap-1 px-2 text-[0.6875rem] font-bold text-success-ink"><Check size="0.6875rem" strokeWidth={3} aria-hidden="true" /> Reminded</span>
                                : <button type="button" onClick={() => askRemind(r.rev.name, [{ paperDbId, paperId, title, assignmentId, due }])} title={`Remind ${r.rev.name} about ${showPaperId(paperId)}`} className="inline-flex h-7 items-center gap-1 rounded-full border border-line bg-white px-2.5 text-[0.6875rem] font-bold text-navy hover:border-primary hover:bg-primary-soft hover:text-primary"><Bell size="0.6875rem" aria-hidden="true" /> Remind</button>)}
                            </li>
                          ))}
                        </ul>
                      </td></tr>
                    )}
                  </Fragment>
                );
              })}
              <ListScrollEnd paging={{ shown: paged.rows.length, total: paged.total, hasMore: paged.hasMore, more: paged.more, busy: paged.loadingMore }} noun="reviewers" colSpan={8} />
              {rows.length === 0 && <tr><td colSpan={8} className="py-8 text-center text-ink-faint">{paged.error ?? (paged.loading ? "Loading the reviewers…" : filtersOn ? "No reviewers match these filters." : "No reviewers yet — add one to build the reviewer pool.")}</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      <Dialog open={modal?.kind === "add" || modal?.kind === "edit"} onClose={closeOnly("add", "edit")} title={modal?.kind === "edit" ? "Edit reviewer" : "Add reviewer"} size="md">
        {(modal?.kind === "add" || modal?.kind === "edit") && <ReviewerForm key={modal.kind === "edit" ? modal.rev.memberId : "new"} mode={modal.kind} initial={modal.kind === "edit" ? { name: modal.rev.name, email: modal.rev.email, tracks: modal.rev.tracks } : { name: "", email: "", tracks: [] }} tracks={trackNames} onClose={close} onSave={(v, a) => void save(v, a)} busy={busy} error={error} canAssign={canAssign} />}
      </Dialog>
      <Dialog open={modal?.kind === "assign"} onClose={closeOnly("assign")} title={modal?.kind === "assign" ? `Assign papers to ${modal.rev.name}` : "Assign papers"} size="xl">
        {modal?.kind === "assign" && <AssignDialog key={modal.rev.memberId} slug={slug} rev={modal.rev} screening={data.screening} deadline={newAssignmentDue(settings, info?.reviewDeadline?.slice(0, 10) ?? "")} load={rows.find((x) => x.memberId === modal.rev.memberId)?.assigned ?? 0} maxLoad={settings?.limits.maxPapersPerReviewer ?? null} onClose={close} onAssign={(ids, due) => void doAssign(ids, due)} busy={busy} error={error} />}
      </Dialog>
      <Dialog open={remindFor !== null} onClose={() => { if (!remindBusy) setRemindFor(null); }} title={remindFor ? `Remind ${remindFor.name}?` : "Remind"} size="md">
        {remindFor && (
          <>
            <p className="mb-3 text-sm text-ink-soft">{remindFor.name} gets a bell notification and an email that {remindFor.targets.length === 1 ? "this review is" : "these reviews are"} waiting.</p>
            <ul className="mb-3 max-h-48 divide-y divide-muted overflow-y-auto rounded-xl border border-line">
              {remindFor.targets.map((t) => (
                <li key={t.assignmentId} className="flex items-center gap-3 px-3.5 py-2 text-[0.8125rem]">
                  <span className="w-[3.5rem] shrink-0 text-xs font-semibold text-ink-muted">{paperNo(t.paperId)}</span>
                  <span className="min-w-0 flex-1 truncate font-semibold text-navy" title={t.title}>{t.title}</span>
                  <span className="shrink-0 whitespace-nowrap text-[0.6875rem] font-bold text-danger-ink">Due {day(t.due)}</span>
                </li>
              ))}
            </ul>
            <label htmlFor="remind-note" className="mb-1 block text-xs font-semibold text-ink-soft">Add a note <span className="font-normal text-ink-faint">(optional, added to the email)</span></label>
            <textarea id="remind-note" value={remindNote} onChange={(e) => setRemindNote(e.target.value)} rows={3} maxLength={2000} placeholder="e.g. Could you send it by Friday? Tell us if you need more time." className={AREA} />
            {remindError && <p role="alert" className="mt-3 text-sm font-semibold text-danger-ink">{remindError}</p>}
            <div className="mt-4 flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setRemindFor(null)} disabled={remindBusy}>Cancel</Button>
              <Button disabled={remindBusy} onClick={() => void sendRemind()}><Bell size="0.875rem" aria-hidden="true" /> {remindBusy ? "Sending…" : `Send reminder${remindFor.targets.length > 1 ? `s (${remindFor.targets.length})` : ""}`}</Button>
            </div>
          </>
        )}
      </Dialog>
      <Dialog open={modal?.kind === "remove"} onClose={closeOnly("remove")} title="Remove this reviewer?" size="md">
        {modal?.kind === "remove" && (
          <>
            <p className="text-sm text-ink-soft"><b className="text-navy">{modal.rev.name}</b> comes off the committee, and so do their assignments and reviews in this conference.</p>
            {error && <p role="alert" className="mt-3 text-sm font-semibold text-danger-ink">{error}</p>}
            <div className="mt-5 flex justify-end gap-2"><Button variant="outline" onClick={close} disabled={busy}>Cancel</Button><Button onClick={() => void doRemove()} disabled={busy} className="bg-danger hover:bg-danger"><Trash2 size="0.875rem" aria-hidden="true" /> {busy ? "Removing…" : "Remove reviewer"}</Button></div>
          </>
        )}
      </Dialog>
      <FlowToast toast={toast} onClose={closeToast} />
    </ConferenceShell>
  );
}
