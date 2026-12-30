"use client";

import { viewPdf } from "@/components/ui/pdf-popup";
import { AlignLeft, Check, ChevronRight, Download, Eye, FilePlus, FileText, FileUp, MessageSquare, Paperclip, Pencil, RotateCcw, Tag, UserPlus, Users, XCircle } from "lucide-react";
import { ReviewText } from "@/features/reviewer/components/review-text-view";
import Link from "next/link";
import { useState } from "react";
import { chairPaperHref } from "@/lib/routes";
import { getChairService } from "@/services/chair";
import type { AuthorPaper } from "@/types/author-submission";
import { ATTENDANCE_LABELS, paperPaymentLabel, paperRegistered, type ChairFile, type ChairPaperDetail, type DecisionType } from "@/types/chair";
import { plagDecisionOf } from "../screening";
import { checkDecisionOf, isDecision } from "../stage";

/* The body of the chair's paper details page (the prototype's SubmissionDetailPage, chair layout): the status timeline (Submitted → Initial check →
   Plagiarism check → Review → decision → Registration), the paper (keywords, abstract, authors), its files with View / Download, and the chair's note and
   the comments shared with the authors. Not ported: Email authors, Manage submission (update the submission, the authors or the files, withdraw for the
   authors) and "Upload on their behalf" — they change the authors' own submission on their behalf, which the database does not allow a chair to do. */

const CARD = { border: "1px solid var(--border)", boxShadow: "var(--shadow-card)" } as const;
const initials = (n: string) => n.split(/\s+/).map((p) => p[0]).join("").slice(0, 2).toUpperCase();

type StepState = "done" | "current" | "upcoming";
interface Step { key: string; label: string; sub: string; state: StepState; color?: string }

/** The pipeline the paper is in: each step done, the first one not done current, the rest to come. */
export function paperSteps(detail: ChairPaperDetail, outcomeType: DecisionType | null): Step[] {
  const { paper, data } = detail;
  const rec = paper.screening[String(paper.versions)];
  // Reviewers from an earlier round do not count while a revised version is still being checked: it has to clear Initial check and Plagiarism check again.
  const reviewing = paper.reviewersAssigned > 0 && !paper.roundPending;
  const steps: Array<Omit<Step, "state"> & { done: boolean }> = [{ key: "sub", label: "Submitted", sub: paper.submittedAt || "—", done: true }];
  if (data.screening.initialCheck) {
    const d = checkDecisionOf(rec);
    steps.push({ key: "ic", label: "Initial check", sub: d === "passed" ? "Check cleared" : d === "revision" ? "Revision" : d === "reject" ? "Rejected" : d === "hold" ? "On hold" : "Not decided", done: d === "passed" || reviewing || isDecision(paper.outcome) });
  }
  if (data.screening.plagiarism) {
    const d = plagDecisionOf(rec);
    steps.push({ key: "pl", label: "Plagiarism check", sub: d === "clear" ? "Cleared" : d === "pending" ? "Not decided" : d === "revision" ? "Revision" : d === "reject" ? "Rejected" : "On hold", done: d === "clear" || reviewing || isDecision(paper.outcome) });
  }
  const decided = isDecision(paper.outcome);
  const reviewsIn = paper.reviewsReceived;
  steps.push({ key: "rv", label: "Review", sub: paper.roundPending ? `Round ${(paper.reviewRound ?? 1) + 1} after the checks` : paper.reviewersAssigned === 0 ? "No reviewers yet" : `${reviewsIn} review${reviewsIn === 1 ? "" : "s"}`, done: decided || (!paper.roundPending && paper.reviewersAssigned > 0 && reviewsIn >= paper.reviewersAssigned) });
  const accepted = paper.outcome === "accept" || paper.outcome === "registered";
  steps.push({ key: "dc", label: decided ? (outcomeType?.label ?? "Decision") : "Decision", sub: "", done: accepted, color: decided && !accepted ? outcomeType?.color : undefined });
  const r = paper.registration;
  steps.push({ key: "rg", label: "Registration", sub: r ? `${paperPaymentLabel(r)}${r.attendance ? ` · ${ATTENDANCE_LABELS[r.attendance]}` : ""}` : "", done: paper.outcome === "registered" || paperRegistered(r) });
  const first = steps.findIndex((s) => !s.done);
  return steps.map((s, i) => ({ key: s.key, label: s.label, sub: s.sub, color: s.color, state: s.done ? "done" : i === first ? "current" : "upcoming" }));
}

/** Where a step of the timeline opens: its own page (Initial check, Plagiarism check, Review and Decision), or the Registration card on this page. */
const stepTarget = (key: string, slug: string, paperId: string): { href: string } | { scroll: string } | null => {
  const e = encodeURIComponent;
  if (key === "ic") return { href: `/chair/${e(slug)}/initial-check/${e(paperId)}` };
  if (key === "pl") return { href: `/chair/${e(slug)}/plagiarism/${e(paperId)}` };
  if (key === "rv" || key === "dc") return { href: chairPaperHref(slug, paperId, "review") };
  if (key === "rg") return { scroll: "paper-registration" };
  return null;
};

/** The steps the paper has reached (done or current) open their page when clicked; the ones still to come do not. */
export function PaperTimeline({ detail, outcomeType, slug }: { detail: ChairPaperDetail; outcomeType: DecisionType | null; slug?: string }) {
  const steps = paperSteps(detail, outcomeType);
  return (
    <ol aria-label="Where the paper stands" className="flex items-start overflow-x-auto">
      {steps.map((s, i) => {
        const on = s.state === "done" ? "var(--success)" : s.state === "current" ? (s.color ?? "var(--primary)") : "var(--line-strong)";
        return (
          <li key={s.key} className="flex min-w-[5.25rem] flex-1 flex-col items-center">
            {(() => {
              const target = slug && s.state !== "upcoming" ? stepTarget(s.key, slug, detail.paper.id) : null;
              const body = (
                <>
            <div className="flex w-full items-center">
              <span className={`h-0.5 flex-1 ${i === 0 ? "bg-transparent" : ""}`} style={i === 0 ? undefined : { background: steps[i - 1].state === "done" ? "var(--success)" : "var(--border)" }} aria-hidden="true" />
              <span aria-current={s.state === "current" ? "step" : undefined} style={s.state === "done" ? { background: on, color: "#FFFFFF" } : { border: `2px solid ${on}`, background: "#FFFFFF" }} className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full">
                {s.state === "done" ? <Check size="0.875rem" strokeWidth={3} aria-hidden="true" /> : s.state === "current" ? <span style={{ background: on }} className="h-2.5 w-2.5 rounded-full" /> : null}
              </span>
              <span className={`h-0.5 flex-1 ${i === steps.length - 1 ? "bg-transparent" : ""}`} style={i === steps.length - 1 ? undefined : { background: s.state === "done" ? "var(--success)" : "var(--border)" }} aria-hidden="true" />
            </div>
            <div style={{ color: s.state === "upcoming" ? "var(--ink-faint)" : on }} className="mt-1.5 text-center text-[0.6875rem] font-bold leading-tight">{s.label}</div>
            {s.sub && <div className="text-center text-[0.625rem] text-ink-faint">{s.sub}</div>}
                </>
              );
              const cls = "flex w-full flex-col items-center rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-primary";
              if (!target) return <div className="flex w-full flex-col items-center">{body}</div>;
              if ("href" in target) return <Link href={target.href} title={`Open ${s.label} details`} className={cls}>{body}</Link>;
              return <button type="button" title={`Go to ${s.label}`} onClick={() => document.getElementById(target.scroll)?.scrollIntoView({ behavior: "smooth", block: "center" })} className={`${cls} cursor-pointer`}>{body}</button>;
            })()}
          </li>
        );
      })}
    </ol>
  );
}

export function PaperCard({ detail }: { detail: ChairPaperDetail }) {
  const { paper } = detail;
  return (
    <section style={CARD} className="rounded-2xl bg-white p-6">
      {detail.keywords.length > 0 && (
        <div className="mb-5">
          <div className="mb-2 flex items-center gap-1.5 text-[0.6875rem] font-extrabold uppercase tracking-wider text-ink-faint"><Tag size="0.75rem" aria-hidden="true" /> Keywords</div>
          <div className="flex flex-wrap gap-1.5">{detail.keywords.map((k) => <span key={k} className="rounded-full bg-primary-soft px-2.5 py-1 text-[0.6875rem] font-semibold text-primary">{k}</span>)}</div>
        </div>
      )}
      <div className="mb-2 flex items-center gap-1.5 border-t border-muted pt-4 text-[0.6875rem] font-extrabold uppercase tracking-wider text-ink-faint"><AlignLeft size="0.75rem" aria-hidden="true" /> Abstract</div>
      <p className="whitespace-pre-wrap text-[0.8438rem] leading-relaxed text-ink-soft">{detail.abstract || "No abstract."}</p>
      <div className="mb-2 mt-5 flex items-center justify-between border-t border-muted pt-4 text-[0.6875rem] font-extrabold uppercase tracking-wider text-ink-faint"><span className="flex items-center gap-1.5"><Users size="0.75rem" aria-hidden="true" /> Authors</span><span className="font-semibold normal-case tracking-normal">{paper.authors.length} author{paper.authors.length === 1 ? "" : "s"}</span></div>
      <ul className="space-y-2">
        {paper.authors.map((a) => (
          <li key={`${a.email}-${a.name}`} style={a.corresponding ? { background: "var(--primary-soft)", borderColor: "var(--primary-soft-border)" } : undefined} className="flex items-center gap-3 rounded-xl border border-line px-3.5 py-2.5">
            <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-soft text-[0.6875rem] font-bold text-primary">{initials(a.name)}</span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5 text-[0.8125rem] font-bold text-navy">{a.name}{a.corresponding && <span className="rounded-full bg-primary-soft px-1.5 py-0.5 text-[0.625rem] font-bold text-primary">Corresponding</span>}</div>
              <div className="truncate text-[0.7188rem] text-ink-faint">{[[a.affiliation, ...(a.otherAffiliations ?? [])].filter(Boolean).join("; "), a.country].filter(Boolean).join(", ")}{a.corresponding && a.email ? ` · ${a.email}` : ""}</div>
            </div>
            <span className="shrink-0 rounded-full border border-line bg-white px-2 py-0.5 text-[0.6563rem] font-semibold text-ink-muted">{a.corresponding ? "Main author" : "Co-author"}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The paper as the author dialogs (update details, authors, files; withdraw) read it: they only need its ids, text, authors and files, and the database
 *  decides who may change it (a chair of the conference may). */
export function toAuthorPaper(detail: ChairPaperDetail): AuthorPaper {
  const { paper } = detail;
  return {
    dbId: paper.dbId, id: paper.id, title: paper.title, abstract: detail.abstract, keywords: detail.keywords,
    // Update submission reads the conference (to list its tracks) and the paper's track.
    conference: { id: paper.conferenceId, acronym: "", name: "", status: "active", startDate: "", endDate: "" }, track: paper.track,
    status: paper.outcome === "accept" || paper.outcome === "registered" ? "accepted" : paper.outcome === "reject" ? "rejected" : "under_review",
    result: paper.outcome === "registered" ? "registered" : null,
    authors: paper.authors.map((a) => ({ ...a, isMe: false })), myEmails: [],
    versions: detail.files.map((f) => ({ name: f.name, uploadedAt: f.uploadedAt, storagePath: f.storagePath })),
    supporting: detail.supporting.map((f) => ({ name: f.name, uploadedAt: f.uploadedAt, storagePath: f.storagePath })),
    withdrawn: paper.withdrawn,
  } as unknown as AuthorPaper;
}

function ActionRow({ icon: Icon, title, subtitle, onClick, disabled }: { icon: typeof Pencil; title: string; subtitle: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className="flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-50">
      <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary"><Icon size="0.875rem" /></span>
      <span className="min-w-0 flex-1"><span className="block text-[0.8125rem] font-bold text-navy">{title}</span><span className="block truncate text-[0.6875rem] text-ink-faint">{subtitle}</span></span>
      <ChevronRight size="0.875rem" aria-hidden="true" className="shrink-0 text-line-strong" />
    </button>
  );
}

/** Manage submission: the chair changes the paper for its authors (the changes are shared with them straight away). */
export function ManageCard({ detail, onDetails, onAuthors, onFiles, onWithdraw, onRestore }: { detail: ChairPaperDetail; onDetails: () => void; onAuthors: () => void; onFiles: () => void; onWithdraw: () => void; onRestore?: (() => void) | null }) {
  const { paper } = detail;
  const lead = paper.authors.filter((a) => a.corresponding).map((a) => a.name).join(", ") || "—";
  const closed = paper.withdrawn;
  return (
    <div style={CARD} className="overflow-hidden rounded-2xl bg-white">
      <div className="p-5 pb-3"><h3 className="text-sm font-extrabold text-navy">Manage submission</h3><p className="mt-0.5 text-[0.7188rem] text-ink-faint">Changes are shared with the authors straight away.</p></div>
      <div className="px-2.5 pb-2">
        <ActionRow icon={Pencil} title="Update submission" subtitle="Title, abstract & keywords" onClick={onDetails} disabled={closed} />
        <ActionRow icon={UserPlus} title="Update / add authors" subtitle={`${paper.authors.length} author${paper.authors.length === 1 ? "" : "s"} · ${lead} corresponding`} onClick={onAuthors} disabled={closed} />
        <ActionRow icon={FileUp} title="Update files" subtitle="New paper version or supporting docs" onClick={onFiles} disabled={closed} />
      </div>
      {closed && onRestore && (
        <div className="border-t border-muted p-5">
          <button type="button" onClick={onRestore} className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border-[1.5px] border-[var(--primary-soft-border)] bg-white py-2.5 text-sm font-bold text-primary transition-colors hover:bg-primary-soft"><RotateCcw size="0.875rem" aria-hidden="true" /> Bring this paper back</button>
          <p className="mt-1.5 text-center text-[0.6563rem] text-ink-faint">Withdrawn {paper.withdrawnBy === "chair" ? "by a chair" : "by the author"}. It becomes a normal submission again; its reviewers must be assigned again.</p>
        </div>
      )}
      {!closed && (
        <div className="border-t border-muted p-5">
          <button type="button" onClick={onWithdraw} className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border-[1.5px] border-danger-soft bg-white py-2.5 text-sm font-bold text-danger-ink transition-colors hover:bg-danger-soft"><XCircle size="0.875rem" aria-hidden="true" /> Withdraw for the authors</button>
          <p className="mt-1.5 text-center text-[0.6563rem] text-ink-faint">Only when the authors ask. The authors are emailed. You can bring the paper back later.</p>
        </div>
      )}
    </div>
  );
}

export function FilesCard({ detail, onNotice, onAddSupporting, onAddVersion }: { detail: ChairPaperDetail; onNotice: (title: string, text: string) => void; onAddSupporting?: (() => void) | null; /** Opens Update files on its New paper version tab (the same as the author's upload). */ onAddVersion?: (() => void) | null }) {
  const [busy, setBusy] = useState("");
  const rows: Array<{ f: ChairFile; type: string; latest: boolean }> = [
    ...detail.files.map((f, i) => ({ f, type: `Paper`, latest: i === detail.files.length - 1 })),
    ...detail.supporting.map((f) => ({ f, type: "Supplementary material", latest: false })),
  ];
  const open = async (f: ChairFile, download: boolean) => {
    if (!f.storagePath) { onNotice("No file here", "This file isn't stored in this workspace."); return; }
    if (!download) { const path = f.storagePath; viewPdf({ load: async () => (await getChairService()).fileUrl(path), title: f.name, name: f.name }); return; }
    setBusy(`${f.name}:${download}`);
    try { window.open(await (await getChairService()).fileUrl(f.storagePath, download ? f.name : undefined), "_blank", "noopener"); } catch (e) { onNotice("Couldn't open the file", e instanceof Error ? e.message : "Something went wrong."); } finally { setBusy(""); }
  };
  return (
    <section style={CARD} className="rounded-2xl bg-white p-6">
      <div className="mb-3 flex items-center justify-between gap-3"><h2 className="flex items-center gap-2 text-[0.9375rem] font-extrabold text-navy"><FileText size="0.9375rem" aria-hidden="true" className="text-primary" /> Files</h2><div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-1 max-sm:gap-y-2">{onAddVersion && <button type="button" onClick={onAddVersion} className="inline-flex cursor-pointer items-center gap-1 text-xs font-bold text-primary hover:underline"><FileUp size="0.8125rem" aria-hidden="true" /> Add new paper version</button>}{onAddSupporting && <button type="button" onClick={onAddSupporting} className="inline-flex cursor-pointer items-center gap-1 text-xs font-bold text-primary hover:underline"><FilePlus size="0.8125rem" aria-hidden="true" /> Add supporting document</button>}</div></div>
      <div className="overflow-x-auto">
        <table className="w-full text-[0.8125rem] max-sm:min-w-[35rem]">
          <thead><tr className="text-left text-[0.7188rem] font-semibold text-ink-muted"><th className="py-2 pr-3 font-semibold">S.No.</th><th className="py-2 pr-3 font-semibold">File type</th><th className="py-2 pr-3 font-semibold">File name</th><th className="py-2 pr-3 font-semibold">Date</th><th className="py-2 text-right font-semibold">Actions</th></tr></thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={5} className="border-t border-muted py-6 text-center text-ink-faint">No files.</td></tr>}
            {rows.map(({ f, type, latest }, i) => (
              <tr key={`${f.name}-${f.uploadedAt}-${i}`} className="border-t border-muted">
                <td className="py-3 pr-3 text-ink-muted">{i + 1}</td>
                <td className="py-3 pr-3 font-semibold text-navy">{type}{type === "Paper" && <span className="ml-2 rounded bg-primary-soft px-1.5 py-0.5 text-[0.625rem] font-bold text-primary">v{i + 1}{latest ? " · latest" : ""}</span>}</td>
                <td className="py-3 pr-3"><span className="inline-flex items-center gap-1.5 text-ink">{type === "Paper" ? <FileText size="0.8125rem" aria-hidden="true" className="text-ink-faint" /> : <Paperclip size="0.8125rem" aria-hidden="true" className="text-ink-faint" />}<span className="break-all">{f.name}</span></span></td>
                <td className="whitespace-nowrap py-3 pr-3 text-ink-soft">{f.uploadedAt || "—"}</td>
                <td className="py-3"><span className="flex justify-end gap-2">
                  <button type="button" disabled={busy !== ""} onClick={() => void open(f, false)} aria-label={`View ${f.name}`} title="View" className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-line text-primary hover:bg-primary-soft disabled:opacity-50"><Eye size="0.875rem" aria-hidden="true" /></button>
                  <button type="button" disabled={busy !== ""} onClick={() => void open(f, true)} aria-label={`Download ${f.name}`} title="Download" className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg bg-primary text-white hover:bg-primary-hover disabled:opacity-50"><Download size="0.875rem" aria-hidden="true" /></button>
                </span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/** The chair's note that went with the decision, and the reviewers' comments the chair chose to share with the authors. */
export function NoteCard({ detail, onUpload }: { detail: ChairPaperDetail; onUpload?: (() => void) | null }) {
  const shared = detail.reviewers.flatMap((r) => (r.review?.shared && r.review.commentsToAuthor ? [{ text: r.review.commentsToAuthor, at: r.review.submittedAt }] : []));
  const note = detail.decisionNote.trim();
  const asked = detail.paper.outcome === "revise" && !detail.paper.withdrawn;
  if (!note && shared.length === 0 && !asked) return null;
  return (
    <section style={CARD} className="rounded-2xl bg-white p-6">
      {note && (
        <div style={{ background: "var(--primary-soft)", border: "1px solid var(--primary-soft-border)" }} className="rounded-xl px-4 py-3.5">
          <div className="mb-1.5 flex items-center gap-1.5 text-[0.6875rem] font-extrabold uppercase tracking-wider text-primary"><MessageSquare size="0.75rem" aria-hidden="true" /> A note from the programme chair</div>
          <p className="whitespace-pre-wrap text-[0.8125rem] leading-relaxed text-navy">{note}</p>
        </div>
      )}
      {shared.length > 0 && (
        <div className={note ? "mt-5" : ""}>
          <div className="mb-3 flex items-center justify-between"><h2 className="flex items-center gap-2 text-sm font-extrabold text-navy"><MessageSquare size="0.875rem" aria-hidden="true" /> Comments shared with the authors</h2><span className="rounded-full bg-primary-soft px-2 py-0.5 text-[0.6875rem] font-bold text-primary">{shared.length} comment{shared.length === 1 ? "" : "s"}</span></div>
          <ol className="space-y-3">{shared.map((c, i) => (
            <li key={i}>
              <div className="mb-1 text-xs"><b className="text-navy">Comment {i + 1}</b> <span className="text-ink-faint">{c.at}</span></div>
              <ReviewText value={c.text} className="rounded-xl border border-line px-4 py-3 text-[0.8125rem] leading-relaxed text-ink-soft" />
            </li>
          ))}</ol>
        </div>
      )}
      {asked && <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-muted pt-4"><p className="text-xs font-semibold text-[#B45309]">You asked the authors for changes — waiting for their revised paper. You can also add it for them.</p>{onUpload && <button type="button" onClick={onUpload} className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-primary-hover"><FileUp size="0.8125rem" aria-hidden="true" /> Add revised paper</button>}</div>}
    </section>
  );
}
