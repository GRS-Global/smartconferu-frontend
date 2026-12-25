"use client";

import { Eye, LayoutGrid, Lock, Rows3, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import { ListScrollEnd } from "@/components/ui/scroll-paging";
import { PageHeader } from "@/components/layout/page-header";
import { FlowToast, type FlowToastData } from "@/components/ui/flow-toast";
import { ConferenceShell } from "@/features/workspace/components/conference-shell";
import { workspaceGate } from "@/features/workspace/components/workspace-gate";
import { openPrototypePage } from "@/lib/navigation";
import type { ReviewerPaper } from "@/types/reviewer";
import { reviewDest } from "../links";
import { conferenceOver } from "@/features/author/status";
import { reviewRows } from "../status";
import { useDebouncedValue, useReviewerList } from "../use-reviewer-list";
import { useReviewerWorkspace } from "../use-reviewer-workspace";
import { AssignmentDialogs, type Respond } from "./assignment-dialogs";
import { ReviewCard, ReviewerFilterStrip, ReviewsTable, useReviewsTable, type FilterKey } from "./review-parts";
import { showPaperId } from "@/lib/paper-id";

/** My Reviews: every paper assigned to this reviewer in one conference, as cards or a table (the prototype's MyReviewsPage). */
export function MyReviewsPage({ slug }: { slug: string }) {
  const router = useRouter();
  const { state, retry, reload } = useReviewerWorkspace(slug);
  const [view, setView] = useState<"cards" | "table">("table");
  const [filter, setFilter] = useState<FilterKey>("all");
  const [query, setQuery] = useState("");
  const [respond, setRespond] = useState<Respond>(null);
  const [toast, setToast] = useState<FlowToastData | null>(null);
  const closeToast = useCallback(() => setToast(null), []);
  const table = useReviewsTable();
  const searched = useDebouncedValue(query.trim(), 300);
  const ready = state.status === "ready";
  const finished = state.status === "ready" ? conferenceOver(state.conference) : false;
  // The server filters, sorts and counts; the cards search by one box, the table by its column filters.
  const listQuery = useMemo(() => ({ tab: filter, ...(view === "cards" ? (searched ? { search: searched } : {}) : table.query), ...(view === "cards" || !table.query.sort ? { sort: "status" as const } : {}) }), [filter, view, searched, table.query]);
  const list = useReviewerList(slug, listQuery, finished, ready);
  // Before the page has data: its own loading / error states, then the list's.
  const gateState = state.status !== "ready" ? state : list.error && !list.facets ? { status: list.error.auth ? "auth" : "error", message: list.error.message, config: list.error.config } : !list.facets ? { status: "loading" } : state;
  const gate = workspaceGate(gateState, state.status === "ready" ? list.reload : retry, { title: "My Reviews", loadingLabel: "Loading your reviews", missingTitle: "We couldn't find that conference.", missingText: "It doesn't exist, or you are not a reviewer in it. Pick one from My Conferences.", errorTitle: "Couldn't load your reviews." });
  if (gate || state.status !== "ready") return gate;

  const { conference, roles, others } = state;
  const facets = list.facets;
  if (!facets) return null;
  // The status of each paper of the page, in the order the server sent them.
  const byId = new Map(reviewRows(list.papers, finished).map((r) => [r.paper.assignmentId, r]));
  const shown = list.papers.flatMap((p) => byId.get(p.assignmentId) ?? []);
  const next = list.next ? reviewRows([list.next], finished)[0] : null;
  const sent = facets.sent;
  const acceptedCount = facets.accepted;
  const assignedTotal = facets.total;
  const paging = { shown: list.papers.length, total: list.total, hasMore: list.hasMore, more: list.more, busy: list.loadingMore };
  const end = <ListScrollEnd paging={paging} noun="papers" />;

  const open = (p: ReviewerPaper) => {
    const d = reviewDest(conference.id, p.id);
    if (!d) return;
    if (d.external) openPrototypePage(d.href); else router.push(d.href);
  };
  const done = (paper: ReviewerPaper, result: "accepted" | "declined") => {
    setToast(result === "accepted" ? { title: "Paper accepted", text: `${showPaperId(paper.id)} is now in your review list below.` } : { title: "Paper declined", text: `The chair has been told so they can reassign ${showPaperId(paper.id)}.` });
    reload();
    list.reload(); // the list keeps its own copy of the papers: without this the card keeps saying "Waiting for your response"
  };

  return (
    <ConferenceShell role="reviewer" conference={conference} roles={roles} others={others} active="reviews">
      <PageHeader
        title="My Reviews"
        breadcrumbs={[{ label: "My Conferences", href: "/dashboard" }, { label: conference.acronym }]}
        actions={!finished && next ? <button type="button" onClick={() => open(next.paper)} className="inline-flex h-11 shrink-0 items-center gap-2 rounded-xl bg-primary px-5 text-[0.875rem] font-bold text-white transition-shadow hover:shadow-[0_0_24px_rgba(124,58,237,0.35)]"><Eye size="0.9375rem" aria-hidden="true" /> {sent ? "Next review" : "Start reviewing"}</button> : undefined}
      />
      <div className="hd-page flex flex-col gap-4 p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-[1.0625rem] font-extrabold text-navy">Papers assigned to you <span className="font-semibold text-ink-faint">({assignedTotal})</span></h2>
            {acceptedCount > 0 && (
              <span title="Reviewed, out of the papers you've accepted" className="inline-flex items-center gap-2 rounded-full border border-line bg-white py-1 pl-2.5 pr-3">
                <span className="h-1.5 w-16 overflow-hidden rounded-full bg-muted"><span style={{ width: `${(sent / acceptedCount) * 100}%`, background: sent === acceptedCount ? "var(--success)" : "var(--gradient-accent)" }} className="hd-fill block h-full rounded-full" /></span>
                <span className="text-[0.75rem] font-bold text-ink-soft">{sent} of {acceptedCount} reviewed</span>
              </span>
            )}
            <span className="inline-flex items-center gap-1 text-[0.75rem] font-semibold text-ink-muted"><Lock size="0.75rem" aria-hidden="true" /> Double-blind</span>
          </div>
          {assignedTotal > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {/* The table searches under its own column titles. */}
              {view === "cards" && (
                <label className="flex h-9 w-60 items-center gap-2 rounded-lg border border-line bg-white px-3">
                  <Search size="0.875rem" aria-hidden="true" className="text-ink-faint" />
                  <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search ID, title or keyword…" aria-label="Search your reviews" className="flex-1 bg-transparent text-[0.8125rem] text-ink outline-none placeholder:text-slate-400" />
                </label>
              )}
              <div role="group" aria-label="View" className="flex items-center gap-0.5 rounded-lg border border-line bg-white p-0.5">
                {([{ key: "cards", label: "Cards", icon: LayoutGrid }, { key: "table", label: "Table", icon: Rows3 }] as const).map((v) => {
                  const on = view === v.key;
                  const Icon = v.icon;
                  return <button key={v.key} type="button" aria-pressed={on} onClick={() => { setView(v.key); setQuery(""); }} className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-[0.7813rem] font-bold transition-colors ${on ? "bg-navy text-white" : "text-ink-soft"}`}><Icon size="0.875rem" aria-hidden="true" /> {v.label}</button>;
                })}
              </div>
            </div>
          )}
        </div>

        {assignedTotal + facets.declined > 0 && <ReviewerFilterStrip facets={facets} filter={filter} onChange={setFilter} />}

        {assignedTotal === 0 ? (
          <div className="rounded-xl border-[1.5px] border-dashed border-primary bg-primary-soft p-8 text-center">
            <Eye size="1.5rem" aria-hidden="true" className="mx-auto mb-2 text-primary" />
            <p className="mb-1 text-sm font-semibold text-navy">No papers assigned to you yet</p>
            <p className="text-xs text-ink-muted">The chair will assign papers to you. They&apos;ll appear here.</p>
          </div>
        ) : shown.length === 0 && view === "cards" ? (
          <div style={{ border: "1px solid var(--border)", boxShadow: "var(--shadow-card)" }} className="rounded-2xl bg-white py-10 text-center">
            <p className="mb-1 text-sm font-semibold text-navy">No papers match.</p>
            <button type="button" onClick={() => { setFilter("all"); setQuery(""); }} className="text-sm font-bold text-primary hover:underline">Show all papers</button>
          </div>
        ) : view === "table" ? (
          <ReviewsTable rows={shown} controls={table} counts={facets.counts} total={facets.total} onOpen={open} onAccept={(p) => setRespond({ paper: p, kind: "accept" })} onDecline={(p) => setRespond({ paper: p, kind: "decline" })} footer={end} />
        ) : (
          <>
            {shown.map((row, i) => <ReviewCard key={row.paper.assignmentId} row={row} index={i} onOpen={open} />)}
            {end}
          </>
        )}
      </div>
      <AssignmentDialogs respond={respond} onClose={() => setRespond(null)} onDone={done} onSessionEnded={retry} />
      <FlowToast toast={toast} onClose={closeToast} />
    </ConferenceShell>
  );
}
