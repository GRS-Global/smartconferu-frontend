"use client";

import { personKey } from "@/lib/api-client";
import { viewPdf } from "@/components/ui/pdf-popup";
import { Check, ChevronLeft, FileCheck, Info } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { PageHeader } from "@/components/layout/page-header";
import { isFieldAnswered } from "@/features/reviewer/form-schema";
import { ConferenceShell } from "@/features/workspace/components/conference-shell";
import { workspaceGate } from "@/features/workspace/components/workspace-gate";
import { getChairService } from "@/services/chair";
import { AuthRequiredError } from "@/services/errors";
import type { ChairReviewer } from "@/types/chair";
import type { ReviewValues } from "@/types/reviewer";
import { setPendingToast } from "../pending-toast";
import { AbstractCard, PaperHeader, age } from "./review-paper-parts";
import { PaperSplit } from "./paper-split";
import { EnhanceReviewDialog } from "./enhance-review-dialog";
import { ReviewPreviewDialog } from "@/features/reviewer/components/review-preview-dialog";
import { PlagiarismReportsCard } from "./plagiarism-reports-card";
import { sendActionEmails } from "@/services/action-emails";
import { ReviewFormBody } from "./review-form-preview";
import { type ReviewAuthor, ReviewAuthorPicker, authorName, authorReady } from "./review-author-picker";
import { useChairPaper } from "../use-chair-paper";
import { chairPaperHref } from "@/lib/routes";
import { useCanonicalPath } from "@/lib/use-canonical-path";
import { showPaperId } from "@/lib/paper-id";

/* The chair's own review of a paper, on a page of its own (the prototype's ChairAddReviewPage, /submissions/:id/chair/review/add): the paper's header and
   abstract, a note that the review counts like any reviewer's (the average and Compare reviews, marked as the chair's; the authors see comments only if
   shared, never the name or scores), the review form, and a bar that says how many required fields are answered, keeps a draft while you type and
   sends the review. The chair can also add the review of someone who isn't on the paper yet ("Who wrote this review?"). Not ported: the paper beside the form (the prototype's split view with the paper and its chat). */

const DRAFT = "smartconferu.chairReviewDraft:";
const AUTOSAVE_MS = 600;

/** The form's answers for a review the chair already wrote: the stored answers plus the score, confidence and the two comments. */
function valuesOf(r: ChairReviewer | undefined): ReviewValues {
  const v = r?.review;
  if (!v) return {};
  return { ...(v.answers as ReviewValues), "f-score": (v.answers["f-score"] as number | undefined) ?? v.score ?? undefined, "f-confidence": (v.answers["f-confidence"] as string | undefined) ?? v.confidence, "f-to-author": v.commentsToAuthor, "f-to-chair": v.commentsToChair };
}
interface Draft { values: ReviewValues; savedAt: number; other?: boolean; author?: ReviewAuthor | null }
const readDraft = (key: string): Draft | null => { try { return JSON.parse(window.sessionStorage.getItem(personKey(DRAFT + key)) || "null"); } catch { return null; } };
const writeDraft = (key: string, d: Draft | null) => { try { if (d) window.sessionStorage.setItem(personKey(DRAFT + key), JSON.stringify(d)); else window.sessionStorage.removeItem(personKey(DRAFT + key)); } catch { /* storage off */ } };

export function ChairAddReviewPage(props: { label: string; assignmentId?: string }) {
  // Next keeps a page you leave in memory with everything typed in it. Each visit starts a new one, so a sent review never fills the next.
  const [visit, setVisit] = useState(0);
  useEffect(() => () => setVisit((v) => v + 1), []);
  return <Suspense><AddReviewPage key={visit} {...props} /></Suspense>;
}

function AddReviewPage({ label, assignmentId }: { label: string; assignmentId?: string }) {
  // "?for=other": the chair has reviewed the paper already and adds someone else's review.
  const forSomeone = useSearchParams().get("for") === "other";
  const { state, retry } = useChairPaper(label);
  useCanonicalPath(state.status === "ready" ? chairPaperHref(state.conference.id, label, assignmentId ? `review/edit/${assignmentId}` : "review/add") : null);
  const gate = workspaceGate(state, retry, { title: label, loadingLabel: "Loading this paper", missingTitle: "We couldn't find that paper.", missingText: "It doesn't exist, or you are not a chair of its conference.", errorTitle: "Couldn't load this paper." });
  if (gate || state.status !== "ready") return gate;
  const target = assignmentId ? state.detail.reviewers.find((r) => r.assignmentId === assignmentId) : undefined;
  // A link for a reviewer who isn't on the paper, or hasn't joined the committee yet (no account to save a review under), goes back to the paper’s review page.
  if (assignmentId && (!target || target.awaitingInvite)) return <BackToReview href={chairPaperHref(state.conference.id, label, "review")} />;
  const addingOther = !assignmentId && forSomeone && state.detail.reviewers.some((r) => r.byChair && r.review);
  return <AddReview key={String(addingOther)} label={label} assignmentId={assignmentId} addingOther={addingOther} state={state} />;
}

function BackToReview({ href }: { href: string }) {
  const router = useRouter();
  useEffect(() => { router.replace(href); }, [router, href]);
  return null;
}

function AddReview({ label, assignmentId, addingOther, state }: { label: string; assignmentId?: string; addingOther: boolean; state: Extract<ReturnType<typeof useChairPaper>["state"], { status: "ready" }> }) {
  const router = useRouter();
  const { conference, roles, others, detail } = state;
  const { paper, data } = detail;
  // The chair’s own review, or (edit page) the review of the reviewer the chair is correcting.
  const mine = addingOther ? undefined : assignmentId ? detail.reviewers.find((r) => r.assignmentId === assignmentId) : detail.reviewers.find((r) => r.byChair);
  const editingOther = Boolean(mine?.review && !mine.byChair);
  // The reviewer hasn't sent a review: the chair adds it on their behalf.
  const forOther = Boolean(assignmentId && mine && !mine.review && !mine.byChair);
  const draftKey = assignmentId ? `${label}#${assignmentId}` : addingOther ? `${label}#other` : label;
  const initial = valuesOf(mine);
  const baseline = JSON.stringify(initial);
  // An unsent draft wins over the saved review (it is newer).
  // A new review always opens empty; an unsent draft of an earlier visit is offered, not filled in. Who it is for is kept with the draft, so it is
  // never sent as the chair's own by mistake.
  const canChoose = !assignmentId && !mine?.review;
  const [offer, setOffer] = useState<Draft | null>(() => (canChoose ? readDraft(draftKey) : null));
  const [values, setValues] = useState<ReviewValues>(() => (canChoose ? null : readDraft(draftKey)?.values) ?? initial);
  const [savedAt, setSavedAt] = useState<number | null>(() => (canChoose ? null : readDraft(draftKey)?.savedAt) ?? null);
  const [other, setOther] = useState(addingOther);
  const [author, setAuthor] = useState<ReviewAuthor | null>(null);
  const continueDraft = () => {
    if (!offer) return;
    setValues(offer.values); setSavedAt(offer.savedAt); setOther(addingOther || Boolean(offer.other)); setAuthor(offer.author ?? null); setOffer(null);
  };
  const discardDraft = () => { if (!savedAt) writeDraft(draftKey, null); setOffer(null); };
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [polish, setPolish] = useState(false);
  const [preview, setPreview] = useState(false);
  const [askDraft, setAskDraft] = useState(false);
  const dirty = JSON.stringify(values) !== baseline;
  useEffect(() => {
    // Not while it is being sent: the draft would come back after the review was saved.
    if (busy || !dirty || !Object.keys(values).length) return undefined;
    const t = setTimeout(() => { const at = Date.now(); writeDraft(draftKey, { values, savedAt: at, other, author }); setSavedAt(at); }, AUTOSAVE_MS);
    return () => clearTimeout(t);
  }, [values, dirty, draftKey, other, author, busy]);

  const fields = detail.form.flatMap((s) => s.fields);
  const required = fields.filter((f) => f.required);
  const answered = required.filter((f) => isFieldAnswered(values[f.id])).length;
  const complete = answered === required.length;
  const whoMissing = other && !authorReady(author);
  const canSend = complete && dirty && !whoMissing;
  const confBase = `/chair/${encodeURIComponent(conference.id)}`;
  const back = chairPaperHref(conference.id, paper.id, "review");
  const submit = async (replaceDraft = false) => {
    if (forOther && mine?.hasDraft && !replaceDraft) { setAskDraft(true); return; }
    setBusy(true); setError(""); setAskDraft(false);
    try {
      const svc = await getChairService();
      let mail: string | null = null;
      if (other) {
        if (!authorReady(author) || !svc.submitReviewForPerson) throw new Error("Choose who wrote this review.");
        const saved = await svc.submitReviewForPerson(paper.dbId, author, values, replaceDraft);
        if (saved === "draft") { setBusy(false); setAskDraft(true); return; }
        writeDraft(draftKey, null);
        setPendingToast({ title: "Review added", text: `Saved as ${saved.name}'s review of ${showPaperId(paper.id)}. They are told by email.` });
        router.push(back);
        return;
      }
      if (forOther && mine) {
        if (!svc.submitReviewFor) throw new Error("Reviews can't be added on behalf of a reviewer here.");
        // The reviewer started a draft after this page was opened: ask first.
        if (await svc.submitReviewFor(mine.assignmentId, values, replaceDraft) === "draft") { setBusy(false); setAskDraft(true); return; }
        writeDraft(draftKey, null);
        setPendingToast({ title: "Review added", text: `Saved as ${mine.name}'s review of ${showPaperId(paper.id)}. They are told by email.` });
        router.push(back);
        return;
      }
      if (mine?.review) { await svc.editReview(mine.review.id, values); if (editingOther) mail = await sendActionEmails("review_edited_by_chair", { reviewId: mine.review.id }); } else await svc.submitOwnReview(paper.dbId, values);
      writeDraft(draftKey, null);
      setPendingToast(editingOther ? { title: "Review updated", text: mail ?? `${mine?.name ?? "The"} reviewer is told their review was edited.` } : { title: mine?.review ? "Your review is updated" : "Your review is submitted", text: `${showPaperId(paper.id)} · it now counts in the average score and Compare reviews.` });
      router.push(back);
    } catch (e) {
      setError(e instanceof AuthRequiredError ? "Your session ended — please sign in again." : e instanceof Error ? e.message : "Something went wrong.");
      setBusy(false);
    }
  };
  const change = (id: string, v: string | number) => setValues((x) => ({ ...x, [id]: v }));
  const title = other ? (authorReady(author) ? `Add review for ${authorName(author)}` : "Add a review") : forOther ? `Add review for ${mine?.name}` : editingOther ? `Edit ${mine?.name}’s review` : mine?.review ? "Your review" : "Add your review";
  // The newest paper file shows beside the form.
  const paperFile = detail.files.at(-1);
  const openFile = async (download: boolean) => {
    if (!paperFile?.storagePath) { setError("The paper's file isn't available."); return; }
    if (!download) { const path = paperFile.storagePath; viewPdf({ load: async () => (await getChairService()).fileUrl(path), title: paperFile.name, name: paperFile.name }); return; }
    try { window.open(await (await getChairService()).fileUrl(paperFile.storagePath, paperFile.name), "_blank", "noopener"); } catch (e) { setError(e instanceof Error ? e.message : "Couldn't open the file."); }
  };
  const loadUrl = useCallback(async (path: string) => (await getChairService()).fileUrl(path), []);

  return (
    <ConferenceShell role="chair" conference={conference} roles={roles} others={others} active="peer-review/list" screening={data.screening} foldMenu>
      <PageHeader title={`${title} — ${showPaperId(paper.id)}`} breadcrumbs={[{ label: "My Conferences", href: "/dashboard" }, { label: "Submissions", href: confBase }, { label: showPaperId(paper.id), href: back }, { label: forOther ? "Add review on behalf" : editingOther ? "Edit review" : mine?.review ? "Your review" : "Add review" }]}
        actions={<Link href={back} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-xs font-semibold text-ink-soft hover:bg-canvas"><ChevronLeft size="0.875rem" aria-hidden="true" /> Back to review</Link>} />
      <div className="hd-page p-8">
        <PaperSplit title={showPaperId(paper.id)} file={paperFile ?? null} loadUrl={loadUrl} chat={{ id: paper.id, dbId: paper.dbId, title: paper.title, abstract: detail.abstract, keywords: detail.keywords, track: paper.track }}>
          {(open) => (
            <div>
              <PaperHeader paper={paper} acronym={conference.acronym} keywords={detail.keywords} compact={open} file={paperFile ?? null} onFile={(download) => void openFile(download)} />
              {offer && (
                <div role="status" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-white px-4 py-3">
                  <span className="text-xs text-ink-soft">You have an unsent draft{offer.other && offer.author ? <> for <b>{authorName(offer.author)}</b></> : ""}, saved {age(offer.savedAt)}.</span>
                  <span className="flex items-center gap-4">
                    <button type="button" disabled={busy} onClick={discardDraft} className="tap cursor-pointer text-xs font-semibold text-ink-muted hover:text-navy">Discard</button>
                    <button type="button" disabled={busy} onClick={continueDraft} className="tap cursor-pointer text-xs font-bold text-primary hover:underline">Continue draft</button>
                  </span>
                </div>
              )}
              {canChoose && <ReviewAuthorPicker paperDbId={paper.dbId} allowMe={!addingOther} other={other} author={author} disabled={busy} onOther={setOther} onAuthor={setAuthor} />}
              <div style={{ background: "var(--primary-soft)", border: "1px solid var(--primary-soft-border)" }} className="mb-4 flex items-start gap-2 rounded-xl px-3.5 py-2.5">
                <Info size="0.875rem" aria-hidden="true" className="mt-0.5 shrink-0 text-primary" />
                {other ? <p className="text-xs leading-relaxed text-navy">When you submit, {authorReady(author) ? <b>{authorName(author)}</b> : "the person you choose"} is added to this paper as a reviewer and the review is saved as theirs, marked <b>Added by chair</b> for the chairs. They are told by email{author?.added && ", and an account is made for them if they don't have one"}. They can still correct it until the paper has a decision.</p> : forOther ? <p className="text-xs leading-relaxed text-navy">You are adding this review on behalf of <b>{mine?.name}</b>{mine?.email && ` (${mine.email})`}. It is saved as their review, marked <b>Added by chair</b> for the chairs, and they are told by email. They can still correct it until the paper has a decision.{mine?.hasDraft && <b className="mt-1 block text-warning-ink">This reviewer has already started a draft. Submitting replaces it.</b>}</p> : editingOther ? <p className="text-xs leading-relaxed text-navy">You are editing <b>{mine?.name}</b>&apos;s review as the chair. When you save, the reviewer is told that their review was edited.</p> : <p className="text-xs leading-relaxed text-navy">Your review counts like any reviewer&apos;s: it&apos;s part of the average score and shows in <b>Compare reviews</b>, marked <b>Chair</b>. Authors only see your comments if you share them — never your name or scores.</p>}
              </div>
              {detail.abstract && <AbstractCard text={detail.abstract} compact={open} />}
              <PlagiarismReportsCard paperDbId={paper.dbId} compact={open} />
              <div className="space-y-5"><ReviewFormBody form={detail.form} values={values} onChange={change} disabled={busy} onPolish={() => setPolish(true)} /></div>
              <EnhanceReviewDialog open={polish} input={{ review: String(values["f-summary"] ?? ""), title: paper.title, abstract: detail.abstract, ratings: detail.form.flatMap((s) => s.fields).filter((f) => f.type === "score" && Number(values[f.id]) > 0).map((f) => ({ label: f.label, value: Number(values[f.id]) })), submissionId: paper.dbId || undefined }} onApply={(t) => { change("f-summary", t); setPolish(false); }} onClose={() => setPolish(false)} />
              {error && <p role="alert" className="rounded-lg bg-danger-soft px-3.5 py-2.5 text-sm font-medium text-danger-ink">{error}</p>}
              <div style={{ border: "1px solid var(--border)", boxShadow: "0 4px 16px rgba(15,23,42,0.08)" }} className="sticky bottom-4 mt-5 flex flex-wrap items-center justify-between gap-4 rounded-xl bg-white px-4 py-3">
                <span className="flex flex-col">
                  <span style={{ color: complete && !whoMissing ? "var(--success-ink)" : "var(--ink-muted)" }} className="text-xs font-semibold">{complete ? (whoMissing ? "Choose who wrote this review" : "All required fields answered") : `${answered} of ${required.length} required fields answered`}</span>
                  {savedAt && <span className="mt-0.5 flex items-center gap-1 text-[0.6875rem] text-ink-faint"><Check size="0.6875rem" aria-hidden="true" /> Draft saved {age(savedAt)}</span>}
                </span>
                <div className="flex items-center gap-3">
                  <Link href={back} className="tap text-sm font-semibold text-ink-muted transition-colors hover:text-navy">{savedAt ? "Save draft & close" : "Cancel"}</Link>
                  <button type="button" onClick={() => setPreview(true)} disabled={!canSend || busy} style={{ background: canSend ? "var(--primary)" : "var(--muted)", color: canSend ? "#FFFFFF" : "var(--ink-faint)" }} className="flex cursor-pointer items-center gap-1.5 rounded-lg px-5 py-2.5 text-sm font-bold transition-colors disabled:cursor-not-allowed"><FileCheck size="0.9375rem" aria-hidden="true" /> {busy ? "Sending…" : mine?.review ? "Preview and update" : "Preview and submit"}</button>
                </div>
              </div>
            </div>
          )}
        </PaperSplit>
      </div>
      <ReviewPreviewDialog open={preview} form={detail.form} values={values} description={`${showPaperId(paper.id)}${other && authorReady(author) ? ` · review by ${authorName(author)}` : assignmentId && mine ? ` · review by ${mine.name}` : ""} · nothing is saved yet`} submitLabel={mine?.review ? "Update review" : "Submit review"} onSubmit={() => { setPreview(false); void submit(); }} onClose={() => setPreview(false)} />
      <Dialog open={askDraft} onClose={() => setAskDraft(false)} title="Replace the reviewer's draft?" description={`${other && author ? authorName(author) : mine?.name ?? "This reviewer"} has started writing this review but hasn't sent it.`} size="sm">
        <p className="text-sm text-ink-soft">If you submit yours, their draft is replaced and can&apos;t be brought back.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setAskDraft(false)}>Keep their draft</Button>
          <Button onClick={() => void submit(true)}>Replace and submit</Button>
        </div>
      </Dialog>
    </ConferenceShell>
  );
}
