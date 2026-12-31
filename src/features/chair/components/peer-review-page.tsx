"use client";

import { ListScrollEnd } from "@/components/ui/scroll-paging";
import { useDebounced } from "@/lib/use-debounced";
import { paperNo, showPaperId } from "@/lib/paper-id";
import { Bell, Check, ChevronDown, ChevronRight, Download, ChevronsUpDown, ChevronUp, Clock, FileCheck, FileText, Info, Mail, RefreshCw, Repeat, Send, Sparkles, UserMinus, UserPlus, X, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Fragment, useCallback, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { ReviewerHover, type ReviewerInfo } from "./reviewer-hover";
import { FlowToast, type FlowToastData } from "@/components/ui/flow-toast";
import { ConferenceShell } from "@/features/workspace/components/conference-shell";
import { workspaceGate } from "@/features/workspace/components/workspace-gate";
import { sendActionEmails } from "@/services/action-emails";
import { getChairService, type AssignResult } from "@/services/chair";
import type { ChairPaper, DecisionType, PaperQuery, PeerFacets, PoolReviewer, ReviewBoard } from "@/types/chair";
import { AssignReviewerPopover, type AssignCandidate } from "./assign-reviewer-popover";
import { AddReviewersModal } from "./add-reviewers-modal";
import { addReviewersToPaper, type AddPick } from "../add-reviewers";
import { ReviewTimelineStrip } from "./review-timeline-strip";
import { AssignSameModal } from "./assign-same-modal";
import { limitOf } from "./reviewer-pick-label";
import { ChangeReviewerModal, type ChangeReviewerPick } from "./change-reviewer-modal";
import { AutoAssignModal } from "./auto-assign-modal";
import { EditDecisionsModal } from "./edit-decisions-modal";
import { isOnPaper, loadOf, newAssignmentDue, rankReviewersFor, reviewerConflict, type LoadSource, type PlanItem } from "../assign-rules";
import { useRangeSelect } from "@/lib/use-range-select";
import { CHECK_DECISIONS, PLAG_DECISIONS, screeningMeta, screeningStatusOf } from "../screening";
import { PastRoundRows } from "./past-round-rows";
import { ScreeningReportModal } from "./screening-report-modal";
import { daysUntil, declinedShown, isShort, PR_FILTERS, PR_STAGES, prRowOf, REVIEWER_STATE, type PrRow } from "../peer-review";
import { useChairConference } from "../use-chair-conference";
import { useReviewerPool } from "../use-reviewer-pool";
import { usePagedPapers } from "../use-paged-papers";
import { downloadReviews, loadAllReviewRows } from "../review-download";
import { readPeerReviewView, savePeerReviewView } from "../peer-review-view";
import { chairPaperHref } from "@/lib/routes";

/* The chair's Peer Review list (the prototype's PeerReviewListPage): one bucket per job (needs reviewers, waiting on reviewers, needs my
   decision, reviewed) with the urgent parts as chips, and the table of papers with each reviewer's line, due date and score, and the
   decision as a dropdown that records it at once (the authors are told with "Notify authors"). Also here: assigning reviewers (one paper from the popover, the same reviewers
   to many, auto-assign), reminders (one reviewer, the selection, every overdue review), the review-window strip, the score cut-offs of "Needs my decision", row
   selection with the bulk bar (Edit decisions), the "Columns" menu, and "All reviews & export" (Peer Review › Manage › Reviews). The Initial check / Plagiarism columns
   (with their linked filters and the "View report" popup) are ported. */

const CARD = { border: "1px solid var(--border)", boxShadow: "var(--shadow-card)" } as const;
const TONES = {
  danger: { color: "var(--danger-ink)", bg: "var(--danger-soft)", border: "#FECACA" },
  warning: { color: "#B45309", bg: "var(--warning-soft)", border: "#FCD9A8" },
  info: { color: "#0369A1", bg: "#E0F2FE", border: "#BAE6FD" },
} as const;
const ICONS: Record<string, LucideIcon> = { all: FileText, needs: UserPlus, waiting: Clock, ready: FileCheck, decided: Check };
const FCTL = "h-7 w-full rounded-md border-[1.5px] border-line bg-white text-[0.6875rem] normal-case tracking-normal outline-none focus:border-primary";
const REVIEWER_OPTS: Array<[string, string]> = [["all", "All"], ["none", "Not assigned"], ["short", "Short of target"], ["overdue", "Has overdue"], ["allin", "All reviews in"]];
const DUE_OPTS: Array<[string, string]> = [["all", "All"], ["overdue", "Overdue"], ["week", "Next 7 days"], ["none", "Nothing due"]];
const SCORE_OPTS: Array<[string, string]> = [["all", "All"], ["scored", "Has scores"], ["none", "No scores yet"]];
const NOT_CHOICES = new Set(["upload_pending", "no_decision", "plagiarism_clear", "registered"]);
type SortKey = "id" | "avg" | "due";
const SORT_FIRST: Record<SortKey, "asc" | "desc"> = { id: "asc", avg: "desc", due: "asc" };
const EMPTY_PEER: PeerFacets = { target: 2, deadline: "", buckets: {}, tracks: [], icCounts: {}, icTotal: 0, plCounts: {}, plTotal: 0, ready: [], acceptedNow: 0, decidedNow: 0, unsent: [], overdueReviews: [], askingForTime: 0, loads: {} };
/** One reviewer to remind, by paper and assignment (the overdue ones come from the server's list, the rest from the rows). */
interface Remind { id: string; paperId: string; assignmentId: string; name: string }
const remindOf = (r: PrRow, x: PrRow["reviewers"][number]): Remind => ({ id: r.paper.dbId, paperId: r.paper.id, assignmentId: x.r.assignmentId, name: x.r.name });

const OPTIONAL_COLUMNS = [{ key: "plagiarism", label: "Plagiarism %" }, { key: "confidence", label: "Avg confidence" }] as const;
const CONFIDENCE: Record<string, number> = { high: 3, medium: 2, low: 1 };
const BAND_EDGE = { accept: "var(--success)", borderline: "#F59E0B", reject: "var(--danger)" } as const;
/** The Decision column stays at the table's right edge from 640px. On a phone it would cover the titles, so there it scrolls with the rest
 *  (`--decision-right` is set on the table's scroll box). */
const DECISION_RIGHT = "var(--decision-right)";
const STICKY_DECISION: CSSProperties = { position: "sticky", right: DECISION_RIGHT, zIndex: 2, background: "#FFFFFF", boxShadow: "-8px 0 12px -10px rgba(11,16,32,0.25)", borderLeft: "1px solid var(--border)" };
const OUTCOME_LABEL: Record<string, string> = { accept: "Accept", registered: "Registered", reject: "Reject", revise: "Revision", waitlist: "Waitlist" };
const initials = (n: string) => n.split(/\s+/).map((p) => p[0]).join("").slice(0, 2).toUpperCase();
const day = (iso: string) => (iso ? new Date(`${iso}T00:00:00`).toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" }) : "—");
/** Shorter names for the hidden filters in the Status dropdown, so it (and the column) stays narrow. The cards use the same short names from PR_FILTERS. */
const STATUS_SHORT: Record<string, string> = { declined: "Reviewer declined", overdue: "Overdue", extensions: "More time asked", unsent: "Not sent" };
const LINE = "flex h-[2.375rem] items-center gap-2 whitespace-nowrap";


/** Which column filters each Status bucket switches off, and which Reviewer / Due options (the bucket's papers can never match them). */
const SENT_BUCKETS = ["waiting", "ready", "decided"];
const LOCKS: Record<string, { reviewers?: boolean; due?: boolean; score?: boolean; decision?: boolean; reviewerOff?: string[]; dueOff?: string[] }> = {
  needs: { score: true, decision: true },
  waiting: { reviewerOff: ["none", "short", "allin"] },
  ready: { reviewers: true, dueOff: ["week", "none"] },
  decided: { reviewers: true, due: true, score: true },
};

function Select({ label, value, onChange, options, disabled = false }: { label: string; value: string; onChange: (v: string) => void; options: Array<[string, string] | [string, string, boolean]>; disabled?: boolean }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} disabled={disabled} title={disabled ? "Not available for this status" : undefined} className={`${FCTL} truncate pl-1.5 pr-6 font-semibold ${disabled ? "cursor-not-allowed bg-muted opacity-50" : "cursor-pointer"} ${value === "all" ? "text-ink-faint" : "text-primary"}`}>
      {options.map(([k, l, off]) => <option key={k} value={k} disabled={off}>{l}</option>)}
    </select>
  );
}

/** One reviewer line per column: the same lines, in the same order, in Reviewer / Review / Due / Score. */
/** `compact`: the columns right of Reviewer show a declined reviewer as just the badge (the name is already in the Reviewer column). */
function Lines({ r, cell, compact = false }: { r: PrRow; cell: (x: PrRow["reviewers"][number]) => ReactNode; compact?: boolean }) {
  const dec = declinedShown(r);
  if (r.reviewers.length === 0 && dec.length === 0) return <span className="text-ink-faint">—</span>;
  return (
    <>
      {r.reviewers.map((x, i) => <div key={x.r.assignmentId} className={`${LINE} ${i ? "border-t border-dashed border-line" : ""}`}>{cell(x)}</div>)}
      {dec.map((d, i) => <div key={`d-${d.name}-${i}`} className={`${LINE} ${r.reviewers.length || i ? "border-t border-dashed border-line" : ""}`}><span title={`${d.name} declined: ${d.reason || "No reason given."}`} className="inline-flex cursor-help items-center gap-1.5 text-[0.6875rem] text-ink-faint">{!compact && <span className="max-w-[7.5rem] truncate line-through">{d.name}</span>}<span className="rounded-full bg-danger-soft px-1.5 py-0.5 text-[0.5938rem] font-bold text-danger-ink no-underline">Declined</span></span></div>)}
    </>
  );
}

/** The most papers "Select all" takes in one go (a longer list: filter it first). */
const SELECT_ALL_MAX = 1000;

export function PeerReviewPage({ slug }: { slug: string }) {
  const { state, retry, reload } = useChairConference(slug, { lite: true, settings: true });
  const { pool, ensure: ensurePool } = useReviewerPool(slug, false);
  // The Overview links here with ?filter=<bucket> (needs, waiting, ready, decided, all).
  const asked = useSearchParams().get("filter");
  // The view is kept for this tab: coming back from a paper lands on the same filter, search and sort (the prototype's saved view).
  // A link from the Dashboard (?filter=) opens the bucket clean: a track / search / score filter left from an earlier visit would hide papers the Dashboard just counted.
  const [saved] = useState(() => (PR_FILTERS.some((x) => x.key === asked) ? null : readPeerReviewView(slug)));
  const [filter, setFilter] = useState(PR_FILTERS.some((x) => x.key === asked) ? (asked as string) : PR_FILTERS.some((x) => x.key === saved?.filter) ? (saved?.filter as string) : "all");
  const [track, setTrack] = useState(saved?.track || "all");
  const [f, setF] = useState({ id: saved?.idq || "", title: saved?.query || "", reviewers: saved?.rv || "all", due: saved?.du || "all", score: saved?.sc || "all", decision: saved?.dc || "all" });
  const [sort, setSort] = useState<{ key: SortKey | null; dir: "asc" | "desc" }>(saved?.sort && (saved.sort.key === null || saved.sort.key in SORT_FIRST) ? { key: saved.sort.key as SortKey | null, dir: saved.sort.dir } : { key: null, dir: "asc" });
  // More columns (Columns menu) and the score cut-offs of "Needs my decision".
  const [extraCols, setExtraCols] = useState<string[]>([]);
  const [colsOpen, setColsOpen] = useState(false);
  const [cut, setCut] = useState({ accept: 4, reject: 2.5 });
  const [busy, setBusy] = useState(false);
  // Papers whose earlier review rounds are open under them (the version history).
  const [openRounds, setOpenRounds] = useState<Set<string>>(new Set());
  const toggleRounds = (id: string) => setOpenRounds((s) => { const next = new Set(s); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  const [notifyOpen, setNotifyOpen] = useState(false);
  /** The chair's note to the authors of each paper in the Notify dialog (by the paper's database id); empty = the note saved with the decision, if any. */
  const [notes, setNotes] = useState<Record<string, string>>({});
  // Linked Initial check / Plagiarism filters, and the paper whose screening report is open.
  // "Review sent": only papers with a review sent between these days.
  const [sentFrom, setSentFrom] = useState(saved?.sf || "");
  const [sentTo, setSentTo] = useState(saved?.st || "");
  const [icF, setIcF] = useState(saved?.ic || "all");
  const [plF, setPlF] = useState(saved?.pl || "all");
  const [reportFor, setReportFor] = useState<ChairPaper | null>(null);
  // The paper whose "Assign" popover is open (with the button it hangs from).
  const [assignFor, setAssignFor] = useState<{ id: string; rect: DOMRect } | null>(null);
  // The paper whose "Add reviewers" dialog is open (opened from the popover's "Invite someone new").
  const [addFor, setAddFor] = useState<string | null>(null);
  // Take a reviewer off a paper (one who has not accepted the committee invitation, has not accepted the paper, or has not sent the review yet).
  const [removeFor, setRemoveFor] = useState<{ row: PrRow; x: PrRow["reviewers"][number] } | null>(null);
  const [removeError, setRemoveError] = useState("");
  const [addError, setAddError] = useState("");
  // Reviewer reminders sent from this page in this tab (assignment ids) — shown as "Reminded"; the database keeps no "last reminded" yet.
  const [reminded, setReminded] = useState<string[]>([]);
  // Row selection (kept while filters change, as in the prototype), the bulk dialog that is open, and the papers worked on in this view (marked "Done").
  const [selected, setSelected] = useState<string[]>([]);
  const [bulk, setBulk] = useState<null | "auto" | "same" | "decide" | "replace" | "remove">(null);
  // The committee is read when a dialog that picks reviewers opens, or when the list is first pointed at (the reviewers' hover cards).
  useEffect(() => { if (addFor !== null || assignFor !== null || bulk === "auto" || bulk === "same" || bulk === "replace") ensurePool(); }, [addFor, assignFor, bulk, ensurePool]);
  const [bulkError, setBulkError] = useState("");
  const [kept, setKept] = useState<{ view: string; ids: string[] }>({ view: "", ids: [] });
  const range = useRangeSelect();
  const router = useRouter();
  const [toast, setToast] = useState<FlowToastData | null>(null);
  const closeToast = useCallback(() => setToast(null), []);
  const [exporting, setExporting] = useState(false);
  /** "All reviews & export": the Excel file of the reviews of the papers the list shows now (its bucket and filters), or of the ticked papers when some are ticked. */
  const exportReviews = async () => {
    setExporting(true);
    try {
      const svc = await getChairService();
      // Which papers: the ticked ones, else every paper the list matches (all pages, not only the ones scrolled in).
      const want = new Set(selected.length ? selected : await readMatchingIds(Infinity));
      const [all, setup] = await Promise.all([loadAllReviewRows(slug, { search: "", status: "all", reviewer: "all", dir: null, from: "", to: "" }), svc.loadReviewSetup(slug)]);
      const rows = all.filter((r) => want.has(r.paperDbId));
      const done = await downloadReviews(rows, setup.form, state.status === "ready" ? state.conference.acronym : "");
      setToast({ title: done.saved ? "Reviews exported" : "Nothing exported", text: done.message, tone: done.saved ? "success" : "warning" });
    } catch { setToast({ title: "Couldn't export the reviews", text: "Please try again.", tone: "warning" }); } finally { setExporting(false); }
  };

  useEffect(() => {
    savePeerReviewView({ ...readPeerReviewView(slug), conferenceId: slug, filter, query: f.title, track, sort, ic: icF, pl: plF, idq: f.id, rv: f.reviewers, du: f.due, sc: f.score, dc: f.decision, sf: sentFrom, st: sentTo });
  }, [slug, filter, track, sort, icF, plF, f, sentFrom, sentTo]);

  // The list is read from the server one page (50 papers) at a time: the bucket, filters and sort are the query; the counts, the papers that
  // need a decision, the decisions not sent, the overdue reviews and every reviewer's load come with the first page (`fac`).
  const tq = f.title.trim().toLowerCase();
  const idq = f.id.trim().toLowerCase();
  const ready0 = state.status === "ready";
  const icOn = ready0 ? state.data.screening.initialCheck : true, plOn = ready0 ? state.data.screening.plagiarism : true;
  // The Status bucket decides which column filters are switched off; a switched-off filter counts as "All" (its earlier choice returns when the bucket changes).
  const bucket = PR_FILTERS.find((x) => x.key === filter)?.parent ?? filter;
  const lock = LOCKS[bucket] ?? {};
  // "Review sent" only makes sense where reviews are coming in or are in: In progress, Needs decision and Decided (not All papers / Needs reviewers).
  const sentOn = SENT_BUCKETS.includes(bucket);
  const sentFromNow = sentOn ? sentFrom : "", sentToNow = sentOn ? sentTo : "";
  // The Initial check and Plagiarism filters exist only on "All papers": in a bucket they are hidden and what was picked there does not apply.
  const screenOn = bucket === "all";
  const icNow = icOn && screenOn ? icF : "all", plNow = plOn && screenOn ? plF : "all";
  const rvNow = lock.reviewers || lock.reviewerOff?.includes(f.reviewers) ? "all" : f.reviewers;
  const duNow = lock.due || lock.dueOff?.includes(f.due) ? "all" : f.due;
  const scNow = lock.score || f.score === "split" ? "all" : f.score;
  const dcNow = lock.decision ? "all" : f.decision;
  const viewKey = `${filter}|${track}|${tq}|${icNow}|${plNow}|${idq}|${rvNow}|${duNow}|${scNow}|${dcNow}|${sentFromNow}|${sentToNow}`;
  const keptIds = kept.view === viewKey ? kept.ids : [];
  const baseQuery = useDebounced<PaperQuery>({ stage: "all", sort: null, dir: sort.dir, filters: {}, from: "", to: "", list: "peer", peer: { filter, track, id: f.id, title: f.title, reviewers: rvNow, due: duNow, score: scNow, sentFrom: sentFromNow, sentTo: sentToNow, decision: dcNow, ic: icNow, pl: plNow, keep: [], sort: sort.key } }, 300);
  // The list is not re-asked when a paper is worked on: `touch` swaps just that row (see use-paged-papers `patch`).
  const query = useMemo<PaperQuery>(() => ({ ...baseQuery, peer: { ...baseQuery.peer!, keep: [] } }), [baseQuery]);
  const paged = usePagedPapers(slug, query, { board: true, enabled: ready0 });
  const [version, setVersion] = useState(0);
  // "Select all N" in the bulk bar: every paper the list matches (not only the pages scrolled in), read 100 at a time, up to SELECT_ALL_MAX.
  const [selectingAll, setSelectingAll] = useState(false);
  /** The database ids of the papers the list matches now (its bucket and every filter), read 100 at a time, at most `max`. */
  const readMatchingIds = async (max: number) => {
    const svc = await getChairService();
    const ids: string[] = [];
    for (let offset = 0; ids.length < max; offset += 100) {
      const r = await svc.loadPaperPage!(slug, query, { offset, limit: Math.min(100, max - ids.length) });
      r.papers.forEach((p) => ids.push(p.dbId));
      if (r.papers.length === 0 || offset + 100 >= r.total) break;
    }
    return ids;
  };
  const selectAllMatching = async () => {
    setSelectingAll(true); setBulkError("");
    try {
      const ids = await readMatchingIds(SELECT_ALL_MAX);
      setSelected((cur) => [...new Set([...cur, ...ids])]);
    } catch (e) { setBulkError(e instanceof Error ? e.message : "Couldn’t select the papers."); }
    setSelectingAll(false);
  };
  const refresh = () => { reload(); paged.reload(); setVersion((v) => v + 1); };
  // After a change to some papers: only those rows and the counts are read again, so the list, the pages scrolled in and the scroll position stay.
  const touch = (ids: string[]) => { keep(ids); void paged.patch(ids); reload(); setVersion((v) => v + 1); };
  const fac: PeerFacets = paged.peer ?? EMPTY_PEER;
  const screening = ready0 ? state.data.screening : null;
  const rowsBoard: ReviewBoard = { target: fac.target, deadline: fac.deadline, papers: paged.board?.papers ?? {} };

  // The selected papers, read from the server (they may be on pages not scrolled to yet): the bulk actions need their reviewers.
  const selKey = `${selected.join(",")}|${version}`;
  const [picked, setPicked] = useState<{ key: string; rows: PrRow[] }>({ key: "", rows: [] });
  useEffect(() => {
    if (!selected.length || !screening) return;
    let current = true;
    const blank = { filter: "all", track: "all", id: "", title: "", reviewers: "all", due: "all", score: "all", decision: "all", ic: "all", pl: "all", keep: [], sort: null };
    (async () => {
      const svc = await getChairService();
      const out: PrRow[] = [];
      for (let i = 0; i < selected.length; i += 100) {
        const chunk = selected.slice(i, i + 100);
        const res = await svc.loadPaperPage!(slug, { stage: "all", sort: null, dir: "asc", filters: {}, from: "", to: "", list: "peer", peer: { ...blank, only: chunk } }, { offset: 0, limit: 100, board: true });
        const b: ReviewBoard = { target: fac.target, deadline: fac.deadline, papers: res.board?.papers ?? {} };
        res.papers.forEach((p) => out.push(prRowOf(p, b, screening)));
      }
      if (current) setPicked({ key: selKey, rows: out });
    })().catch(() => undefined);
    return () => { current = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selKey, slug, screening, fac.target, fac.deadline]);

  const gate = workspaceGate(state, retry, { title: "Peer Review", loadingLabel: "Loading peer review", missingTitle: "We couldn't find that conference.", missingText: "It doesn't exist, or you are not a chair of it. Pick one from My Conferences.", errorTitle: "Couldn't load peer review." });
  if (gate || state.status !== "ready") return gate;
  const { conference, roles, others, data, settings } = state;
  const rows = paged.papers.filter((p) => !p.withdrawn).map((p) => prRowOf(p, rowsBoard, data.screening));
  const loadSrc: LoadSource = { loads: fac.loads };
  const tracks = fac.tracks;
  const active = PR_FILTERS.find((x) => x.key === filter) ?? PR_FILTERS[0];
  const decTypes = data.decisionTypes.filter((t) => !NOT_CHOICES.has(t.outcome));
  const typeOf = (r: PrRow) => (r.decided ? (data.decisionTypes.find((t) => t.id === r.paper.decisionTypeId) ?? data.decisionTypes.find((t) => t.outcome === r.paper.outcome) ?? null) : null);
  const scOf = (r: PrRow) => screeningStatusOf(r.paper, data.screening);
  const keep = (ids: string[]) => setKept((k) => ({ view: viewKey, ids: [...new Set([...(k.view === viewKey ? k.ids : []), ...ids])] }));
  const filtersOn = Boolean(icNow !== "all" || plNow !== "all" || tq || idq || rvNow !== "all" || duNow !== "all" || scNow !== "all" || dcNow !== "all" || sentFromNow || sentToNow);
  const anyFilter = filter !== "all" || track !== "all" || filtersOn;
  const resetAll = () => { setFilter("all"); setTrack("all"); clear(); };
  const pickedReady = !selected.length || picked.key === selKey;
  const selectedRows = picked.key === selKey ? picked.rows : rows.filter((r) => selected.includes(r.paper.dbId));
  // What each bulk action may do with the selection: a paper still in screening cannot get reviewers or a decision yet, and a decision needs at least one reviewer
  // (the same rules as the row's own Reviewer and Decision cells).
  const assignRows = selectedRows.filter((r) => r.canAssign);
  const autoRows = assignRows.filter((r) => r.reviewers.length < r.target);
  // Replace / Remove reviewer: only papers that can still change and have a reviewer whose review is not sent.
  const changeRows = selectedRows.filter((r) => r.canAssign && r.reviewers.some((x) => x.state !== "done"));
  const decideRows = selectedRows.filter((r) => r.decided || (r.canAssign && r.reviewers.length > 0));
  const whyNot = (r: PrRow, what: "assign" | "auto" | "decide") =>
    r.stage === "plagiarism" ? "still in the plagiarism check" : r.stage === "upload" ? "waiting for the paper upload"
      : what !== "decide" && r.decided ? "already decided"
        : what === "auto" && r.canAssign ? "already has all its reviewers"
          : what === "decide" && !r.decided ? "no reviewers assigned yet" : "not available";
  /** Why a bulk button is off (null = it works): the reason shared by the selected papers, or the most common one. */
  const bulkBlock = (rows: PrRow[], ok: PrRow[], what: "assign" | "auto" | "decide"): { title: string; why: string } | null => {
    if (!selected.length || !pickedReady || ok.length > 0) return null;
    const why = [...new Set(rows.map((r) => whyNot(r, what)))];
    const reason = why.length === 1 ? why[0] : why.slice(0, 2).join(" / ");
    return { title: `None of the selected papers can ${what === "decide" ? "get a decision" : what === "auto" ? "be auto-assigned" : "get reviewers"}: ${reason}.`, why: reason };
  };
  const blockAuto = bulkBlock(selectedRows, autoRows, "auto");
  const blockSame = bulkBlock(selectedRows, assignRows, "assign");
  const blockDecide = bulkBlock(selectedRows, decideRows, "decide");
  // The buttons that are off, grouped by reason, for the line in the bar ("Auto-assign, Edit decisions: still in the plagiarism check").
  const offNotes = [["Auto-assign", blockAuto], ["Assign same reviewers", blockSame], ["Edit decisions", blockDecide]].reduce<Array<{ labels: string[]; why: string }>>((acc, [label, b]) => {
    if (!b || typeof b === "string") return acc;
    const g = acc.find((x) => x.why === b.why);
    if (g) g.labels.push(label as string); else acc.push({ labels: [label as string], why: b.why });
    return acc;
  }, []);
  const allShownSelected = rows.length > 0 && rows.every((r) => selected.includes(r.paper.dbId));
  const pick = range({ ids: rows.map((r) => r.paper.dbId), isSelected: (id) => selected.includes(id), setMany: (ids, on) => setSelected((l) => (on ? [...new Set([...l, ...ids])] : l.filter((x) => !ids.includes(x)))) });
  const clear = () => { setF({ id: "", title: "", reviewers: "all", due: "all", score: "all", decision: "all" }); setIcF("all"); setPlF("all"); setSentFrom(""); setSentTo(""); };
  // The Initial check and Plagiarism filters are linked: each one counts the papers left by the other, and an option with none is greyed out.
  const screenFilter = (isInitial: boolean) => {
    const x = isInitial
      ? { value: icNow, set: setIcF, options: CHECK_DECISIONS, counts: fac.icCounts, total: fac.icTotal }
      : { value: plNow, set: setPlF, options: PLAG_DECISIONS, counts: fac.plCounts, total: fac.plTotal };
    const count = (key: string) => x.counts[key] ?? 0;
    const opts = [...x.options.map((d) => ({ key: d.key, label: d.key === "pending" ? "Not decided" : d.label })), { key: "waiting", label: "Not started" }].filter((o) => o.key !== "waiting" || count("waiting") > 0 || x.value === "waiting");
    const options: Array<[string, string] | [string, string, boolean]> = [["all", `All (${x.total})`], ...opts.map((o): [string, string, boolean] => [o.key, `${o.label} (${count(o.key)})`, count(o.key) === 0 && x.value !== o.key])];
    return { value: x.value, onChange: x.set, options };
  };
  const set = (k: keyof typeof f) => (v: string) => setF((s) => ({ ...s, [k]: v }));
  const toggleSort = (key: SortKey) => setSort((s) => (s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: SORT_FIRST[key] }));
  const unsent = fac.unsent;
  // Needs my decision: what the two cut-offs would mean, by the average score.
  const readyRows = fac.ready;
  const bandOf = (avg: number | null): "accept" | "borderline" | "reject" => (avg == null ? "borderline" : avg >= cut.accept ? "accept" : avg < cut.reject ? "reject" : "borderline");
  const bands: Record<"accept" | "borderline" | "reject", PeerFacets["ready"]> = { accept: [], borderline: [], reject: [] };
  readyRows.forEach((r) => bands[bandOf(r.avg)].push(r));
  const acceptedNow = fac.acceptedNow;
  const decidedNow = fac.decidedNow;
  // A range while borderline papers are open: all of them rejected … all of them accepted.
  const rateOf = (k: number) => (decidedNow + readyRows.length ? Math.round((k / (decidedNow + readyRows.length)) * 100) : null);
  const rateLow = rateOf(acceptedNow + bands.accept.length);
  const rateHigh = rateOf(acceptedNow + bands.accept.length + bands.borderline.length);
  const setCutAt = (key: "accept" | "reject", v: string) => setCut((c) => {
    const x = Math.round(Math.min(5, Math.max(1, Number(v) || 1)) * 10) / 10;
    // Keep reject ≤ accept: moving one past the other drags it along.
    return key === "accept" ? { accept: x, reject: Math.min(c.reject, x) } : { reject: x, accept: Math.max(c.accept, x) };
  });
  const show = (k: string) => extraCols.includes(k);
  // Cleared = past the plagiarism step (in peer review, or marked clear) — the prototype's `cleared`.
  const plCleared = (r: PrRow) => r.stage !== "plagiarism" && r.stage !== "upload";
  const similarityLimit = data.criteria.similarityLimit;
  // The newest version that has a report (the prototype's latestReport).
  const similarityOf = (r: PrRow): number | null => { for (let v = r.paper.versions; v >= 1; v -= 1) { const rep = r.paper.screening[String(v)]?.report; if (rep) return rep.similarity ?? null; } return null; };
  const confidenceOf = (r: PrRow): number | null => { const v = r.reviewers.flatMap((x) => (x.r.review ? [CONFIDENCE[x.r.review.confidence.toLowerCase()]] : [])).filter(Boolean); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  // The papers shown, in order, kept so the paper page can step through them (Prev / Next).
  const rememberQueue = () => savePeerReviewView({
    ...readPeerReviewView(slug), conferenceId: slug, filter, query: f.title, track, sort, ic: icF, pl: plF, idq: f.id, rv: f.reviewers, du: f.due, sc: f.score, dc: f.decision, sf: sentFrom, st: sentTo,
    queue: rows.map((r) => r.paper.id),
    queueLabel: [active.key === "all" ? "All papers" : active.label, icNow !== "all" ? `Initial check: ${screeningMeta(CHECK_DECISIONS, icNow).label}` : null, plNow !== "all" ? `Plagiarism: ${screeningMeta(PLAG_DECISIONS, plNow).label}` : null, track !== "all" ? track : null, tq ? `“${f.title.trim()}”` : null].filter(Boolean).join(" · "),
  });
  const statusOpts: Array<[string, string]> = PR_FILTERS.filter((x) => !x.hidden || x.key === filter).map((x) => [x.key, `${STATUS_SHORT[x.key] ?? x.label} (${fac.buckets[x.key] ?? 0})`]);

  const decide = async (r: PrRow, typeId: string) => {
    const none = data.decisionTypes.find((t) => t.outcome === "no_decision");
    const type: DecisionType | undefined = typeId === "pending" ? none : decTypes.find((t) => t.id === typeId);
    if (!type) return;
    setBusy(true);
    try {
      await (await getChairService()).recordDecision(r.paper.dbId, type.id, "");
      const touched = [r.paper.dbId];
      setToast({ title: `${showPaperId(r.paper.id)} · ${type.label}`, text: type.outcome === "no_decision" ? "The decision was taken back." : "Decision recorded. The authors aren't emailed yet — use Notify authors." });
      touch(touched);
    } catch (e) { setToast({ title: "Couldn't record the decision", text: e instanceof Error ? e.message : "Something went wrong." }); } finally { setBusy(false); }
  };
  const notifyAll = async () => {
    setBusy(true);
    const svc = await getChairService();
    let sent = 0; let problem = "";
    for (const r of unsent) {
      try { await svc.notifyDecision(r.id, (notes[r.id] ?? "").trim()); sent += 1; const mail = await sendActionEmails("decision_notified", { submissionId: r.id }); if (mail) problem = mail; } catch (e) { problem = `${showPaperId(r.paperId)}: ${e instanceof Error ? e.message : "failed"}`; }
    }
    setBusy(false); setNotifyOpen(false); setNotes({});
    setToast({ title: `${sent} author group${sent === 1 ? "" : "s"} notified`, text: problem || "Decisions and shared reviewer comments sent." });
    if (filter === "unsent") setFilter("decided");
    refresh();
  };

  // Who can take a paper: the committee (not those who declined), minus the reviewers it already has; an author of the paper or someone at the
  // per-reviewer limit is shown but cannot be picked.
  const maxLoad = settings?.limits.maxPapersPerReviewer ?? null;
  const poolList = (pool?.reviewers ?? []).filter((rev) => rev.status !== "declined");
  const candidatesFor = (r: PrRow): AssignCandidate[] => rankReviewersFor(r, poolList, loadSrc, maxLoad).map((c) => ({ rev: c.rev, load: c.load, conflict: c.conflict || null, full: c.full }));
  const dueDefault = newAssignmentDue(settings, fac.deadline);
  const assignOne = async (r: PrRow, rev: PoolReviewer, due: string) => {
    setBusy(true);
    try {
      const svc = await getChairService();
      const given = await svc.assignPapers(rev, [r.paper.dbId], due);
      let mail: string | null = null;
      if (rev.userId) for (const id of given) { mail = (await sendActionEmails("reviews_assigned", { submissionId: id, reviewerIds: [rev.userId] })) ?? mail; }
      // The popover stays open so the chair can add the next reviewer; it closes by itself once the paper has all the reviewers the conference wants.
      if (r.reviewers.length + 1 >= r.target) setAssignFor(null);
      const touched = [r.paper.dbId];
      setToast({ title: "Reviewer assigned", text: `${rev.name} · ${showPaperId(r.paper.id)} · review due ${day(due)}. They're emailed to accept the paper.${mail ? ` ${mail}` : ""}` });
      touch(touched);
    } catch (e) { setToast({ title: "Couldn't assign the reviewer", text: e instanceof Error ? e.message : "Something went wrong." }); } finally { setBusy(false); }
  };
  const addReviewers = async (r: PrRow, picks: AddPick[], due: string) => {
    setBusy(true); setAddError("");
    try {
      const { names, count, mail } = await addReviewersToPaper(slug, r.paper.dbId, picks, due);
      setAddFor(null);
      const touched = [r.paper.dbId];
      setToast({ title: names.length > 1 ? `${names.length} reviewers assigned` : "Reviewer assigned", text: `${names.join(", ")} · ${showPaperId(r.paper.id)} · review due ${day(due)}.${count === 0 ? " Already on the paper." : ""}${mail ? ` ${mail}` : ""}` });
      touch(touched);
    } catch (e) { setAddError(e instanceof Error ? e.message : "Something went wrong."); } finally { setBusy(false); }
  };
  const mailAssigned = async (rev: PoolReviewer, given: AssignResult) => { if (given.mailProblem) return given.mailProblem; let mail: string | null = null; if (rev.userId) for (const id of given) { mail = (await sendActionEmails("reviews_assigned", { submissionId: id, reviewerIds: [rev.userId] })) ?? mail; } return mail; };
  /** The papers the server refused in a bulk assignment (e.g. a reviewer at the paper limit), as a sentence for the toast. */
  const refusedNote = (reasons: string[]) => { if (!reasons.length) return ""; const uniq = [...new Set(reasons)].slice(0, 2); return ` ${reasons.length} paper${reasons.length === 1 ? " was" : "s were"} not assigned: ${uniq.join(" ")}`; };
  const bulkSame = async (ids: string[], due: string) => {
    setBusy(true); setBulkError("");
    try {
      const svc = await getChairService();
      let made = 0; let skipped = 0; let problem: string | null = null; const refused: string[] = [];
      for (const rev of poolList.filter((x) => ids.includes(x.memberId))) {
        // As in the prototype, every selected paper gets the reviewers; one is skipped only where the reviewer is in conflict or is already on the paper.
        const eligible = assignRows.filter((r) => !isOnPaper(rev, r) && !reviewerConflict(rev, r.paper));
        skipped += assignRows.length - eligible.length;
        if (!eligible.length) continue;
        const given = await svc.assignPapers(rev, eligible.map((r) => r.paper.dbId), due, { conference: slug });
        made += given.length;
        refused.push(...(given.skipped ?? []).map((x) => x.reason));
        problem = (await mailAssigned(rev, given)) ?? problem;
      }
      const touched = assignRows.map((r) => r.paper.dbId);
      setBulk(null); setSelected([]);
      setToast({ title: `${made} assignment${made === 1 ? "" : "s"} made`, text: `${selectedRows.length > assignRows.length ? `${selectedRows.length - assignRows.length} selected paper${selectedRows.length - assignRows.length === 1 ? " was" : "s were"} left out (${[...new Set(selectedRows.filter((r) => !r.canAssign).map((r) => whyNot(r, "assign")))].join(", ")}). ` : ""}Conflicts of interest were skipped automatically.${skipped && made === 0 ? " Nothing could be assigned to the selected papers." : ""}${refusedNote(refused)}${problem ? ` ${problem}` : ""}` });
      touch(touched);
    } catch (e) { setBulkError(e instanceof Error ? e.message : "Something went wrong."); } finally { setBusy(false); }
  };
  const bulkChange = async (pick: ChangeReviewerPick) => {
    setBusy(true); setBulkError("");
    try {
      const svc = await getChairService();
      const { fromId, fromName, to, due, notify } = pick;
      const mine = changeRows.map((r) => ({ r, x: r.reviewers.find((y) => y.r.reviewerId === fromId && y.state !== "done") })).filter((m): m is { r: PrRow; x: PrRow["reviewers"][number] } => Boolean(m.x));
      // Replace: where the new reviewer is in conflict or already on the paper, the paper is left as it is.
      const eligible = to ? mine.filter((m) => !isOnPaper(to, m.r) && !reviewerConflict(to, m.r.paper)) : mine;
      const conflicts = mine.length - eligible.length;
      const old = poolList.find((x) => x.userId === fromId || x.memberId === fromId) ?? null;
      let problem: string | null = null; const refused: string[] = []; const failed: string[] = []; const lost: string[] = []; let restored = 0; const added: string[] = [];
      let done = 0;
      for (const m of eligible) {
        const id = m.r.paper.dbId;
        // The old reviewer goes first: a paper that already has its full number of reviewers would refuse the new one otherwise. If the new one is refused, the old one is put back.
        try { await svc.removeReviewerFromPaper(id, fromId); } catch { failed.push(m.r.paper.id); continue; }
        if (to) {
          try {
            const given = await svc.assignPapers(to, [id], due, { conference: slug });
            if (!given.includes(id)) throw new Error((given.skipped ?? [])[0]?.reason ?? "The new reviewer could not be added.");
            added.push(id); problem = given.mailProblem ?? problem;
          } catch (e) {
            refused.push(e instanceof Error ? e.message : "The new reviewer could not be added.");
            let back = false;
            if (old) { try { const again = await svc.assignPapers(old, [id], due, { conference: slug }); back = again.includes(id); } catch { back = false; } }
            if (back) restored += 1; else lost.push(m.r.paper.id);
            continue;
          }
        }
        done += 1;
        if (notify && m.x.state !== "invite") problem = (await sendActionEmails("reviewer_removed", { submissionId: id, reviewerId: fromId, reviewed: false })) ?? problem;
      }
      if (to && notify && added.length) problem = (await mailAssigned(to, Object.assign([...added], {}))) ?? problem;
      const touched = mine.map((m) => m.r.paper.dbId);
      if (!done && !failed.length && !lost.length) {
        const why = to ? [...new Set(mine.map((m) => (isOnPaper(to, m.r) ? `${to.name} is already on ${showPaperId(m.r.paper.id)}` : reviewerConflict(to, m.r.paper))).filter(Boolean))].slice(0, 2).join("; ") : "";
        setBulkError(`Nothing was changed.${refused.length ? refusedNote(refused) : why ? ` ${why}.` : ""}${restored ? ` ${fromName} stays on ${restored} paper${restored === 1 ? "" : "s"}.` : ""}`); touch(touched); return;
      }
      setBulk(null); setSelected([]);
      const left = mine.length - done;
      setToast({ title: to ? "Reviewer replaced" : "Reviewer removed", text: `${fromName} ${to ? `replaced by ${to.name}` : "removed"} on ${done} paper${done === 1 ? "" : "s"}.${left ? ` ${left} not changed${conflicts ? ` (${conflicts} conflict or already on the paper)` : ""}.` : ""}${selectedRows.length > mine.length ? ` ${selectedRows.length - mine.length} selected paper${selectedRows.length - mine.length === 1 ? " was" : "s were"} left out (no open review of ${fromName}).` : ""}${refused.length ? refusedNote(refused) : ""}${restored ? ` ${fromName} was put back on ${restored}.` : ""}${lost.length ? ` Check ${lost.slice(0, 4).join(", ")}: ${fromName} was taken off but the new reviewer could not be added.` : ""}${failed.length ? ` Could not remove on ${failed.slice(0, 4).join(", ")}.` : ""}${problem ? ` ${problem}` : ""}` });
      touch(touched);
    } catch (e) { setBulkError(e instanceof Error ? e.message : "Something went wrong."); } finally { setBusy(false); }
  };
  const bulkAuto = async (plan: PlanItem[], due: string) => {
    setBusy(true); setBulkError("");
    try {
      const svc = await getChairService();
      const byReviewer = new Map<string, { rev: PoolReviewer; ids: string[] }>();
      plan.forEach((x) => x.reviewers.forEach((rev) => { const e = byReviewer.get(rev.memberId) ?? { rev, ids: [] }; e.ids.push(x.row.paper.dbId); byReviewer.set(rev.memberId, e); }));
      let made = 0; let problem: string | null = null; const refused: string[] = [];
      for (const { rev, ids } of byReviewer.values()) { const given = await svc.assignPapers(rev, ids, due, { conference: slug }); made += given.length; refused.push(...(given.skipped ?? []).map((x) => x.reason)); problem = (await mailAssigned(rev, given)) ?? problem; }
      const touched = plan.filter((x) => x.reviewers.length).map((x) => x.row.paper.dbId);
      setBulk(null); setSelected([]);
      setToast({ title: `${made} assignment${made === 1 ? "" : "s"} made`, text: `${plan.filter((x) => x.reviewers.length).length} papers · ${byReviewer.size} reviewer${byReviewer.size === 1 ? "" : "s"} emailed.${refusedNote(refused)}${problem ? ` ${problem}` : ""}` });
      touch(touched);
    } catch (e) { setBulkError(e instanceof Error ? e.message : "Something went wrong."); } finally { setBusy(false); }
  };
  const bulkDecide = async (type: DecisionType) => {
    setBusy(true); setBulkError("");
    try {
      const svc = await getChairService();
      let ok = 0; const failed: string[] = [];
      for (const r of decideRows) { try { await svc.recordDecision(r.paper.dbId, type.id, ""); ok += 1; } catch { failed.push(r.paper.id); } }
      const touched = decideRows.map((r) => r.paper.dbId);
      if (failed.length === decideRows.length) { setBulkError(`Couldn't record the decision for ${failed.slice(0, 4).join(", ")}${failed.length > 4 ? "…" : ""}.`); return; }
      setBulk(null); setSelected([]);
      setToast({ title: "Decisions updated", text: `${ok} paper${ok === 1 ? "" : "s"} set to “${type.label}”.${selectedRows.length > decideRows.length ? ` ${selectedRows.length - decideRows.length} selected paper${selectedRows.length - decideRows.length === 1 ? " was" : "s were"} left out (${[...new Set(selectedRows.filter((r) => !decideRows.includes(r)).map((r) => whyNot(r, "decide")))].join(", ")}).` : ""}${failed.length ? ` ${failed.length} could not be changed (${failed.slice(0, 4).join(", ")}).` : ""}` });
      touch(touched);
    } catch (e) { setBulkError(e instanceof Error ? e.message : "Something went wrong."); } finally { setBusy(false); }
  };
  // A reminder goes to a reviewer who is overdue, hasn't accepted the paper, or hasn't accepted the committee invitation. It is the email event "reviewer_reminder",
  // which the email server does not have yet: until it does, the server's refusal comes back as the notice below and nothing is marked as reminded.
  const removeNow = async () => {
    if (!removeFor) return;
    const { row, x } = removeFor;
    setBusy(true); setRemoveError("");
    try {
      const svc = await getChairService();
      await svc.removeReviewerFromPaper(row.paper.dbId, x.r.reviewerId);
      // A reviewer who never got the paper (committee invitation still open) has nothing to be told.
      const mail = x.state === "invite" ? null : await sendActionEmails("reviewer_removed", { submissionId: row.paper.dbId, reviewerId: x.r.reviewerId, reviewed: false });
      setRemoveFor(null);
      setToast({ title: "Reviewer removed", text: `${x.r.name} no longer reviews ${showPaperId(row.paper.id)}.${x.state === "invite" ? "" : mail ? ` ${mail}` : " They are emailed."} The paper is open for another reviewer.` });
      touch([row.paper.dbId]);
    } catch (e) { setRemoveError(e instanceof Error ? e.message : "Something went wrong."); } finally { setBusy(false); }
  };
  /** What the hover card shows for a reviewer on a paper: the committee pool entry (institution, tracks, status) and where they stand here. */
  const infoOf = (x: PrRow["reviewers"][number]): ReviewerInfo => {
    const p = poolList.find((m) => (x.r.awaitingInvite ? m.memberId === x.r.reviewerId : m.userId === x.r.reviewerId));
    return {
      name: x.r.name, email: x.r.email, affiliation: p?.affiliation, tracks: p?.tracks,
      committee: p ? (p.status === "invited" ? "Invitation not accepted yet" : "On the committee") : undefined,
      papers: p ? loadOf(p, loadSrc) : undefined, state: REVIEWER_STATE[x.state].label, due: x.r.due ? day(x.r.due) : undefined,
    };
  };
  const canRemind = (x: PrRow["reviewers"][number]) => x.state === "overdue" || x.state === "waiting" || x.state === "invite";
  const remindMany = async (targets: Remind[]) => {
    const todo = targets.filter((t) => !reminded.includes(t.assignmentId));
    if (!todo.length) return;
    setBusy(true);
    let notice: string | null = null; const ok: string[] = [];
    for (const t of todo) {
      const mail = await sendActionEmails("reviewer_reminder", { submissionId: t.id, assignmentId: t.assignmentId });
      if (mail) notice = mail; else ok.push(t.assignmentId);
    }
    setBusy(false);
    if (ok.length) setReminded((l) => [...new Set([...l, ...ok])]);
    const names = [...new Set(todo.filter((t) => ok.includes(t.assignmentId)).map((t) => t.name))];
    const papers = [...new Set(todo.map((t) => t.paperId))];
    if (!ok.length) setToast({ title: "Reminder not sent", text: notice ?? "Something went wrong." });
    else setToast({ title: `Reminder sent to ${names.slice(0, 3).join(", ")}${names.length > 3 ? ` +${names.length - 3} more` : ""}`, text: `${papers.length === 1 ? papers[0] : `${papers.length} papers`} · review reminder emailed.${notice ? ` ${notice}` : ""}` });
  };
  const overdueReviews = fac.overdueReviews;
  const overdueToRemind = overdueReviews.filter((t) => !reminded.includes(t.assignmentId));
  const askingForTime = fac.askingForTime;
  const remindTargets = (list: PrRow[]) => list.flatMap((r) => (r.decided ? [] : r.reviewers.filter(canRemind).map((x) => remindOf(r, x))));
  const assignHint = (r: PrRow) => (isShort(r) && r.canAssign && !r.decided ? (
    <button type="button" onClick={(e) => { e.stopPropagation(); setAssignFor({ id: r.paper.dbId, rect: e.currentTarget.getBoundingClientRect() }); }} className="mt-1.5 inline-flex cursor-pointer items-center gap-1 text-[0.7188rem] font-bold text-primary hover:underline"><UserPlus size="0.75rem" aria-hidden="true" /> {r.declined.length ? "Find replacement" : "Assign"}</button>
  ) : !r.decided && r.stage === "plagiarism" ? (
    <span title="Reviewers are assigned only after the plagiarism check" className="mt-1.5 block text-[0.6875rem] text-ink-faint">Assign after plagiarism check</span>
  ) : null);
  const assignRow = assignFor ? rows.find((x) => x.paper.dbId === assignFor.id) : undefined;

  const th = (label: string, o: { sortKey?: SortKey; filter?: ReactNode; className?: string; style?: CSSProperties } = {}) => {
    const on = o.sortKey && sort.key === o.sortKey;
    const Icon = on ? (sort.dir === "asc" ? ChevronUp : ChevronDown) : ChevronsUpDown;
    return (
      <th style={o.style} aria-sort={o.sortKey ? (on ? (sort.dir === "asc" ? "ascending" : "descending") : "none") : undefined} className={`sticky top-0 z-10 bg-[#F8FAFC] px-2.5 pb-2 pt-2.5 text-left align-top sm:pt-2 text-ink-muted shadow-[inset_0_-1px_0_var(--border)] ${o.className ?? ""}`}>
        <div className="mb-1.5 flex items-center gap-1 whitespace-nowrap text-[0.6563rem] sm:mb-1 font-bold uppercase tracking-wider">
          {o.sortKey ? <button type="button" onClick={() => toggleSort(o.sortKey!)} className={`inline-flex items-center gap-1 font-bold uppercase tracking-wider hover:text-navy ${on ? "text-navy" : ""}`}>{label} <Icon size="0.75rem" className={on ? "" : "opacity-40"} aria-hidden="true" /></button> : label}
        </div>
        {o.filter ?? <div className="h-7" />}
      </th>
    );
  };

  const reviewDays = fac.deadline ? daysUntil(fac.deadline) : null;
  const dueBadge = reviewDays == null ? null
    : reviewDays < 0 ? { text: `Review deadline passed ${day(fac.deadline)}`, tone: "danger" as const }
      : { text: reviewDays === 0 ? "Reviews due today" : `Reviews due ${day(fac.deadline)} · ${reviewDays} day${reviewDays === 1 ? "" : "s"} left`, tone: reviewDays === 0 ? ("danger" as const) : reviewDays <= 14 ? ("warning" as const) : ("primary" as const) };

  return (
    <ConferenceShell role="chair" conference={conference} roles={roles} others={others} active="peer-review/list" screening={data.screening}>
      <PageHeader title="Peer Review" breadcrumbs={[{ label: "My Conferences", href: "/dashboard" }, { label: conference.acronym }]} />
      <div className="hd-page space-y-5 p-8 sm:space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          {dueBadge && <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[0.7813rem] font-semibold ${dueBadge.tone === "danger" ? "bg-danger-soft text-danger-ink" : dueBadge.tone === "warning" ? "bg-warning-soft text-warning-ink" : "bg-primary-soft text-primary"}`}><Clock size="0.8125rem" aria-hidden="true" /> {dueBadge.text}</span>}
          <span className="text-xs text-ink-faint">Target {fac.target} reviewers per paper · {settings?.limits.maxPapersPerReviewer ? `up to ${settings.limits.maxPapersPerReviewer} papers each` : "no limit on papers per reviewer"} · <Link href={`/chair/${slug}/settings/review`} className="font-semibold text-primary hover:underline">Change</Link></span>
        </div>
        {settings && <ReviewTimelineStrip slug={slug} timeline={settings.timeline} onSaved={refresh} />}

        {/* From 640px a card is the number beside its label, with the chips underneath. The columns fit the room beside the menu (a container
            query), not the window. Phones keep the tall cards. */}
        <div className="@container">
          <div role="group" aria-label="Filter by job" className="grid grid-cols-2 gap-3 sm:grid-cols-3 @min-[800px]:grid-cols-5">
            {PR_FILTERS.filter((x) => !x.hidden).map((x) => {
              const on = filter === x.key || PR_FILTERS.find((y) => y.key === filter)?.parent === x.key;
              const chips = (x.chips ?? []).map((c) => ({ ...c, n: fac.buckets[c.filter] ?? 0 })).filter((c) => c.n > 0);
              const Icon = ICONS[x.key];
              return (
                <div key={x.key} onClick={(e) => { if (!(e.target as HTMLElement).closest("[data-chip]")) setFilter(x.key); }} style={{ border: `1px solid ${on ? "var(--primary)" : "var(--border)"}`, background: on ? "var(--primary-soft)" : "#FFFFFF", boxShadow: on ? "0 0 0 3px rgba(124,58,237,0.12)" : "var(--shadow-card)" }} className="flex min-h-[7.375rem] cursor-pointer flex-col gap-3 rounded-2xl p-4 transition-colors hover:border-primary sm:min-h-12 sm:gap-1.5 sm:rounded-xl sm:px-3.5 sm:py-2">
                  <button type="button" onClick={() => setFilter(x.key)} aria-pressed={filter === x.key} className="group text-left sm:flex sm:min-h-8 sm:flex-row-reverse sm:items-center sm:justify-end sm:gap-2.5">
                    <div className={`flex items-center gap-1.5 text-xs font-semibold ${on ? "text-primary" : "text-ink-muted"}`}><Icon size="0.8125rem" aria-hidden="true" /> {x.label}</div>
                    <div className="mt-2 text-[1.625rem] font-extrabold leading-none tabular-nums text-navy sm:mt-0 sm:text-xl sm:leading-6 transition-colors group-hover:text-primary"><AnimatedNumber value={fac.buckets[x.key] ?? 0} /></div>
                  </button>
                  {chips.length > 0 && (
                    <div className="mt-auto flex flex-wrap gap-1.5 sm:mt-0">
                      {chips.map((c) => {
                        const t = TONES[c.tone]; const chipOn = filter === c.filter;
                        return (
                          <button key={c.filter} data-chip type="button" aria-pressed={chipOn} onClick={() => setFilter(chipOn ? x.key : c.filter)} title={chipOn ? "Show the whole bucket again" : "Show only these papers"} style={{ color: t.color, background: chipOn ? "#FFFFFF" : t.bg, border: `1px solid ${chipOn ? t.color : t.border}` }} className="inline-flex h-6 items-center gap-1 rounded-full px-2 text-[0.6875rem] font-bold hover:brightness-95">
                            <span className="tabular-nums">{c.n}</span> {c.text}{chipOn && <X size="0.6875rem" aria-hidden="true" />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {tracks.length > 1 && (
            <select value={tracks.includes(track) ? track : "all"} onChange={(e) => setTrack(e.target.value)} aria-label="Track" className="h-9 max-w-[12.5rem] cursor-pointer rounded-lg border border-line bg-white px-2.5 text-xs font-bold text-ink-soft outline-none">
              <option value="all">All tracks</option>
              {tracks.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          )}
          {sentOn && <div role="group" aria-label="Review sent between" className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-ink-soft">
            <span title="Papers with a review that was sent on a day in this range">Review sent</span>
            <input type="date" value={sentFrom} max={sentTo || undefined} onChange={(e) => setSentFrom(e.target.value)} aria-label="Review sent from" className="h-9 rounded-lg border border-line bg-white px-2 text-xs font-semibold text-ink outline-none focus:border-primary" />
            <span aria-hidden="true">–</span>
            <input type="date" value={sentTo} min={sentFrom || undefined} onChange={(e) => setSentTo(e.target.value)} aria-label="Review sent to" className="h-9 rounded-lg border border-line bg-white px-2 text-xs font-semibold text-ink outline-none focus:border-primary" />
            {(sentFrom || sentTo) && <button type="button" onClick={() => { setSentFrom(""); setSentTo(""); }} aria-label="Clear review sent dates" title="Clear dates" className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-line bg-white text-ink-muted hover:bg-canvas"><X size="0.8125rem" aria-hidden="true" /></button>}
          </div>}
          <button type="button" onClick={refresh} disabled={paged.loading} title="Read the papers and counts again from the server" className="ml-auto inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-xs font-bold text-ink-soft hover:bg-canvas disabled:cursor-default disabled:opacity-70"><RefreshCw size="0.8125rem" aria-hidden="true" className={paged.loading ? "animate-spin" : ""} /> {paged.loading ? "Refreshing…" : "Refresh"}</button>
          <button type="button" onClick={() => void exportReviews()} disabled={exporting} title="Download the submitted reviews of the papers listed now (or of the ticked papers) as an Excel file, one row per paper" className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-xs font-bold text-ink-soft hover:bg-canvas disabled:cursor-default disabled:opacity-70"><Download size="0.8125rem" aria-hidden="true" /> {exporting ? "Exporting…" : <>All reviews &amp; export</>}</button>
          <div className="relative">
            <button type="button" onClick={() => setColsOpen((o) => !o)} aria-expanded={colsOpen} className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-xs font-bold text-ink-soft hover:bg-canvas">
              Columns{extraCols.length ? ` (+${extraCols.length})` : ""} <ChevronDown size="0.8125rem" aria-hidden="true" />
            </button>
            {colsOpen && (
              <>
                <div className="fixed inset-0 z-20" onClick={() => setColsOpen(false)} aria-hidden="true" />
                <div style={{ border: "1px solid var(--border)", boxShadow: "0 12px 28px rgba(11,16,32,0.12)" }} className="absolute right-0 top-full z-30 mt-1 w-56 rounded-xl bg-white p-2">
                  <div className="px-2 py-1 text-[0.6563rem] font-bold uppercase tracking-wide text-ink-faint">More columns</div>
                  {OPTIONAL_COLUMNS.map((c) => (
                    <label key={c.key} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-[0.8125rem] text-ink hover:bg-canvas">
                      <input className="cursor-pointer accent-primary" type="checkbox" checked={show(c.key)} onChange={() => setExtraCols((l) => (l.includes(c.key) ? l.filter((k) => k !== c.key) : [...l, c.key]))} />
                      {c.label}
                    </label>
                  ))}
                </div>
              </>
            )}
          </div>
          {anyFilter && <span className="text-xs text-ink-muted"><b className="text-navy">{paged.total}</b> paper{paged.total === 1 ? "" : "s"} match</span>}
          <button type="button" onClick={resetAll} disabled={!anyFilter} className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-xs font-semibold text-ink-soft enabled:hover:text-primary disabled:cursor-not-allowed disabled:opacity-50"><X size="0.8125rem" aria-hidden="true" /> Reset filters</button>
        </div>

        {(sentFromNow || sentToNow) && fac.sent && (
          <p role="status" style={{ background: "var(--primary-soft)", border: "1px solid var(--border)" }} className="rounded-xl px-4 py-2.5 text-[0.8125rem] text-ink-soft">
            {fac.sent.reviews === 0 ? <b className="text-navy">No reviews</b> : <b className="text-navy">{fac.sent.reviews} review{fac.sent.reviews === 1 ? "" : "s"}</b>} {fac.sent.reviews === 1 ? "was" : "were"} sent {sentFrom && sentTo ? (sentFrom === sentTo ? `on ${day(sentFrom)}` : `between ${day(sentFrom)} and ${day(sentTo)}`) : sentFrom ? `from ${day(sentFrom)}` : `up to ${day(sentTo)}`}{fac.sent.reviews > 0 ? <> by <b className="text-navy">{fac.sent.reviewers} reviewer{fac.sent.reviewers === 1 ? "" : "s"}</b> on <b className="text-navy">{fac.sent.papers} paper{fac.sent.papers === 1 ? "" : "s"}</b>. The list shows only these papers (with all their reviewers).</> : "."}
          </p>
        )}

        {["waiting", "overdue", "extensions"].includes(filter) && (overdueReviews.length > 0 || askingForTime > 0) && (
          <div style={{ background: "var(--danger-soft)", border: "1px solid var(--border)" }} className="flex flex-wrap items-center gap-3 rounded-xl px-4 py-3 sm:py-2">
            <Bell size="1rem" aria-hidden="true" className="shrink-0 text-danger-ink" />
            <div className="min-w-0 flex-1 text-[0.8125rem] text-ink-soft">
              {overdueReviews.length > 0 && <><b className="text-navy">{overdueReviews.length} review{overdueReviews.length === 1 ? " is" : "s are"} overdue.</b>{" "}</>}
              {askingForTime > 0 && <>{askingForTime} paper{askingForTime === 1 ? " has a reviewer" : "s have reviewers"} asking for more time — open the paper to approve or decline.</>}
            </div>
            {overdueReviews.length > 0 && <button type="button" disabled={!overdueToRemind.length || busy} onClick={() => void remindMany(overdueToRemind)} title={overdueToRemind.length ? "One reminder email to each overdue reviewer" : "Every overdue reviewer was already reminded"} className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-primary px-4 text-xs font-bold text-white enabled:hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50">
              <Bell size="0.8125rem" aria-hidden="true" /> {overdueToRemind.length ? `Send reminder to ${overdueToRemind.length} overdue reviewer${overdueToRemind.length === 1 ? "" : "s"}` : "All reminded"}
            </button>}
          </div>
        )}

        {filter === "ready" && readyRows.length > 0 && (
          <div style={CARD} className="rounded-xl bg-white p-4 sm:p-3">
            <div className="mb-3 sm:mb-2 flex flex-wrap items-center gap-x-4 gap-y-2">
              <span className="text-[0.8125rem] font-bold text-navy">Score cut-offs</span>
              {([["reject", "Reject below"], ["accept", "Accept from"]] as const).map(([key, label]) => (
                <label key={key} className="flex items-center gap-2 text-[0.8125rem] text-ink-soft">
                  {label}
                  <input type="number" min={1} max={5} step={0.1} value={cut[key]} onChange={(e) => setCutAt(key, e.target.value)} aria-label={`${label} (average score)`} className="h-8 w-16 rounded-lg border border-line px-2 text-[0.8125rem] font-bold tabular-nums text-navy outline-none focus:border-primary" />
                </label>
              ))}
              {rateLow != null && (
                <span className="ml-auto text-[0.8125rem] text-ink-soft">
                  Acceptance rate <b className="tabular-nums text-navy">{rateLow}%</b>
                  {rateHigh !== rateLow && <span className="text-ink-faint"> · up to {rateHigh}% if you accept the ones in the middle</span>}
                </span>
              )}
            </div>
            <div className="flex gap-1.5">
              {([
                { key: "reject", label: "Reject", range: `below ${cut.reject}`, color: "var(--danger-ink)", bg: "var(--danger-soft)" },
                { key: "borderline", label: "Decide yourself", range: `${cut.reject} – ${cut.accept}`, color: "#B45309", bg: "var(--warning-soft)" },
                { key: "accept", label: "Accept", range: `${cut.accept} and above`, color: "#15803D", bg: "var(--success-soft)" },
              ] as const).map((b) => {
                const list = bands[b.key];
                return (
                  <div key={b.key} style={{ background: b.bg, flexGrow: Math.max(list.length, 0.6), flexBasis: 0 }} className="flex min-w-[9.375rem] items-center gap-2 rounded-lg px-3 py-2.5">
                    <div className="min-w-0 flex-1">
                      <div style={{ color: b.color }} className="text-[0.8125rem] font-bold"><span className="text-base tabular-nums">{list.length}</span> {b.label}</div>
                      <div className="truncate text-[0.6875rem] text-ink-muted">{b.range}</div>
                    </div>
                    {/* Reject / accept: select them for Edit decisions. The middle ones are opened one by one. */}
                    {b.key !== "borderline" && list.length > 0 && (
                      <button type="button" onClick={() => setSelected(list.map((r) => r.id))} title="Select them, then use Edit decisions" style={{ border: `1px solid ${b.color}`, color: b.color }} className="h-7 shrink-0 cursor-pointer rounded-md bg-white px-2.5 text-[0.6875rem] font-bold">Select</button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Shown whenever a decision is waiting to be sent (not only under the Decided filter), so the chair does not have to hunt for the button. */}
        {unsent.length > 0 && (
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-warning-soft px-4 py-3 sm:py-2">
            <Mail size="1rem" aria-hidden="true" className="shrink-0 text-warning-ink" />
            <div className="min-w-0 flex-1 text-[0.8125rem] text-ink-soft"><b className="text-navy">{unsent.length} decision{unsent.length === 1 ? "" : "s"} not sent to the authors yet.</b> Authors get the decision and the reviewer comments you shared.</div>
            <Button size="sm" onClick={() => setNotifyOpen(true)} disabled={busy}><Send size="0.8125rem" aria-hidden="true" /> Notify {unsent.length} author{unsent.length === 1 ? "" : "s"}</Button>
          </div>
        )}

        {selected.length > 0 && (
          <div style={{ background: "var(--navy)" }} className="flex flex-wrap items-center gap-2 rounded-xl px-4 py-2.5 text-white">
            <span className="mr-2 text-[0.8125rem] font-bold">{selected.length} selected{paged.total > selected.length ? <> · <button type="button" onClick={() => void selectAllMatching()} disabled={selectingAll} className="cursor-pointer font-bold underline hover:no-underline disabled:cursor-wait disabled:opacity-60">{selectingAll ? "Selecting…" : paged.total > SELECT_ALL_MAX ? `Select first ${SELECT_ALL_MAX.toLocaleString("en-US")} of ${paged.total.toLocaleString("en-US")}` : `Select all ${paged.total.toLocaleString("en-US")}`}</button></> : null}</span>
            <button type="button" disabled={!pickedReady || Boolean(blockAuto)} title={blockAuto?.title} onClick={() => { setBulkError(""); setBulk("auto"); }} className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-white/10 px-3 text-xs font-bold hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-white/10"><Sparkles size="0.8125rem" aria-hidden="true" /> Auto-assign</button>
            <button type="button" disabled={!pickedReady || Boolean(blockSame)} title={blockSame?.title} onClick={() => { setBulkError(""); setBulk("same"); }} className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-white/10 px-3 text-xs font-bold hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-white/10"><UserPlus size="0.8125rem" aria-hidden="true" /> Assign same reviewers</button>
            {remindTargets(selectedRows).length > 0 && <button type="button" disabled={busy} onClick={() => void remindMany(remindTargets(selectedRows))} className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-white/10 px-3 text-xs font-bold hover:bg-white/20 disabled:opacity-50"><Bell size="0.8125rem" aria-hidden="true" /> Send reminder</button>}
            {(["replace", "remove"] as const).map((m) => <button key={m} type="button" disabled={!pickedReady || changeRows.length === 0} title={changeRows.length === 0 && pickedReady ? "None of the selected papers has a reviewer who can be changed." : undefined} onClick={() => { setBulkError(""); setBulk(m); }} className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-white/10 px-3 text-xs font-bold hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-white/10">{m === "replace" ? <Repeat size="0.8125rem" aria-hidden="true" /> : <UserMinus size="0.8125rem" aria-hidden="true" />} {m === "replace" ? "Replace reviewer" : "Remove reviewer"}</button>)}
            <button type="button" disabled={!pickedReady || Boolean(blockDecide)} title={blockDecide?.title} onClick={() => { setBulkError(""); setBulk("decide"); }} className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-white/10 px-3 text-xs font-bold hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-white/10"><Check size="0.8125rem" aria-hidden="true" /> Edit decisions</button>
            {pickedReady && offNotes.length > 0 && (
              <div role="status" className="flex min-w-0 flex-1 basis-64 flex-col gap-0.5 border-l border-white/15 pl-3 text-[0.7188rem] leading-snug text-white/75">
                {offNotes.map((n) => <span key={n.why} className="flex items-start gap-1.5"><Info size="0.75rem" aria-hidden="true" className="mt-px shrink-0 text-warning" /><span><b className="font-bold text-white">{n.labels.join(", ")}</b> {n.labels.length === 1 ? "is" : "are"} off: {n.why}.</span></span>)}
              </div>
            )}
            <button type="button" onClick={() => setSelected([])} className="ml-auto h-8 cursor-pointer rounded-lg px-2.5 text-xs font-semibold hover:bg-white/10">Clear</button>
          </div>
        )}
        {paged.loading && rows.length > 0 && <div role="status" className="px-1 text-xs font-semibold text-primary">Updating…</div>}
        {/* Scrolled to the end, the whole table and the note under it fit between the sticky bars (65px, and 53px more below lg) and the
            window's bottom edge. The minimum shrinks with the window, so a phone on its side still sees the table's head and rows together. */}
        <div style={CARD} className="[--decision-right:auto] sm:[--decision-right:0px] isolate max-h-[calc(100vh-11.875rem-var(--tour-bar-h,0px))] min-h-[22.5rem] overflow-auto rounded-2xl bg-white sm:max-h-[calc(100svh-12.1875rem-var(--tour-bar-h,0px))] sm:min-h-[min(360px,calc(100svh-8.375rem-var(--tour-bar-h,0px)))] lg:max-h-[calc(100svh-8.875rem-var(--tour-bar-h,0px))]">
          <table onPointerEnter={ensurePool} style={{ minWidth: `${92 - (icOn ? 0 : 7.5) - (plOn ? 0 : 7.5) + (show("plagiarism") ? 6 : 0) + (show("confidence") ? 6 : 0)}rem` }} className="ui-table w-full table-fixed border-separate border-spacing-0 text-[0.8125rem] [&_tbody_td]:border-b [&_tbody_td]:border-muted">
            <thead>
              <tr>
                {th("", { className: "w-10", filter: <div className="flex h-7 items-center justify-center"><input className="cursor-pointer accent-primary" type="checkbox" aria-label="Select all shown" checked={allShownSelected} onChange={() => setSelected(allShownSelected ? selected.filter((id) => !rows.some((r) => r.paper.dbId === id)) : [...new Set([...selected, ...rows.map((r) => r.paper.dbId)])])} /></div> })}
                {th("ID", { sortKey: "id", className: "w-[5rem]", filter: <input value={f.id} onChange={(e) => set("id")(e.target.value)} placeholder="Search ID" aria-label="Search ID" className={`${FCTL} px-2 font-medium`} /> })}
                {th("Title", { className: "w-full", filter: <input value={f.title} onChange={(e) => set("title")(e.target.value)} placeholder="Search title or track" aria-label="Search title or track" className={`${FCTL} px-2 font-medium`} /> })}
                {th("Status", { className: "w-[9.5rem]", filter: <Select label="Status" value={filter} onChange={setFilter} options={statusOpts} /> })}
                {icOn && th("Initial check", { className: "w-[7.5rem]", filter: screenOn ? <Select label="Initial check" {...screenFilter(true)} /> : undefined })}
                {plOn && th("Plagiarism", { className: "w-[7.5rem]", filter: screenOn ? <Select label="Plagiarism check" {...screenFilter(false)} /> : undefined })}
                {th("Reviewer", { className: "w-[12.5rem]", filter: <Select label="Reviewers" disabled={Boolean(lock.reviewers)} value={rvNow} onChange={set("reviewers")} options={REVIEWER_OPTS.map(([k, l]): [string, string, boolean] => [k, l, Boolean(lock.reviewerOff?.includes(k))])} /> })}
                {th("Review", { className: "w-[8rem]" })}
                {th("Due", { sortKey: "due", className: "w-[12.5rem]", filter: <Select label="Due" disabled={Boolean(lock.due)} value={duNow} onChange={set("due")} options={DUE_OPTS.map(([k, l]): [string, string, boolean] => [k, l, Boolean(lock.dueOff?.includes(k))])} /> })}
                {th("Score", { sortKey: "avg", className: "w-[6rem]", filter: <Select label="Score" disabled={Boolean(lock.score)} value={scNow} onChange={set("score")} options={SCORE_OPTS} /> })}
                {th("Decision", { className: "w-[9.5rem]", style: { right: DECISION_RIGHT, zIndex: 12, borderLeft: "1px solid var(--border)", boxShadow: "-8px 0 12px -10px rgba(11,16,32,0.25), inset 0 -1px 0 var(--border)" }, filter: <Select label="Decision" disabled={Boolean(lock.decision)} value={dcNow} onChange={set("decision")} options={[["all", "All"], ["undecided", "Undecided"], ...decTypes.map((t): [string, string] => [t.id, t.label])]} /> })}
                {show("plagiarism") && th("Plagiarism %", { className: "w-[6rem] text-center" })}
                {show("confidence") && th("Confidence", { className: "w-[6rem] text-center" })}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, ri) => {
                const st = PR_STAGES[r.stage];
                const cur = typeOf(r);
                const canDecide = r.decided || (r.canAssign && r.reviewers.length > 0);
                const value = cur ? cur.id : r.decided ? "decided" : "pending";
                const color = cur?.color ?? "var(--ink-soft)";
                const reason = r.stage === "plagiarism" ? "After plagiarism check" : r.stage === "upload" ? "Upload pending" : "Assign reviewers first";
                const pendingReviews = r.reviewers.length - r.reviewsIn;
                return (
                  <Fragment key={r.paper.dbId}>
                  <tr {...pick.row(r.paper.dbId)} style={filter === "ready" ? { boxShadow: `inset 3px 0 0 ${BAND_EDGE[bandOf(r.avg)]}` } : undefined} className={`align-top transition-colors hover:bg-canvas ${ri % 2 ? "ui-row-alt" : ""}`}>
                    <td data-nav-stop className="py-3 pl-4 pr-1 sm:py-2.5"><input className="cursor-pointer accent-primary" type="checkbox" aria-label={`Select ${showPaperId(r.paper.id)}`} checked={selected.includes(r.paper.dbId)} {...pick.box(r.paper.dbId)} /></td>
                    <td className="whitespace-nowrap px-3 py-3 font-semibold sm:py-2.5 text-ink-muted">
                      <div className="flex items-start gap-1">
                        {r.pastRounds.length > 0 && (
                          <button type="button" onClick={() => toggleRounds(r.paper.dbId)} aria-expanded={openRounds.has(r.paper.dbId)} aria-label={`${openRounds.has(r.paper.dbId) ? "Hide" : "Show"} earlier review rounds of ${showPaperId(r.paper.id)}`} className="-ml-1 inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-ink-muted hover:bg-primary-soft" style={openRounds.has(r.paper.dbId) ? { color: "var(--primary)" } : undefined}>
                            {openRounds.has(r.paper.dbId) ? <ChevronDown size="0.9375rem" aria-hidden="true" /> : <ChevronRight size="0.9375rem" aria-hidden="true" />}
                          </button>
                        )}
                        <div>
                          {paperNo(r.paper.id)}
                          {(r.pastRounds.length > 0 || (r.paper.reviewRound ?? 1) > 1) && (
                            <div className="mt-1 flex items-center gap-1.5">
                              <span className="rounded bg-primary-soft px-1.5 py-0.5 text-[0.6563rem] font-extrabold text-primary">Round {r.paper.reviewRound ?? 1}</span>
                              {r.pastRounds.length > 0 && <span className="text-[0.6563rem] font-normal text-ink-faint">+{r.pastRounds.length} earlier</span>}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3 sm:py-2.5">
                      <Link href={chairPaperHref(slug, r.paper.id, "review")} onClick={rememberQueue} className="cut font-semibold leading-snug text-navy hover:text-primary">{r.paper.title}</Link>
                      {r.paper.track && <span className="mt-1 inline-block rounded bg-muted px-1.5 py-0.5 text-[0.6563rem] font-bold text-ink-soft">{r.paper.track}</span>}
                    </td>
                    <td className="px-3 py-3 sm:py-2.5">
                      <span style={{ background: st.bg, color: st.color }} className="whitespace-nowrap rounded-full px-2 py-1 text-[0.6875rem] font-bold">{st.label}</span>
                      {!r.decided && r.reviewers.length > 0 && <div className="mt-1 whitespace-nowrap text-[0.6875rem] tabular-nums text-ink-muted">{r.reviewsIn} of {r.reviewers.length} review{r.reviewers.length === 1 ? "" : "s"} in</div>}
                      {!r.decided && r.reviewers.length > 0 && <div className="mt-1.5 flex gap-[0.1875rem]" aria-hidden="true">{r.reviewers.map((x) => <span key={x.r.assignmentId} title={`${x.r.name} — ${REVIEWER_STATE[x.state].label}`} style={{ background: REVIEWER_STATE[x.state].color }} className="h-[0.3125rem] w-[1.375rem] rounded-full" />)}</div>}
                      {keptIds.includes(r.paper.dbId) && !active.match(r) && <span title="Done here — it leaves this list when you change the filter or reopen the page" className="mt-1.5 flex items-center gap-1 text-[0.6875rem] font-bold text-success-ink"><Check size="0.75rem" strokeWidth={3} aria-hidden="true" /> Done</span>}
                    </td>
                    {([
                      { on: icOn, value: scOf(r).initial ?? "pending", list: CHECK_DECISIONS, page: "initial-check", cta: "Open Initial check", done: "passed", key: "ic" },
                      { on: plOn, value: scOf(r).plag ?? "pending", list: PLAG_DECISIONS, page: "plagiarism", cta: "Open Plagiarism", done: "clear", key: "pl" },
                    ] as const).filter((c) => c.on).map((c) => {
                      const m = screeningMeta([...c.list], c.value);
                      return (
                        <td key={c.key} className="whitespace-nowrap px-3 py-3 sm:py-2.5">
                          <span style={{ background: m.bg, color: m.color }} className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[0.6875rem] font-bold">
                            {c.value === c.done && <Check size="0.6875rem" strokeWidth={3} aria-hidden="true" />} {c.value === "pending" ? "Not decided" : m.label}
                          </span>
                          {c.value !== c.done && c.value !== "waiting" && !r.decided && (
                            <button type="button" onClick={() => (c.value !== "pending" ? setReportFor(r.paper) : router.push(`/chair/${encodeURIComponent(conference.id)}/${c.page}`))} className="mt-1.5 block cursor-pointer text-[0.6875rem] font-bold text-primary hover:underline">{c.value !== "pending" ? "View report" : c.cta}</button>
                          )}
                        </td>
                      );
                    })}
                    <td data-nav-stop className="min-w-[10.625rem] px-3 py-2.5">
                      {r.reviewers.length === 0 && declinedShown(r).length === 0 ? <span className="text-xs font-semibold text-ink-muted">0 assigned</span> : (
                        <Lines r={r} cell={(x) => (<><span className="relative inline-flex shrink-0"><span title={`${x.r.name} — ${REVIEWER_STATE[x.state].label}`} style={{ color: REVIEWER_STATE[x.state].color, boxShadow: `0 0 0 2px #FFFFFF, 0 0 0 3px ${REVIEWER_STATE[x.state].color}` }} className="ml-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary-soft text-[0.5938rem] font-bold">{initials(x.r.name)}</span>{!r.decided && !x.r.review && <button type="button" disabled={busy} onClick={(e) => { e.stopPropagation(); setRemoveError(""); setRemoveFor({ row: r, x }); }} aria-label={`Remove ${x.r.name}`} title="Take this reviewer off the paper" className="absolute -right-1.5 -top-1.5 inline-flex h-4 w-4 cursor-pointer items-center justify-center rounded-full border border-white bg-ink-faint text-white shadow-sm transition-colors hover:bg-danger-ink focus-visible:bg-danger-ink disabled:cursor-not-allowed disabled:opacity-50"><X size="0.5625rem" strokeWidth={3.5} aria-hidden="true" /></button>}</span><ReviewerHover info={infoOf(x)}><span className="flex min-w-0 flex-col"><span className="flex min-w-0 items-center gap-1"><span className="max-w-[8.125rem] truncate text-[0.8125rem] font-semibold leading-tight text-navy">{x.r.name}</span></span></span></ReviewerHover></>)} />
                      )}
                    {assignHint(r)}</td>
                    <td className="px-3 py-2.5"><Lines compact r={r} cell={(x) => <span title={REVIEWER_STATE[x.state].label} style={{ color: REVIEWER_STATE[x.state].color, background: `color-mix(in srgb, ${REVIEWER_STATE[x.state].color} 7%, white)` }} className="rounded-full px-2 py-0.5 text-[0.6875rem] font-bold">{REVIEWER_STATE[x.state].word}</span>} /></td>
                    <td data-nav-stop className="px-3 py-2.5"><Lines compact r={r} cell={(x) => <><span className={`text-xs font-bold ${x.lateDays ? "text-danger-ink" : x.r.review ? "text-ink-faint" : "text-ink"}`}>{x.r.due ? day(x.r.due) : "—"}</span>{x.lateDays > 0 && <span className="text-[0.6875rem] text-danger-ink">{x.lateDays}d late</span>}{!r.decided && canRemind(x) && (reminded.includes(x.r.assignmentId)
                      ? <span className="inline-flex items-center gap-1 text-[0.6875rem] font-semibold text-ink-faint"><Check size="0.6875rem" aria-hidden="true" /> Reminded</span>
                      : <button type="button" disabled={busy} onClick={() => void remindMany([remindOf(r, x)])} className="inline-flex cursor-pointer items-center gap-1 text-[0.6875rem] font-bold text-primary hover:underline disabled:opacity-50"><Bell size="0.6875rem" aria-hidden="true" /> Send reminder</button>)}</>} /></td>
                    <td className="whitespace-nowrap px-3 py-2.5">
                      <Lines compact r={r} cell={(x) => (x.r.review?.score ? <><span className="text-[0.8125rem] font-extrabold text-navy">{x.r.review.score}<span className="text-[0.6563rem] font-semibold text-ink-faint">/5</span></span>{typeof x.r.review.answers["f-decision"] === "string" && <span className="text-[0.6875rem] text-ink-muted">{String(x.r.review.answers["f-decision"])}</span>}</> : <span className="text-ink-faint">—</span>)} />
                    </td>
                    <td data-nav-stop style={STICKY_DECISION} className="px-3 py-3 sm:py-2.5">
                      <div className="min-w-[8.25rem]">
                        <select value={value} disabled={!canDecide || busy} aria-label={`Decision for ${showPaperId(r.paper.id)}`} title={canDecide ? undefined : reason} onChange={(e) => void decide(r, e.target.value)}
                          style={{ color: `color-mix(in srgb, ${color} 78%, #000000)`, background: cur ? `${cur.color}1A` : "var(--muted)", border: `1.5px solid ${value === "pending" ? "var(--border)" : "transparent"}` }}
                          className="h-8 w-full cursor-pointer rounded-md pl-2 pr-6 text-xs font-bold outline-none disabled:cursor-not-allowed disabled:opacity-60">
                          <option value="pending">No Decision</option>
                          {decTypes.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                          {cur && !decTypes.some((t) => t.id === cur.id) && <option value={cur.id} disabled>{cur.label}</option>}
                          {r.decided && !cur && <option value="decided" disabled>{OUTCOME_LABEL[r.paper.outcome] ?? r.paper.outcome}</option>}
                        </select>
                        {!canDecide && <div className="mt-1 text-[0.6875rem] text-ink-faint">{reason}</div>}
                        {canDecide && !r.decided && r.reviewers.length < r.target && <div className="mt-1 text-[0.6875rem] font-semibold text-warning-ink">Only {r.reviewers.length} of {r.target} reviewers</div>}
                        {canDecide && !r.decided && (r.stage === "ready" ? <div className="mt-1 text-[0.6875rem] font-semibold text-success-ink">All reviews in</div> : pendingReviews > 0 && <div className="mt-1 text-[0.6875rem] font-semibold text-warning-ink">{pendingReviews} review{pendingReviews === 1 ? "" : "s"} still pending</div>)}
                        {r.unsent && <div className="mt-1 text-[0.6875rem] font-semibold text-warning-ink">Not sent to authors</div>}
                        {r.reviewers.length > 1 && r.avg != null && <div className="mt-1 flex items-center gap-1.5 text-[0.6875rem] font-bold text-navy"><span>Avg {r.avg}<span className="font-semibold text-ink-faint">/5</span></span></div>}
                      </div>
                    </td>
                    {show("plagiarism") && (
                      <td className="px-3 py-3 text-center sm:py-2.5">
                        {similarityOf(r) === null ? <span className="text-ink-faint">—</span> : (
                          <span style={{ color: similarityOf(r)! > similarityLimit ? (plCleared(r) ? "#B45309" : "var(--danger-ink)") : "var(--ink-soft)" }} className="text-xs font-bold tabular-nums">{similarityOf(r)}%</span>
                        )}
                        {plCleared(r) && similarityOf(r) !== null && similarityOf(r)! > similarityLimit && <div className="text-[0.625rem] text-ink-faint">cleared</div>}
                      </td>
                    )}
                    {show("confidence") && <td className="px-3 py-3 text-center sm:py-2.5 text-xs font-semibold text-ink-soft">{confidenceOf(r) == null ? "—" : confidenceOf(r)! >= 2.5 ? "High" : confidenceOf(r)! >= 1.5 ? "Medium" : "Low"}</td>}
                  </tr>
                  {openRounds.has(r.paper.dbId) && <PastRoundRows rounds={r.pastRounds} paperId={r.paper.id} icOn={icOn} plOn={plOn} extraCols={(show("plagiarism") ? 1 : 0) + (show("confidence") ? 1 : 0)} sticky={STICKY_DECISION} />}
                  </Fragment>
                );
              })}
              <ListScrollEnd paging={{ shown: paged.papers.length, total: paged.total, hasMore: paged.hasMore, more: paged.more, busy: paged.loadingMore }} noun="papers" colSpan={20} />
            </tbody>
          </table>
          {rows.length === 0 && (
            <div className="py-14 text-center">
              <FileCheck size="1.625rem" aria-hidden="true" className="mx-auto mb-2 text-line-strong" />
              <p className="text-sm font-semibold text-navy">{paged.error ?? (paged.loading ? "Loading peer review…" : paged.all ? "No papers match this view." : "No submitted papers yet.")}</p>
              {paged.all > 0 && <button type="button" onClick={() => { setFilter("all"); setTrack("all"); clear(); }} className="mt-1 text-sm font-bold text-primary hover:underline">Show all papers</button>}
            </div>
          )}
        </div>
        <p className="flex items-center gap-1.5 text-[0.7188rem] text-ink-faint"><Info size="0.75rem" aria-hidden="true" /> Papers get reviewers once they&apos;re plagiarism clear on the Plagiarism page.</p>
      </div>

      <Dialog open={notifyOpen} onClose={() => { setNotifyOpen(false); setNotes({}); }} title="Notify authors" description={`${unsent.length} decision${unsent.length === 1 ? "" : "s"} · one email to each paper’s authors`} size="md">
        <ul className="max-h-[46vh] divide-y divide-muted overflow-y-auto rounded-xl border border-line">
          {unsent.map((r) => (
            <li key={r.id} className="px-4 py-2.5">
              <div className="flex items-center gap-3"><div className="min-w-0 flex-1"><div className="text-[0.6875rem] font-bold text-ink-muted">{showPaperId(r.paperId)}</div><div className="truncate text-[0.8125rem] font-semibold text-navy">{r.title}</div></div><span className="shrink-0 text-[0.6875rem] font-semibold text-ink-muted">{r.shared} comment(s) shared</span><span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[0.6875rem] font-bold text-ink-soft">{r.typeLabel}</span></div>
              <label htmlFor={`notify-note-${r.id}`} className="mt-2 block text-[0.6875rem] font-semibold text-ink-soft">Note to the authors <span className="font-normal text-ink-faint">(optional)</span></label>
              <textarea id={`notify-note-${r.id}`} rows={2} maxLength={5000} value={notes[r.id] ?? ""} disabled={busy} onChange={(e) => setNotes((cur) => ({ ...cur, [r.id]: e.target.value }))} placeholder="Leave empty to send the note saved with the decision, if there is one" className="mt-1 w-full resize-y rounded-lg border border-line bg-white px-3 py-2 text-xs text-ink outline-none focus:border-primary" />
            </li>
          ))}
        </ul>
        <div className="mt-5 flex justify-end gap-2"><Button variant="outline" onClick={() => { setNotifyOpen(false); setNotes({}); }} disabled={busy}>Cancel</Button><Button onClick={() => void notifyAll()} disabled={busy}><Send size="0.9375rem" aria-hidden="true" /> {busy ? "Sending…" : `Send ${unsent.length} email${unsent.length === 1 ? "" : "s"}`}</Button></div>
      </Dialog>
      {assignFor && assignRow && pool && <AssignReviewerPopover row={assignRow} candidates={candidatesFor(assignRow)} maxLoad={maxLoad} deadline={dueDefault} anchor={assignFor.rect} busy={busy} onAssign={(rev, due) => void assignOne(assignRow, rev, due)} onInvite={() => { setAddError(""); setAddFor(assignRow.paper.dbId); setAssignFor(null); }} onClose={() => setAssignFor(null)} />}
      <Dialog open={removeFor !== null} onClose={() => { if (!busy) setRemoveFor(null); }} title={removeFor ? `Take ${removeFor.x.r.name} off ${showPaperId(removeFor.row.paper.id)}?` : "Remove reviewer"} size="md">
        {removeFor && (
          <div>
            <p className="text-sm leading-relaxed text-ink-soft">
              {removeFor.x.state === "invite" ? "They haven't accepted the committee invitation yet, so nothing has been sent to them about this paper. The paper is no longer held for them."
                : removeFor.x.state === "waiting" ? "They haven't accepted this paper yet. It is taken off their list and they are emailed."
                  : "They accepted this paper but haven't sent a review. It is taken off their list and they are emailed; their draft, if any, stays on record but no longer counts."}
              {" "}The place is free again, so you can assign another reviewer (Assign / Find replacement).
            </p>
            {removeError && <p role="alert" className="mt-3 text-sm font-semibold text-danger-ink">{removeError}</p>}
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" disabled={busy} onClick={() => setRemoveFor(null)} className="h-10 cursor-pointer rounded-xl px-4 text-sm font-semibold text-ink-muted hover:bg-canvas disabled:opacity-50">Keep reviewer</button>
              <button type="button" disabled={busy} onClick={() => void removeNow()} className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-danger px-5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"><UserMinus size="0.875rem" aria-hidden="true" /> {busy ? "Removing…" : "Remove reviewer"}</button>
            </div>
          </div>
        )}
      </Dialog>
      <Dialog open={addFor !== null} onClose={() => { if (!busy) setAddFor(null); }} title="Add reviewers" size="lg">
        {addFor && (() => {
          const row = rows.find((x) => x.paper.dbId === addFor);
          return row && pool ? <AddReviewersModal key={addFor} paperLabel={`${showPaperId(row.paper.id)} · ${row.paper.title}`} candidates={candidatesFor(row)} poolEmails={poolList.map((x) => x.email)} acronym={conference.acronym} maxLoad={maxLoad} deadline={dueDefault} busy={busy} error={addError} onAdd={(picks, due) => void addReviewers(row, picks, due)} onClose={() => setAddFor(null)} /> : null;
        })()}
      </Dialog>
      {bulk === "auto" && pool && <AutoAssignModal rows={autoRows} all={loadSrc} scope="selected" pool={poolList} maxLoad={maxLoad} defaultDeadline={dueDefault} busy={busy} onConfirm={(plan, due) => void bulkAuto(plan, due)} onClose={() => { if (!busy) setBulk(null); }} />}
      {(bulk === "replace" || bulk === "remove") && (bulk === "remove" || pool) && <ChangeReviewerModal mode={bulk} rows={changeRows} reviewers={poolList} limitFor={(rev, n) => limitOf(loadOf(rev, loadSrc), maxLoad, n)} defaultDeadline={dueDefault} busy={busy} error={bulkError} onApply={(pk) => void bulkChange(pk)} onClose={() => { if (!busy) setBulk(null); }} />}
      {bulk === "same" && pool && <AssignSameModal reviewers={poolList} submissionCount={assignRows.length} limitFor={(rev) => limitOf(loadOf(rev, loadSrc), maxLoad, assignRows.length)} defaultDeadline={dueDefault} busy={busy} error={bulkError} onAssign={(ids, due) => void bulkSame(ids, due)} onClose={() => { if (!busy) setBulk(null); }} />}
      {bulk === "decide" && <EditDecisionsModal types={data.decisionTypes} papers={decideRows.map((r) => ({ id: r.paper.id }))} currentTypeOf={(id) => { const r = decideRows.find((x) => x.paper.id === id); return r ? (typeOf(r)?.id ?? null) : null; }} settingsHref={`/chair/${slug}/settings/decision`} busy={busy} error={bulkError} onApply={(t) => void bulkDecide(t)} onClose={() => { if (!busy) setBulk(null); }} />}
      {reportFor && <ScreeningReportModal paper={reportFor} n={reportFor.versions} criteria={data.criteria} screening={data.screening} onClose={() => setReportFor(null)} />}
      <FlowToast toast={toast} onClose={closeToast} />
    </ConferenceShell>
  );
}
