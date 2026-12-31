"use client";

import { ListScrollEnd } from "@/components/ui/scroll-paging";
import { useDebounced } from "@/lib/use-debounced";
import { paperNo } from "@/lib/paper-id";
import { Check, Download, Layers, Search, X } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { ConferenceShell } from "@/features/workspace/components/conference-shell";
import { workspaceGate } from "@/features/workspace/components/workspace-gate";
import { useIdSort } from "@/lib/use-id-sort";
import { useRangeSelect } from "@/lib/use-range-select";
import type { ReviewerState } from "../peer-review";
import type { ReviewRow, ReviewRowsQuery } from "@/types/chair";
import { useChairConference } from "../use-chair-conference";
import { useReviewRows } from "../use-review-rows";
import { downloadReviews, loadAllReviewRows } from "../review-download";
import { IdSortLabel } from "./screening-ui";
import { ReviewFormPreview } from "./review-form-preview";
import { ReviewFormBuilder } from "./review-form-builder";
import { ReviewSettingsPanel } from "./review-settings-page";
import { getChairService } from "@/services/chair";
import { chairPaperHref } from "@/lib/routes";

/* Peer Review › Manage (the prototype's PeerReviewPage): the Form tab and the Reviews tab. Reviews lists every reviewer of every paper
   as a row — the review status, when it was last sent and one column per scored / chosen field of the review form — with search, a
   status and a reviewer filter, the column chooser, row selection and "Export Excel" (review-export.ts: one row per paper, in the layout the owner gave). The Form tab shows the form every reviewer fills in
   (read-only): changing the form and the review settings are Conference Settings pages, and the database keeps neither, so the
   prototype’s editor stays there until those pages are ported. */

const CARD = { border: "1px solid var(--border)", boxShadow: "var(--shadow-card)" } as const;
/** The prototype's review-status wording and colours for this table (PR_REVIEW_STATUS). */
const REVIEW_STATUS: Record<ReviewerState, { label: string; color: string; bg: string }> = {
  done: { label: "Submitted", color: "var(--success-ink)", bg: "var(--success-soft)" },
  active: { label: "Reviewing", color: "var(--primary)", bg: "var(--primary-soft)" },
  overdue: { label: "Overdue", color: "var(--danger-ink)", bg: "var(--danger-soft)" },
  waiting: { label: "Not accepted yet", color: "#B45309", bg: "var(--warning-soft)" },
  invite: { label: "Invitation pending", color: "#B45309", bg: "var(--warning-soft)" },
};
const dayLabel = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "");

export function PeerReviewManagePage({ slug }: { slug: string }) {
  const { state, retry, reload } = useChairConference(slug, { lite: true, setup: true, settings: true });
  const router = useRouter();
  const asked = useSearchParams().get("tab");
  const tab = asked === "reviews" ? "reviews" : "form";
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [reviewer, setReviewer] = useState("all");
  // "Review sent": the days between which the reviews were sent (either end can stay empty).
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [hidden, setHidden] = useState<string[]>([]);
  const [colsOpen, setColsOpen] = useState(false);
  // Form tab: its two sub-tabs (Form / Settings) and whether the form is being edited in place.
  const [sub, setSub] = useState<"form" | "settings">("form");
  const [editing, setEditing] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const idSort = useIdSort();
  const range = useRangeSelect();
  const [exporting, setExporting] = useState(false);
  const [exportNote, setExportNote] = useState<string | null>(null);
  // The reviews are read from the server a page (50 rows) at a time; a search waits a moment after typing.
  const reviewQuery = useDebounced<ReviewRowsQuery>({ search, status, reviewer, dir: idSort.dir, from, to }, 300);
  const paged = useReviewRows(slug, reviewQuery, state.status === "ready" && tab === "reviews");
  // A paper to try the form on (the Form tab's "try it" link).
  const [tryLabel, setTryLabel] = useState<string | null>(null);
  const ready0 = state.status === "ready";
  useEffect(() => {
    if (!ready0) return;
    let current = true;
    getChairService()
      .then((svc) => svc.loadPaperPage!(slug, { stage: "all", sort: null, dir: "asc", filters: {}, from: "", to: "" }, { offset: 0, limit: 1 }))
      .then((res) => { if (current) setTryLabel(res.papers[0]?.id ?? null); })
      .catch(() => undefined);
    return () => { current = false; };
  }, [slug, ready0]);

  const gate = workspaceGate(state, retry, { title: "Peer Review", loadingLabel: "Loading peer review", missingTitle: "We couldn't find that conference.", missingText: "It doesn't exist, or you are not a chair of it. Pick one from My Conferences.", errorTitle: "Couldn't load peer review." });
  if (gate || state.status !== "ready" || !state.setup) return gate;
  const { conference, roles, others, data, setup } = state;
  const COLUMN_FIELDS = setup.form.flatMap((s) => s.fields).filter((f) => f.type !== "long_text");
  const e = encodeURIComponent(conference.id);
  const visible = COLUMN_FIELDS.filter((f) => !hidden.includes(f.id));

  const rows = paged.rows;
  const names = paged.reviewers;
  const filtered = rows;
  const pick = range({ ids: filtered.map((r) => r.key), isSelected: (k) => selected.includes(k), setMany: (ids, on) => setSelected((l) => (on ? [...new Set([...l, ...ids])] : l.filter((x) => !ids.includes(x)))) });
  const cell = (r: ReviewRow, id: string): string | number | null => {
    const v = r.review;
    if (!v) return null;
    const a = v.answers[id];
    if (Array.isArray(a)) return a.join(", ");
    if (a !== undefined && a !== null && a !== "") return a as string | number;
    if (id === "f-score" && typeof v.score === "number") return v.score;
    if (id === "f-confidence" && v.confidence) return v.confidence[0].toUpperCase() + v.confidence.slice(1);
    return null;
  };
  const allSel = filtered.length > 0 && filtered.every((r) => selected.includes(r.key));
  const exportExcel = async () => {
    setExporting(true);
    setExportNote(null);
    try {
      // The selected rows, or every row that matches the filters.
      const pick = selected.length ? filtered.filter((r) => selected.includes(r.key)) : await loadAllReviewRows(slug, reviewQuery);
      setExportNote((await downloadReviews(pick, setup.form, conference.acronym)).message);
    } catch {
      setExportNote("The export didn't work. Please try again.");
    } finally { setExporting(false); }
  };
  const tabs: Array<[string, string]> = [["form", "Form"], ["reviews", "Reviews"]];

  return (
    <ConferenceShell role="chair" conference={conference} roles={roles} others={others} active="peer-review/manage" screening={data.screening}>
      <PageHeader title={tab === "form" ? "Peer Review" : "Peer Review / Reviews"} breadcrumbs={[{ label: "My Conferences", href: "/dashboard" }, { label: conference.acronym }]} />
      <div className="hd-page p-8 [&.hd-page]:!p-8 sm:[&.hd-page]:!pt-4">
        <div role="tablist" aria-label="Peer review" className="mb-6 flex items-center gap-2 sm:mb-4">
          {tabs.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => router.replace(`/chair/${e}/peer-review/manage${k === "reviews" ? "?tab=reviews" : ""}`)} className={`rounded-full border border-line px-4 py-2 text-xs font-bold transition-colors ${tab === k ? "bg-navy text-white" : "bg-white text-ink-muted"}`}>{l}</button>)}
        </div>

        {tab === "form" && (
          <>
            <div role="tablist" aria-label="Form or settings" className="mb-5 flex border-b border-line">
              {([["form", "Form"], ["settings", "Settings"]] as const).map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={sub === k} onClick={() => setSub(k)} className={`-mb-px cursor-pointer border-b-[2.5px] px-3 py-2.5 text-sm font-semibold transition-colors hover:text-navy ${sub === k ? "border-transparent border-b-primary text-navy" : "border-transparent text-ink-muted"}`}>{l}</button>)}
            </div>
            {sub === "settings" && state.settings && <ReviewSettingsPanel slug={slug} conferenceId={conference.id} conferenceName={conference.name} acronym={conference.acronym} settings={state.settings} setup={setup} reload={reload} withForm={false} links={[{ label: "Reviewers & PC", desc: "Invite reviewers, see current load", href: `/chair/${e}/peer-review/reviewers` }, { label: "Conference Settings › Review", desc: "The same settings, from Conference Settings", href: `/chair/${e}/settings/review` }]} />}
            {sub === "form" && editing && <ReviewFormBuilder initial={setup.form} acronym={conference.acronym} instructions={setup.instructions} hiddenFields={state.settings?.review.hiddenFields ?? []} custom={setup.custom} onSave={(sections) => getChairService().then((x) => x.saveReviewForm(slug, sections))} onReset={() => getChairService().then((x) => x.saveReviewForm(slug, null))} onDone={() => { setEditing(false); reload(); }} />}
            {sub === "form" && !editing && <ReviewFormPreview acronym={conference.acronym} instructions={setup.instructions} form={setup.form} hiddenFields={state.settings?.review.hiddenFields ?? []} onEdit={state.settings ? () => setEditing(true) : undefined} editHref={`/chair/${e}/settings/review`} tryHref={tryLabel ? `/submissions/${encodeURIComponent(tryLabel)}/chair` : undefined} tryLabel={tryLabel ?? undefined} />}
          </>
        )}

        {tab === "reviews" && (
          <>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-2 rounded-lg border border-line bg-canvas px-3 py-2"><Search size="0.875rem" aria-hidden="true" className="text-ink-faint" /><input value={search} onChange={(ev) => { setSearch(ev.target.value); setSelected([]); }} placeholder="Search title or reviewer…" aria-label="Search title or reviewer" className="w-56 bg-transparent text-sm outline-none" /></label>
                <select value={status} onChange={(ev) => { setStatus(ev.target.value); setSelected([]); }} aria-label="Review status" className="w-52 max-w-full cursor-pointer rounded-lg border border-line px-3 py-2 text-xs font-semibold text-ink-muted outline-none"><option value="all">All statuses</option>{(Object.keys(REVIEW_STATUS) as ReviewerState[]).map((k) => <option key={k} value={k}>{REVIEW_STATUS[k].label}</option>)}</select>
                <select value={reviewer} onChange={(ev) => { setReviewer(ev.target.value); setSelected([]); }} aria-label="Reviewer" className="w-52 max-w-full cursor-pointer rounded-lg border border-line px-3 py-2 text-xs font-semibold text-ink-muted outline-none"><option value="all">All reviewers</option>{names.map((n) => <option key={n} value={n}>{n}</option>)}</select>
                <div role="group" aria-label="Review sent between" className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-ink-muted">
                  <span>Review sent</span>
                  <input type="date" value={from} max={to || undefined} onChange={(ev) => { setFrom(ev.target.value); setSelected([]); }} aria-label="Review sent from" className="rounded-lg border border-line px-2.5 py-1.5 text-xs font-semibold text-ink outline-none focus:border-primary" />
                  <span aria-hidden="true">–</span>
                  <input type="date" value={to} min={from || undefined} onChange={(ev) => { setTo(ev.target.value); setSelected([]); }} aria-label="Review sent to" className="rounded-lg border border-line px-2.5 py-1.5 text-xs font-semibold text-ink outline-none focus:border-primary" />
                  {(from || to) && <button type="button" onClick={() => { setFrom(""); setTo(""); setSelected([]); }} aria-label="Clear review sent dates" title="Clear dates" className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-line text-ink-muted hover:bg-canvas"><X size="0.8125rem" aria-hidden="true" /></button>}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => setColsOpen(true)} className="flex items-center gap-1.5 rounded-lg border border-line px-3.5 py-2 text-xs font-semibold text-ink-muted hover:bg-canvas"><Layers size="0.8125rem" aria-hidden="true" /> Columns</button>
                <button type="button" onClick={() => void exportExcel()} disabled={paged.total === 0 || exporting} className="flex items-center gap-1.5 rounded-lg border border-line px-3.5 py-2 text-xs font-semibold text-ink-muted hover:bg-canvas disabled:opacity-50"><Download size="0.8125rem" aria-hidden="true" /> {exporting ? "Exporting…" : `Export${selected.length ? ` (${selected.length})` : " Excel"}`}</button>
              </div>
            </div>
            {(from || to) && !paged.loading && paged.sent && (
              <p role="status" style={{ background: "var(--primary-soft)", border: "1px solid var(--border)" }} className="mb-3 rounded-xl px-4 py-2.5 text-[0.8125rem] text-ink-soft">
                {paged.sent.reviews === 0 ? <b className="text-navy">No reviews</b> : <b className="text-navy">{paged.sent.reviews} review{paged.sent.reviews === 1 ? "" : "s"}</b>} {paged.sent.reviews === 1 ? "was" : "were"} sent {from && to ? (from === to ? `on ${dayLabel(`${from}T12:00:00`)}` : `between ${dayLabel(`${from}T12:00:00`)} and ${dayLabel(`${to}T12:00:00`)}`) : from ? `from ${dayLabel(`${from}T12:00:00`)}` : `up to ${dayLabel(`${to}T12:00:00`)}`}{paged.sent.reviews > 0 ? <> by <b className="text-navy">{paged.sent.reviewers} reviewer{paged.sent.reviewers === 1 ? "" : "s"}</b> on <b className="text-navy">{paged.sent.papers} paper{paged.sent.papers === 1 ? "" : "s"}</b></> : null}.{paged.sent.reviews > 0 ? " The table below lists only these." : ""}
              </p>
            )}
            {exportNote && <p role="status" className="mb-3 text-right text-xs font-semibold text-ink-muted">{exportNote}</p>}
            <div style={CARD} className="overflow-x-auto rounded-2xl bg-white">
              <table className="w-full border-separate border-spacing-0 text-sm [&_tbody_td]:border-b [&_tbody_td]:border-muted">
                <thead>
                  <tr className="bg-canvas text-xs font-semibold text-ink-muted">
                    <th className="sticky left-0 z-[2] w-11 min-w-[2.75rem] bg-canvas py-3 pl-4"><input type="checkbox" checked={allSel} aria-label="Select all" onChange={() => setSelected(allSel ? selected.filter((k) => !filtered.some((r) => r.key === k)) : [...new Set([...selected, ...filtered.map((r) => r.key)])])} /></th>
                    <th className="sticky left-11 z-[2] min-w-[16.25rem] max-w-[16.25rem] bg-canvas px-4 py-3 text-left shadow-[2px_0_4px_-2px_rgba(15,23,42,0.12)]">Title</th>
                    <th className="whitespace-nowrap px-5 py-3 text-left"><IdSortLabel label="Submission number" dir={idSort.dir} onToggle={idSort.toggle} /></th>
                    <th className="whitespace-nowrap px-5 py-3 text-left">Reviewer</th>
                    <th className="whitespace-nowrap px-5 py-3 text-left">Review status</th>
                    <th className="whitespace-nowrap px-5 py-3 text-left">Last modified</th>
                    {visible.map((f) => <th key={f.id} className="whitespace-nowrap px-5 py-3 text-left">{f.label}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((r) => {
                    const on = selected.includes(r.key);
                    const m = REVIEW_STATUS[r.state];
                    return (
                      <tr key={r.key} {...pick.row(r.key)} onClick={() => router.push(chairPaperHref(slug, r.paperId, "review"))} className={`cursor-pointer transition-colors hover:bg-canvas ${on ? "bg-primary-soft" : "bg-white"}`}>
                        <td className="sticky left-0 z-[1] w-11 min-w-[2.75rem] bg-inherit py-3 pl-4" onClick={(ev) => ev.stopPropagation()}><input type="checkbox" checked={on} aria-label={`Select ${r.title}`} {...pick.box(r.key)} /></td>
                        <td className="sticky left-11 z-[1] min-w-[16.25rem] max-w-[16.25rem] bg-inherit px-4 py-3 font-semibold text-primary shadow-[2px_0_4px_-2px_rgba(15,23,42,0.12)]"><span className="cut">{r.title}</span></td>
                        <td className="whitespace-nowrap px-5 py-3 text-ink-faint">{paperNo(r.paperId)}</td>
                        <td className="whitespace-nowrap px-5 py-3 text-ink">{r.reviewer}</td>
                        <td className="whitespace-nowrap px-5 py-3"><span style={{ color: m.color, background: m.bg }} className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold">{r.state === "done" && <Check size="0.6875rem" strokeWidth={2.5} aria-hidden="true" />} {m.label}</span></td>
                        <td className="whitespace-nowrap px-5 py-3 text-ink-muted">{dayLabel(r.review?.submittedAt) || "—"}</td>
                        {visible.map((f) => { const v = cell(r, f.id); return <td key={f.id} className={`whitespace-nowrap px-5 py-3 ${v == null ? "text-ink-faint" : "text-ink"}`}>{v == null ? "—" : f.type === "score" ? <span className="font-semibold">{v}<span className="font-normal text-ink-faint">/{f.max ?? 5}</span></span> : v}</td>; })}
                      </tr>
                    );
                  })}
                  <ListScrollEnd paging={{ shown: paged.rows.length, total: paged.total, hasMore: paged.hasMore, more: paged.more, busy: paged.loadingMore }} noun="reviews" colSpan={visible.length + 6} />
                  {filtered.length === 0 && <tr><td colSpan={visible.length + 6} className="py-10 text-center text-ink-faint">{paged.error ?? (paged.loading ? "Loading the reviews…" : paged.all === 0 ? "No reviews yet — assign reviewers from the Peer Review list." : "No reviews match your filters.")}</td></tr>}
                </tbody>
              </table>
            </div>
            <div className="mt-3 text-xs font-medium text-ink-faint">Total: {paged.total}{selected.length ? ` · ${selected.length} selected` : ""}</div>
          </>
        )}
      </div>
      <Dialog open={colsOpen} onClose={() => setColsOpen(false)} title="Visible columns" size="sm">
        <p className="mb-4 text-sm text-ink-muted">Choose which Review Form fields appear as columns. Title, Submission number, Reviewer, status and last-modified always show.</p>
        <div className="mb-5 space-y-1">{COLUMN_FIELDS.map((f) => <label key={f.id} className="flex cursor-pointer items-center gap-2.5 py-2 text-sm text-ink"><input type="checkbox" checked={!hidden.includes(f.id)} onChange={(ev) => setHidden((ids) => (ev.target.checked ? ids.filter((id) => id !== f.id) : [...ids, f.id]))} /> {f.label}</label>)}</div>
        <Button className="w-full" onClick={() => setColsOpen(false)}>Done</Button>
      </Dialog>
    </ConferenceShell>
  );
}
