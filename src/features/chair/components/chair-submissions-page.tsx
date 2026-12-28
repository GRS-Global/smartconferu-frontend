"use client";

import { ListScrollEnd } from "@/components/ui/scroll-paging";
import { useDebounced } from "@/lib/use-debounced";
import { useRangeSelect } from "@/lib/use-range-select";
import { AlertTriangle, Check, ChevronDown, ChevronsUpDown, ChevronUp, Clock, Download, Eye, FileText, Layers, Loader2, Mail, Pencil, PlusCircle, ShieldCheck, Tag, Ticket, Trash2, X, XCircle, type LucideIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { Dialog } from "@/components/ui/dialog";
import { monogram } from "@/features/author/format";
import { ConferenceStatusPill, PageHero } from "@/features/workspace/components/hero";
import { ConferenceShell } from "@/features/workspace/components/conference-shell";
import { workspaceGate } from "@/features/workspace/components/workspace-gate";
import { getChairService } from "@/services/chair";
import { paperPaymentLabel, attendanceLabel, type ChairPaper, type DecisionType, type PaperQuery, type PaperSortKey, type PoolReviewer, type ScreeningFile } from "@/types/chair";
import type { Screening } from "../stage";
import { useChairConference } from "../use-chair-conference";
import { useReviewerPool } from "../use-reviewer-pool";
import { usePagedPapers } from "../use-paged-papers";
import { AGE_OPTIONS, COLUMNS, TITLE_MIN_REM, columnRem, REGISTRATION_COLUMNS, REVIEW_PROGRESS_OPTIONS, SCORE_BAND_OPTIONS, decisionOf, presenterOf, readColumns, readViews, statusOf, writeColumns, writeViews, type SavedView } from "../submission-columns";
import { ColumnsPanel } from "./submissions-columns-panel";
import { AssignReviewersDialog, ContactDialog, EditDecisionsDialog, EditTrackDialog } from "./submissions-bulk-dialogs";
import { chairPaperHref } from "@/lib/routes";
import { papersZipName, paperFileName, saveAs, zipPapers, type PaperToZip } from "@/lib/paper-files";
import { showPaperId } from "@/lib/paper-id";

/* The chair's Submissions page (the prototype's ChairSubmissionsPage + SubmissionsListPanel, chair role): the stage cards (which are
   also the filter), saved views, the Columns picker, the list of submitted papers with a search box or a dropdown under the column
   titles that have one and a sort arrow on ID, Submitted on, Last update, Review progress and Average score, row selection with the
   bulk bar (Contact, Assign reviewers, Edit decisions, Edit track, Delete) and a delete icon on every row. Not offered: "Add to
   sessions" (the database holds no programme sessions). Opening a paper goes to the paper's chair page. */

const CARD = { border: "1px solid var(--border)", boxShadow: "var(--shadow-card)" } as const;
type QuickKey = "all" | "initial" | "plagiarism" | "review" | "decision" | "registration" | "withdrawn";
const STAT_CARDS: Array<{ key: QuickKey; label: string; icon: LucideIcon; color: string }> = [
  { key: "all", label: "Submitted", icon: FileText, color: "var(--navy)" },
  { key: "initial", label: "Initial check", icon: ShieldCheck, color: "var(--primary)" },
  { key: "plagiarism", label: "Plagiarism check", icon: ShieldCheck, color: "#0369A1" },
  { key: "review", label: "Review", icon: Clock, color: "var(--warning-ink)" },
  { key: "decision", label: "Rejected / Revision", icon: Check, color: "#7C3AED" },
  { key: "registration", label: "Registration", icon: Ticket, color: "var(--success-ink)" },
  { key: "withdrawn", label: "Withdrawn", icon: XCircle, color: "var(--danger-ink)" },
];

const DATE_MIN_YEAR = 2000;
const DATE_MAX_YEAR = 2100;
const SORT_FIRST_DIR: Record<string, "asc" | "desc"> = { id: "asc", updatedAt: "desc", reviewProgress: "desc", avgScore: "desc" };
const SORT_KEYS = ["id", "submittedAt", "updatedAt", "reviewProgress", "avgScore"];
/** The dropdown columns whose options (with counts) the server answers. */
const SERVER_OPTION_KEYS = ["track", "type", "status", "decision", "payment", "attendance", "presenter"];
const FCTL = "h-7 w-full rounded-md border-[1.5px] border-line bg-white text-[0.6875rem] normal-case tracking-normal outline-none focus:border-primary";
type Opt = [string, string, boolean?];
const ymd = (d: Date) => d.toISOString().slice(0, 10);
/** One CSV cell. A value an author typed that starts like a formula (=, +, -, @) gets a leading ' so Excel shows it as text. */
const FORMULA_START = /^[=+\-@\t\r]/;
const csvCell = (v: unknown) => { const s = String(v ?? ""); return `"${(FORMULA_START.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`; };
const BOM = String.fromCharCode(0xfeff);
const CRLF = String.fromCharCode(13, 10);
/** The registration counts above the list on the Registration stage; each one is also a filter. */
const REG_CHIPS: Array<{ key: "payment" | "attendance"; value: string }> = [
  { key: "payment", value: "Paid" }, { key: "payment", value: "Waived" }, { key: "payment", value: "Not paid" },
  { key: "attendance", value: "Physical" }, { key: "attendance", value: "Virtual" }, { key: "attendance", value: "Not known" },
];

export function ChairSubmissionsPage({ slug }: { slug: string }) {
  const { state, retry, reload } = useChairConference(slug, { lite: true, info: true });
  const { pool, ensure: ensurePool } = useReviewerPool(slug, false);
  const router = useRouter();
  const range = useRangeSelect();
  const [quick, setQuick] = useState<QuickKey>("all");
  const [colFilters, setColFilters] = useState<Record<string, string>>({}); // column key → what the filter under its title is set to
  const [sort, setSort] = useState<{ key: string | null; dir: "asc" | "desc" }>({ key: null, dir: "asc" });
  const [dateFrom, setDateFrom] = useState(""); // "Submitted between": both are yyyy-mm-dd from the date boxes, empty = no limit
  const [dateTo, setDateTo] = useState("");
  const dateToRef = useRef<HTMLInputElement>(null);
  // Picking the "from" day opens the "to" calendar at once (only when "to" is still empty, and not while a year is still being typed).
  const pickFrom = (v: string) => {
    setDateFrom(v);
    // Opened a moment later, after the "to" box has been redrawn with its new earliest day (min), so the calendar greys out the days before "from".
    if (v && !dateTo && Number(v.slice(0, 4)) >= 1000) setTimeout(() => { try { dateToRef.current?.focus(); dateToRef.current?.showPicker(); } catch { /* the browser has no date calendar to open */ } }, 60);
  };
  // The papers ticked (by database id) with their upload lists: kept whole because the list is read a page at a time, so a ticked paper may not be on screen.
  const [selection, setSelection] = useState<Record<string, { paper: ChairPaper; files: ScreeningFile[] }>>({});
  const selected = Object.keys(selection);
  const selectedPapers = Object.values(selection).map((x) => x.paper);
  const [selecting, setSelecting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [visibleKeys, setVisibleKeys] = useState<string[]>(() => readColumns(slug));
  const [showColumns, setShowColumns] = useState(false);
  const [views, setViews] = useState<SavedView[]>(() => readViews(slug));
  const [activeViewId, setActiveViewId] = useState<string | null>(null);
  const [bulk, setBulk] = useState<"contact" | "assign" | "decisions" | "track" | null>(null);
  // The committee is read when a dialog that picks reviewers or tracks opens.
  useEffect(() => { if (bulk === "assign" || bulk === "track") ensurePool(); }, [bulk, ensurePool]);
  const [confirmDelete, setConfirmDelete] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const [zip, setZip] = useState<{ busy: boolean; note: string }>({ busy: false, note: "" });

  /* The list is read from the server a page at a time: the stage, the column filters, the dates and the sort are its query. */
  const badDay = (v: string) => Boolean(v) && (Number(v.slice(0, 4)) < DATE_MIN_YEAR || Number(v.slice(0, 4)) > DATE_MAX_YEAR);
  const outOfYears = badDay;
  // While a typed day is still wrong (year outside 2000-2100, or "to" before "from") the range is not applied; the box is put right when it loses focus.
  const rangeError = badDay(dateFrom) || badDay(dateTo) || Boolean(dateFrom && dateTo && dateTo < dateFrom);
  const rawQuery: PaperQuery = { stage: quick, sort: sort.key as PaperSortKey | null, dir: sort.dir, filters: colFilters, from: rangeError ? "" : dateFrom, to: rangeError ? "" : dateTo };
  const query = useDebounced(rawQuery, 300);
  const showReviewers = visibleKeys.includes("reviewers");
  const paged = usePagedPapers(slug, query, { board: showReviewers, enabled: state.status === "ready" });
  // A ticked paper is read again when the list is: its row in the selection follows.
  useEffect(() => {
    setSelection((cur) => {
      let changed = false;
      const next = { ...cur };
      for (const p of paged.papers) if (next[p.dbId] && next[p.dbId].paper !== p) { next[p.dbId] = { paper: p, files: paged.files[p.id] ?? next[p.dbId].files }; changed = true; }
      return changed ? next : cur;
    });
  }, [paged.papers, paged.files]);

  const gate = workspaceGate(state, retry, { title: "Submissions", loadingLabel: "Loading the submissions", missingTitle: "We couldn't find that conference.", missingText: "It doesn't exist, or you are not a chair of it. Pick one from My Conferences.", errorTitle: "Couldn't load the submissions." });
  if (gate || state.status !== "ready") return gate;
  const { conference, roles, others, data, info } = state;
  const screening: Screening = data.screening;
  const ctx = { data, screening, board: paged.board };
  const facets = paged.facets;
  // On the Registration stage the payment, attendance and presenter columns are always shown.
  const shownKeys = quick === "registration" ? [...visibleKeys, ...REGISTRATION_COLUMNS.filter((k) => !visibleKeys.includes(k))] : visibleKeys;
  const shownColumns = shownKeys.map((k) => COLUMNS.find((c) => c.key === k)).filter((c): c is (typeof COLUMNS)[number] => Boolean(c));

  /* The filters under the column titles: a search box (id, title) or a dropdown that lists what the stage's papers hold (the server counts them). */
  const fixedOptions: Record<string, Array<[string, string]>> = { submittedAt: AGE_OPTIONS, updatedAt: AGE_OPTIONS, reviewProgress: REVIEW_PROGRESS_OPTIONS, avgScore: SCORE_BAND_OPTIONS };
  const selectLabels: Record<string, string> = { track: "Track", type: "Presentation type", status: "Status", submittedAt: "Submitted on", updatedAt: "Last update", reviewProgress: "Review progress", avgScore: "Average score", decision: "Decision", payment: "Payment", attendance: "Attending", presenter: "Presenter" };
  const optionsOf = (key: string): Opt[] | null => {
    if (fixedOptions[key]) return fixedOptions[key];
    if (!SERVER_OPTION_KEYS.includes(key)) return null;
    const counts = new Map((facets?.options[key] ?? []).map((o) => [o.value, o.count] as const));
    const current = colFilters[key];
    if (current && current !== "all" && !counts.has(current)) counts.set(current, 0);
    return [["all", `All (${facets?.stages[quick] ?? 0})`], ...[...counts.entries()].sort((x, y) => x[0].localeCompare(y[0])).map(([v, n]): Opt => [v, `${v} (${n})`, n === 0 && current !== v])];
  };
  // A day that can't be used is put right when the box loses focus: a year outside 2000-2100 moves to the nearest, "to" before "from" becomes "from", "from" after "to" becomes "to".
  const clampYear = (v: string) => (v && Number(v.slice(0, 4)) < DATE_MIN_YEAR ? `${DATE_MIN_YEAR}-01-01` : v && Number(v.slice(0, 4)) > DATE_MAX_YEAR ? `${DATE_MAX_YEAR}-12-31` : v);
  // They work on the box's own value (not the state of this render): "from" loses focus the moment "to" opens, with its new day not yet in this render's state.
  const settleFrom = (raw: string) => { const v = clampYear(raw); setDateFrom(v && dateTo && v > dateTo ? dateTo : v); };
  const settleTo = (raw: string) => { const v = clampYear(raw); setDateTo(v && dateFrom && v < dateFrom ? dateFrom : v); };
  const filtersOn = Object.values(colFilters).some((v) => v && v !== "all" && v.trim()) || Boolean(dateFrom || dateTo);
  // The papers read so far (the server has filtered and sorted them: withdrawn papers last).
  const filtered = paged.papers;
  const toggleSort = (key: string) => setSort((cur) => (cur.key === key ? { key, dir: cur.dir === "asc" ? "desc" : "asc" } : { key, dir: SORT_FIRST_DIR[key] ?? "asc" }));
  const setFilter = (key: string, v: string) => setColFilters((f) => ({ ...f, [key]: v }));

  const entryOf = (p: ChairPaper) => ({ paper: p, files: paged.files[p.id] ?? [] });
  const allSelected = filtered.length > 0 && filtered.every((p) => p.dbId in selection);
  const toggleAll = () => setSelection((cur) => { const next = { ...cur }; for (const p of filtered) { if (allSelected) delete next[p.dbId]; else next[p.dbId] = entryOf(p); } return next; });
  const pick = range({ ids: filtered.map((p) => p.dbId), isSelected: (id) => id in selection, setMany: (ids, on) => setSelection((cur) => { const next = { ...cur }; for (const id of ids) { if (!on) { delete next[id]; continue; } const p = filtered.find((x) => x.dbId === id); if (p) next[id] = entryOf(p); } return next; }) });
  /** Every paper that matches the query, read 100 at a time (select all, export). */
  const readMatching = async () => {
    const svc = await getChairService();
    const out: Array<{ paper: ChairPaper; files: ScreeningFile[] }> = [];
    for (let offset = 0; ; offset += 100) {
      const r = await svc.loadPaperPage!(slug, query, { offset, limit: 100 });
      for (const p of r.papers) out.push({ paper: p, files: r.files[p.id] ?? [] });
      if (r.papers.length === 0 || offset + 100 >= r.total) return out;
    }
  };
  const selectAllMatching = async () => {
    setSelecting(true);
    try { const all = await readMatching(); setSelection((cur) => ({ ...cur, ...Object.fromEntries(all.map((x) => [x.paper.dbId, x])) })); }
    catch (e) { setActionError(e instanceof Error ? e.message : "Couldn't select the papers."); }
    setSelecting(false);
  };

  const applyColumns = (keys: string[]) => { setVisibleKeys(keys); writeColumns(slug, keys); setShowColumns(false); setActiveViewId(null); };
  const addView = (name: string, keys: string[]) => {
    const view: SavedView = { id: `view-${Date.now()}`, name, columns: keys, filter: quick };
    const next = [...views, view];
    setViews(next); writeViews(slug, next); applyColumns(keys); setActiveViewId(view.id);
  };
  const openView = (v: SavedView) => { setVisibleKeys(v.columns); writeColumns(slug, v.columns); setQuick((STAT_CARDS.some((s) => s.key === v.filter) ? v.filter : "all") as QuickKey); setActiveViewId(v.id); };
  const removeView = (id: string) => { const next = views.filter((v) => v.id !== id); setViews(next); writeViews(slug, next); if (activeViewId === id) setActiveViewId(null); };

  const run = async (work: () => Promise<void>, done: () => void) => {
    setBusy(true); setActionError("");
    try { await work(); done(); reload(); paged.reload(); } catch (e) { setActionError(e instanceof Error ? e.message : "That didn't work."); }
    setBusy(false);
  };
  const performDelete = (ids: string[]) => run(async () => { await (await getChairService()).deleteSubmissions(ids); }, () => { setSelection((cur) => { const next = { ...cur }; ids.forEach((id) => delete next[id]); return next; }); setConfirmDelete(null); });
  const closeBulk = () => { setBulk(null); setActionError(""); };
  const bulkAssign = (reviewers: PoolReviewer[], due: string) => run(async () => { const svc = await getChairService(); const notes: string[] = []; for (const r of reviewers) { const given = await svc.assignPapers(r, selectedPapers.map((p) => p.dbId), due, { conference: slug }); const refused = [...new Set((given.skipped ?? []).map((x) => x.reason))].slice(0, 2); if (refused.length) notes.push(`${r.name}: ${given.skipped!.length} of ${selectedPapers.length} papers not assigned. ${refused.join(" ")}`); if (given.mailProblem) notes.push(given.mailProblem); } if (notes.length) { reload(); paged.reload(); throw new Error(`Done for the rest. ${notes.join(" ")}`); } }, closeBulk);
  const bulkDecision = (type: DecisionType) => run(async () => { const svc = await getChairService(); for (const p of selectedPapers) await svc.recordDecision(p.dbId, type.id, ""); }, closeBulk);
  const bulkTrack = (track: string) => run(async () => { await (await getChairService()).setSubmissionTrack(selectedPapers.map((p) => p.dbId), track); }, closeBulk);

  const th = (key: string, label: string) => {
    const sortable = SORT_KEYS.includes(key);
    const on = sortable && sort.key === key;
    const Icon = on ? (sort.dir === "asc" ? ChevronUp : ChevronDown) : ChevronsUpDown;
    const options = optionsOf(key);
    let filter: ReactNode = <div className="h-7" />;
    if (key === "id" || key === "title") {
      const ph = key === "id" ? "Search ID" : "Search title or author";
      filter = <input value={colFilters[key] ?? ""} onChange={(e) => setFilter(key, e.target.value)} placeholder={ph} aria-label={key === "id" ? "Search ID" : "Search title, author or keyword"} className={`${FCTL} px-2 font-medium placeholder:font-normal placeholder:text-slate-400`} />;
    } else if (options) {
      const cur = colFilters[key] || "all";
      filter = (
        <select value={cur} onChange={(e) => setFilter(key, e.target.value)} aria-label={selectLabels[key]} style={{ color: cur === "all" ? "var(--ink-faint)" : "var(--primary)" }} className={`${FCTL} cursor-pointer px-1.5 font-semibold`}>
          {options.map(([k, l, off]) => <option key={k} value={k} disabled={off}>{l}</option>)}
        </select>
      );
    }
    return (
      <th key={key} scope="col" aria-sort={sortable ? (on ? (sort.dir === "asc" ? "ascending" : "descending") : "none") : undefined} style={{ color: "var(--ink-muted)", width: key === "title" ? "100%" : `${columnRem(key)}rem` }} className="px-2.5 pb-2.5 pt-3 text-left align-bottom sm:py-2">
        <div className="mb-1.5 flex items-center gap-1 leading-tight sm:mb-1 text-[0.6563rem] font-bold uppercase tracking-wider">
          {sortable ? <button type="button" onClick={() => toggleSort(key)} className={`inline-flex items-center gap-1 text-left font-bold uppercase tracking-wider hover:text-navy ${on ? "text-navy" : ""}`}>{label} <Icon size="0.75rem" aria-hidden="true" style={{ opacity: on ? 1 : 0.4 }} /></button> : label}
        </div>
        {filter}
      </th>
    );
  };
  const clearAll = () => { setColFilters({}); setQuick("all"); setDateFrom(""); setDateTo(""); };
  /* The ticked papers' files: one paper is saved as it is, several as one ZIP. Each is the paper's latest version, named "<conference>_Paper_<number>" (lib/paper-files.ts);
     a paper without a file yet is left out and said so. */
  const downloadPapers = async () => {
    setZip({ busy: true, note: "" });
    try {
      const service = await getChairService();
      const items: PaperToZip[] = [];
      let without = 0;
      for (const { paper: p, files: list } of Object.values(selection)) {
        const last = list[list.length - 1];
        if (!last?.storagePath) { without++; continue; }
        items.push({ paperId: p.id, version: last.n, originalName: last.name, storagePath: last.storagePath });
      }
      if (items.length === 0) { setZip({ busy: false, note: "None of the selected papers has a file yet." }); return; }
      const name = conference.acronym || conference.name;
      const read = async (path: string) => (await fetch(await service.fileUrl(path))).blob();
      let done = items.length;
      let failed: string[] = [];
      if (items.length === 1) {
        try { saveAs(await read(items[0].storagePath), paperFileName(name, items[0].paperId, items[0].version, items[0].originalName)); } catch { done = 0; failed = [items[0].paperId]; }
      } else {
        const made = await zipPapers(name, items, read);
        failed = made.failed;
        done = items.length - failed.length;
        if (done > 0) saveAs(made.zip, papersZipName(name));
      }
      const parts = [done > 0 ? `${done} paper${done === 1 ? "" : "s"} downloaded` : "Nothing could be downloaded", without ? `${without} without a file` : "", failed.length ? `couldn't read ${failed.join(", ")}` : ""].filter(Boolean);
      setZip({ busy: false, note: parts.join(" · ") });
    } catch (err) {
      setZip({ busy: false, note: err instanceof Error ? err.message : "Couldn't download the papers." });
    }
  };
  /* The list as it is filtered now (or the ticked papers) as a CSV file: who paid and who comes, for the registration desk. */
  const exportCsv = async () => {
    setExporting(true);
    let rows: ChairPaper[];
    try { rows = selected.length ? selectedPapers : (await readMatching()).map((x) => x.paper); }
    catch (e) { setActionError(e instanceof Error ? e.message : "Couldn't read the papers."); setExporting(false); return; }
    const header = ["Paper ID", "Title", "Track", "Presentation type", "Status", "Decision", "Payment", "Attending", "Presenter", "Presenter email", "Corresponding author", "Corresponding email", "All authors", "Payment note"];
    const body = rows.map((p) => {
      const r = p.registration;
      const corr = p.authors.find((a) => a.corresponding) ?? p.authors[0];
      return [p.id, p.title, p.track, p.presentationType, statusOf(p, data).label, decisionOf(p, data)?.label ?? "Pending", r ? paperPaymentLabel(r) : "", r ? attendanceLabel(r.attendance) : "", r ? presenterOf(p) : "", r?.presenterEmail ?? "", corr?.name ?? "", corr?.email ?? "", p.authors.map((a) => a.name).join("; "), r?.note ?? ""];
    });
    // The BOM lets Excel read names with accents correctly.
    const csv = BOM + [header, ...body].map((row) => row.map(csvCell).join(",")).join(CRLF);
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
    const a = document.createElement("a");
    a.href = url; a.download = `${(conference.acronym || "submissions").replace(/[^\w-]+/g, "-")}-${quick === "registration" ? "registrations" : "submissions"}-${ymd(new Date())}.csv`;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setExporting(false);
  };
  const regTotal = Object.values(facets?.registration.payment ?? {}).reduce((a, b) => a + b, 0);
  const regCount = (key: "payment" | "attendance", value: string) => facets?.registration[key][value] ?? 0;
  const emptyHint = paged.all === 0 ? `No papers have been submitted to ${conference.acronym} yet.` : "No submissions match your filters.";
  const bulkBtn = "flex items-center gap-1.5 text-xs font-semibold text-navy hover:underline";
  const due0 = info?.reviewDeadline || ymd(new Date(Date.now() + 28 * 86400000));
  const tracksList = pool?.tracks.length ? pool.tracks : ["General Track"];

  return (
    <ConferenceShell role="chair" conference={conference} roles={roles} others={others} active="submissions/list" screening={screening}>
      <PageHeader title="Submissions" breadcrumbs={[{ label: "My Conferences", href: "/dashboard" }, { label: conference.acronym }]} />
      <div className="p-8 sm:pt-4">
        <div className="mb-6 sm:mb-4">
          <PageHero
            label="Conference"
            tile={monogram(conference.acronym)}
            title={conference.acronym}
            badge={<ConferenceStatusPill conference={conference} />}
            subtitle={conference.name}
            actions={<Link href={`/chair/${encodeURIComponent(conference.id)}/submit-behalf`} className="inline-flex h-12 items-center gap-2 rounded-xl bg-primary px-5 text-[0.875rem] font-bold text-white transition-shadow sm:h-10 sm:px-4 sm:text-[0.8125rem] hover:shadow-[0_0_24px_rgba(124,58,237,0.35)]"><PlusCircle size="0.9375rem" aria-hidden="true" /> Submit on behalf of an author</Link>}
          />
        </div>

        {/* The cards fit the room beside the menu (a container query), not the window: one row of seven from 840px, and from 1260px the label moves
            next to the icon, under the number. Phones keep the tall cards. */}
        <div className="@container mb-6 sm:mb-3">
          <div role="group" aria-label="Filter by stage" className="grid grid-cols-2 gap-4 sm:grid-cols-4 sm:gap-3 @min-[840px]:grid-cols-7 @min-[840px]:gap-x-2 @min-[920px]:gap-x-3">
            {STAT_CARDS.map((st) => {
              const Icon = st.icon;
              const value = facets?.stages[st.key] ?? 0;
              const on = quick === st.key && !activeViewId;
              return (
                <button key={st.key} type="button" aria-pressed={on} onClick={() => { setQuick(on && st.key !== "all" ? "all" : st.key); setActiveViewId(null); }} title={on && st.key !== "all" ? "Click again to show every paper" : `Show ${st.label.toLowerCase()}`}
                  style={{ border: on ? "1.5px solid var(--primary)" : "1px solid var(--border)", boxShadow: on ? "0 0 0 3px var(--primary-soft)" : "var(--shadow-card)", background: on ? "var(--primary-soft)" : "#FFFFFF" }}
                  className="cursor-pointer rounded-2xl p-5 text-left transition-all hover:-translate-y-0.5 hover:border-primary sm:grid sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center sm:gap-x-2 sm:rounded-xl sm:px-2.5 sm:py-2 @min-[1260px]:gap-x-3 @min-[1260px]:px-3.5">
                  <span aria-hidden="true" style={{ background: `${st.color}18`, color: st.color }} className="mb-3 flex h-9 w-9 items-center justify-center rounded-lg sm:mb-0 sm:h-7 sm:w-7 @min-[1260px]:row-span-2 @min-[1260px]:h-9 @min-[1260px]:w-9"><Icon size="1.0625rem" strokeWidth={2.2} /></span>
                  <div className="text-2xl font-bold text-navy sm:text-xl sm:leading-6"><AnimatedNumber value={value} /></div>
                  <div style={{ color: on ? "var(--primary)" : "var(--ink-muted)" }} className="mt-0.5 text-xs font-medium sm:col-span-2 @min-[1260px]:col-span-1 @min-[1260px]:mt-0">{st.label}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* saved views */}
        {views.length > 0 && (
          <div className="mb-3 flex flex-wrap items-center gap-2">
            {views.map((v) => {
              const active = activeViewId === v.id;
              return (
                <span key={v.id} style={{ background: active ? "var(--primary)" : "var(--primary-soft)", color: active ? "#FFFFFF" : "var(--primary)", border: `1px solid ${active ? "var(--primary)" : "var(--primary-soft-border)"}` }} className="flex items-center gap-1.5 rounded-full py-1.5 pl-3.5 pr-2 text-xs font-bold">
                  <button type="button" onClick={() => openView(v)}>{v.name}</button>
                  <button type="button" onClick={() => removeView(v.id)} aria-label={`Delete view ${v.name}`} className="opacity-60 transition-opacity hover:opacity-100"><X size="0.75rem" aria-hidden="true" /></button>
                </span>
              );
            })}
          </div>
        )}

        {/* Registration stage: who paid and how they attend; each count filters the list */}
        {quick === "registration" && !activeViewId && regTotal > 0 && (
          <div role="group" aria-label="Filter by payment and attendance" className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-line bg-white px-4 py-3 sm:mb-3 sm:py-2">
            <span className="mr-1 text-[0.6875rem] font-extrabold uppercase tracking-wider text-ink-faint">Payment</span>
            {REG_CHIPS.map((c, i) => {
              const on = colFilters[c.key] === c.value;
              return (
                <span key={`${c.key}-${c.value}`} className="contents">
                  {i === 3 && <span className="ml-3 mr-1 text-[0.6875rem] font-extrabold uppercase tracking-wider text-ink-faint">Attending</span>}
                  <button type="button" aria-pressed={on} onClick={() => setFilter(c.key, on ? "all" : c.value)}
                    style={{ background: on ? "var(--primary)" : "var(--canvas)", color: on ? "#FFFFFF" : "var(--ink-soft)", border: `1px solid ${on ? "var(--primary)" : "var(--border)"}` }}
                    className="rounded-full px-3 py-1 text-xs font-bold transition-colors">{c.value} <span style={{ opacity: 0.75 }}>{regCount(c.key, c.value)}</span></button>
                </span>
              );
            })}
          </div>
        )}

        {/* what matches + columns */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 sm:mb-3">
          <div className="flex min-h-9 flex-wrap items-center gap-2.5">
            <span className="text-xs text-ink-muted"><b className="text-navy">{paged.total}</b> of {paged.all} paper{paged.all === 1 ? "" : "s"}{filtersOn || quick !== "all" ? " match" : ""}</span>
            <label className="flex items-center gap-1.5 text-xs font-semibold text-ink-soft">Submitted from
              <input type="date" value={dateFrom} onChange={(e) => pickFrom(e.target.value)} onBlur={(e) => settleFrom(e.target.value)} aria-label="Submitted from" min="2000-01-01" max={dateTo && !outOfYears(dateTo) ? dateTo : "2100-12-31"} className="h-8 rounded-lg border border-line bg-white px-2 text-xs text-navy" />
            </label>
            <label className="flex items-center gap-1.5 text-xs font-semibold text-ink-soft">to
              <input ref={dateToRef} type="date" value={dateTo} onBlur={(e) => settleTo(e.target.value)} min={dateFrom && !outOfYears(dateFrom) ? dateFrom : "2000-01-01"} onChange={(e) => setDateTo(e.target.value)} aria-label="Submitted to" max="2100-12-31" className="h-8 rounded-lg border border-line bg-white px-2 text-xs text-navy" />
            </label>
            {(filtersOn || quick !== "all") && <button type="button" onClick={clearAll} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-xs font-semibold text-ink-soft hover:text-primary"><X size="0.8125rem" aria-hidden="true" /> Clear filters</button>}
          </div>
          <div className="flex items-center gap-2 sm:ml-auto">
            <button type="button" onClick={() => void exportCsv()} disabled={filtered.length === 0 || exporting} title="Download the papers listed below (or the ticked ones) as a spreadsheet" className="flex items-center gap-1.5 rounded-lg border border-line bg-white px-3.5 py-2 text-xs font-bold text-ink-soft transition-colors hover:text-primary disabled:opacity-50"><Download size="0.8125rem" aria-hidden="true" /> Export{selected.length ? ` (${selected.length})` : " CSV"}</button>
            <div className="relative">
              <button type="button" onClick={() => setShowColumns((v) => !v)} aria-expanded={showColumns} style={{ background: showColumns ? "var(--primary)" : "#FFFFFF", color: showColumns ? "#FFFFFF" : "var(--ink-soft)", border: `1px solid ${showColumns ? "var(--primary)" : "var(--border)"}` }} className="flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors">
                <Layers size="0.8125rem" aria-hidden="true" /> Columns
                <span style={{ background: showColumns ? "rgba(255,255,255,0.22)" : "var(--muted)", color: showColumns ? "#FFFFFF" : "var(--ink-muted)" }} className="rounded px-1.5 py-0.5 text-[0.625rem]">{shownColumns.length}</span>
                {showColumns ? <ChevronUp size="0.8125rem" aria-hidden="true" /> : <ChevronDown size="0.8125rem" aria-hidden="true" />}
              </button>
              {showColumns && <ColumnsPanel visible={visibleKeys} onApply={applyColumns} onClose={() => setShowColumns(false)} onSaveView={addView} />}
            </div>
          </div>
        </div>

        {selected.length > 0 && (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary-soft-border bg-primary-soft px-4 py-3">
            <span className="shrink-0 text-sm font-semibold text-navy">{selected.length} selected{paged.total > selected.length && paged.hasMore ? <> · <button type="button" onClick={() => void selectAllMatching()} disabled={selecting} className="font-semibold text-primary hover:underline disabled:opacity-60">{selecting ? "Selecting…" : `Select all ${paged.total.toLocaleString("en-US")}`}</button></> : null}</span>
            <div className="flex flex-wrap items-center gap-4">
              <button type="button" onClick={() => setBulk("contact")} className={bulkBtn}><Mail size="0.8125rem" aria-hidden="true" /> Contact</button>
              <button type="button" onClick={() => { setActionError(""); setBulk("assign"); }} className={bulkBtn}><Eye size="0.8125rem" aria-hidden="true" /> Assign reviewers</button>
              <button type="button" onClick={() => { setActionError(""); setBulk("decisions"); }} className={bulkBtn}><Pencil size="0.8125rem" aria-hidden="true" /> Edit decisions</button>
              <button type="button" onClick={() => { setActionError(""); setBulk("track"); }} className={bulkBtn}><Tag size="0.8125rem" aria-hidden="true" /> Edit track</button>
              <button type="button" onClick={() => void downloadPapers()} disabled={zip.busy} title={selected.length > 1 ? "Download the ticked papers as one ZIP" : "Download the ticked paper"} className={`${bulkBtn} disabled:cursor-wait disabled:opacity-60`}><Download size="0.8125rem" aria-hidden="true" /> {zip.busy ? "Preparing…" : selected.length > 1 ? "Download ZIP" : "Download paper"}</button>
              {zip.note && <span role="status" className="text-xs font-semibold text-ink-muted">{zip.note}</span>}
              <button type="button" onClick={() => { setActionError(""); setConfirmDelete([...selected]); }} className="flex items-center gap-1.5 text-xs font-semibold text-danger-ink hover:underline"><Trash2 size="0.8125rem" aria-hidden="true" /> Delete</button>
              <button type="button" onClick={() => setSelection({})} className="text-xs font-semibold text-ink-muted hover:underline">Clear</button>
            </div>
          </div>
        )}

        <div style={{ ...CARD, opacity: paged.loading && filtered.length > 0 ? 0.55 : 1, transition: "opacity 150ms" }} aria-busy={paged.loading} className="relative overflow-hidden rounded-2xl bg-white">
          {paged.loading && filtered.length > 0 && <div role="status" className="absolute inset-x-0 top-3 z-10 flex justify-center"><span className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-primary shadow-md"><Loader2 size="0.875rem" className="animate-spin" aria-hidden="true" /> Updating…</span></div>}
          <div className="overflow-x-auto">
            <table style={{ minWidth: `${2.25 + 2.5 + shownColumns.reduce((n, c) => n + (c.key === "title" ? TITLE_MIN_REM : columnRem(c.key)), 0)}rem` }} className="ui-table w-full table-fixed text-sm">
              <thead>
                <tr style={{ background: "#F8FAFC", borderBottom: "1px solid var(--border)" }}>
                  <th scope="col" className="w-9 pb-2.5 pl-4 pr-1 pt-3 text-left align-top sm:py-2">
                    <input type="checkbox" checked={allSelected} onChange={toggleAll} aria-label="Select all submissions" style={{ accentColor: "var(--primary)" }} className="h-4 w-4 cursor-pointer rounded" />
                  </th>
                  {shownColumns.map((c) => th(c.key, c.label))}
                  <th scope="col" className="w-10" />
                </tr>
              </thead>
              <tbody>
                {filtered.map((p, i) => {
                  const checked = p.dbId in selection;
                  return (
                    <tr key={p.dbId} {...pick.row(p.dbId)} onClick={() => router.push(chairPaperHref(slug, p.id))} style={{ background: checked ? "var(--primary-soft)" : undefined, borderBottom: i < filtered.length - 1 ? "1px solid var(--muted)" : "none" }} className="cursor-pointer transition-colors">
                      <td onClick={(e) => e.stopPropagation()} className="py-3.5 pl-4 pr-1 align-top sm:py-2.5">
                        <input type="checkbox" checked={checked} {...pick.box(p.dbId)} aria-label={`Select submission ${showPaperId(p.id)}`} style={{ accentColor: "var(--primary)" }} className="mt-0.5 h-4 w-4 cursor-pointer rounded" />
                      </td>
                      {shownColumns.map((c) => <td key={c.key} className="px-3 py-3.5 align-top sm:py-2.5">{c.render(p, ctx)}</td>)}
                      <td onClick={(e) => e.stopPropagation()} className="px-3 py-3.5 text-right align-top sm:py-2.5">
                        <button type="button" onClick={() => { setActionError(""); setConfirmDelete([p.dbId]); }} aria-label={`Delete submission ${showPaperId(p.id)}`} className="text-ink-faint transition-colors hover:text-danger-ink"><Trash2 size="0.9375rem" aria-hidden="true" /></button>
                      </td>
                    </tr>
                  );
                })}
                <ListScrollEnd paging={{ shown: filtered.length, total: paged.total, hasMore: paged.hasMore, more: paged.more, busy: paged.loadingMore }} noun="submissions" colSpan={shownColumns.length + 2} />
              </tbody>
            </table>
          </div>
          {paged.error && <p role="alert" className="px-6 py-4 text-sm font-semibold text-danger-ink">{paged.error} <button type="button" onClick={paged.reload} className="underline">Try again</button></p>}
          {paged.loading && filtered.length === 0 && <p role="status" className="py-14 text-center text-sm text-ink-faint"><span className="inline-flex items-center gap-2"><Loader2 size="1rem" className="animate-spin" aria-hidden="true" /> Loading the submissions…</span></p>}
          {!paged.loading && !paged.error && filtered.length === 0 && (
            <div className="py-14 text-center">
              <FileText size="1.75rem" aria-hidden="true" className="mx-auto mb-2 text-line-strong" />
              <p className="text-sm text-ink-faint">{emptyHint}</p>
            </div>
          )}
        </div>
      </div>

      {bulk === "contact" && <ContactDialog open papers={selectedPapers} onClose={closeBulk} />}
      {bulk === "assign" && pool && <AssignReviewersDialog open count={selected.length} reviewers={(pool?.reviewers ?? []).filter((r) => r.status !== "declined")} defaultDue={due0} busy={busy} error={actionError} onAssign={(r, d) => { void bulkAssign(r, d); }} onClose={closeBulk} />}
      {bulk === "decisions" && <EditDecisionsDialog open papers={selectedPapers} types={data.decisionTypes} busy={busy} error={actionError} onApply={(t) => { void bulkDecision(t); }} onClose={closeBulk} />}
      {bulk === "track" && pool && <EditTrackDialog open count={selected.length} tracks={tracksList} busy={busy} error={actionError} onApply={(t) => { void bulkTrack(t); }} onClose={closeBulk} />}

      <Dialog open={confirmDelete !== null} onClose={() => { if (!busy) setConfirmDelete(null); }} title="Delete Submission(s)" size="sm">
        <div className="mb-5 flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-danger-soft"><AlertTriangle size="1.125rem" aria-hidden="true" className="text-danger-ink" /></div>
          <p className="text-sm leading-relaxed text-ink-soft">{(confirmDelete?.length ?? 0) === 1 ? "Are you sure you want to delete this submission? This cannot be undone." : `Are you sure you want to delete these ${confirmDelete?.length ?? 0} submissions? This cannot be undone.`}</p>
        </div>
        {actionError && confirmDelete && <p role="alert" className="mb-3 text-sm font-semibold text-danger-ink">{actionError}</p>}
        <div className="flex items-center justify-end gap-3">
          <button type="button" disabled={busy} onClick={() => setConfirmDelete(null)} className="rounded-lg border-[1.5px] border-line px-4 py-2 text-sm font-semibold text-ink-muted hover:bg-slate-50 disabled:opacity-50">Cancel</button>
          <button type="button" disabled={busy} onClick={() => { if (confirmDelete) void performDelete(confirmDelete); }} className="rounded-lg bg-danger px-4 py-2 text-sm font-semibold text-white hover:brightness-95 disabled:opacity-50">{busy ? "Deleting…" : "Delete"}</button>
        </div>
      </Dialog>
    </ConferenceShell>
  );
}
