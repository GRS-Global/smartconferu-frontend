/* Review health of one conference (the prototype's reviewHealth.js), from the papers the API
   returns: how many papers sit at each stage, reviewer coverage, late reviews, and the warnings that
   mean the chair may need a hand. Counts only on the conference page; names only on a paper's page. */
import type { AdminReviewer, PaperHealthCounts } from "./services";
import type { Tone } from "./components/ui";

// Stage order and labels match the chair's Peer Review list; keys are the API's.
export const REVIEW_STAGES: { key: string; label: string; tone: Tone }[] = [
  { key: "upload", label: "Upload pending", tone: "neutral" },
  { key: "screening", label: "Plagiarism check", tone: "accent" },
  { key: "needs_reviewers", label: "Needs reviewers", tone: "warning" },
  { key: "awaiting_response", label: "Awaiting acceptance", tone: "secondary" },
  { key: "in_review", label: "In review", tone: "primary" },
  { key: "overdue", label: "Overdue", tone: "danger" },
  { key: "ready", label: "Ready to decide", tone: "success" },
  { key: "decided", label: "Decided", tone: "neutral" },
];
export const STAGE_BY_KEY = Object.fromEntries(REVIEW_STAGES.map((s) => [s.key, s]));

export const STAGE_COLORS: Record<Tone, string> = {
  neutral: "var(--border-strong)",
  accent: "var(--accent)",
  warning: "var(--warning)",
  secondary: "var(--secondary)",
  primary: "var(--primary)",
  danger: "var(--danger)",
  success: "var(--success)",
};

export type ReviewerState = "done" | "active" | "waiting" | "overdue" | "declined";
export const REVIEWER_STATE: Record<ReviewerState, [string, Tone]> = {
  done: ["Review submitted", "success"],
  active: ["Reviewing", "primary"],
  waiting: ["Hasn't accepted the paper", "warning"],
  overdue: ["Overdue", "danger"],
  declined: ["Declined", "neutral"],
};

const today = () => new Date().toISOString().slice(0, 10);

export function reviewerState(r: AdminReviewer): ReviewerState {
  if (r.status === "declined" || r.status === "removed") return "declined";
  if (r.reviewStatus === "submitted" || r.status === "submitted") return "done";
  if (r.dueAt && r.dueAt.slice(0, 10) < today()) return "overdue";
  return r.status === "accepted" ? "active" : "waiting";
}

export const RISK: Record<"high" | "medium" | "ok", [string, Tone]> = { high: ["Needs attention", "danger"], medium: ["Watch", "warning"], ok: ["On track", "success"] };

/** What the conference page shows from the server's counts: coverage, the due date and the warnings. */
export function reviewHealthFrom(c: PaperHealthCounts) {
  const { byStage, overdueReviews, unanswered, reviewDue } = c;
  const daysToDue = reviewDue ? Math.round((new Date(reviewDue).getTime() - new Date(today()).getTime()) / 86_400_000) : null;

  const flags: { tone: Tone; text: string }[] = [];
  if (overdueReviews) flags.push({ tone: "danger", text: `${overdueReviews} review${overdueReviews === 1 ? " is" : "s are"} overdue` });
  if (byStage.needs_reviewers)
    flags.push({
      tone: daysToDue != null && daysToDue <= 14 ? "danger" : "warning",
      text: `${byStage.needs_reviewers} paper${byStage.needs_reviewers === 1 ? " has" : "s have"} no reviewer${daysToDue != null && daysToDue <= 14 ? ` · reviews due ${daysToDue < 0 ? `${-daysToDue} days ago` : `in ${daysToDue} days`}` : ""}`,
    });
  if (unanswered) flags.push({ tone: "warning", text: `${unanswered} assignment${unanswered === 1 ? "" : "s"} not yet accepted by the reviewer` });
  if (byStage.screening) flags.push({ tone: "warning", text: `${byStage.screening} paper${byStage.screening === 1 ? "" : "s"} held at the plagiarism check` });
  if (byStage.ready) flags.push({ tone: "primary", text: `${byStage.ready} paper${byStage.ready === 1 ? " is" : "s are"} ready for a decision` });
  const risk: keyof typeof RISK = flags.some((f) => f.tone === "danger") ? "high" : flags.some((f) => f.tone === "warning") ? "medium" : "ok";

  return {
    papers: c.papers,
    drafts: c.drafts,
    withdrawn: c.withdrawn,
    byStage,
    coverage: c.reviewable ? Math.round((c.fullyAssigned / c.reviewable) * 100) : null,
    fullyAssigned: c.fullyAssigned,
    reviewable: c.reviewable,
    target: c.target,
    overdueReviews,
    unanswered,
    reviewsIn: c.reviewsIn,
    reviewsExpected: c.reviewsExpected,
    decided: byStage.decided,
    reviewDue,
    daysToDue,
    flags,
    risk,
  };
}

export const recommendationLabel = (r: AdminReviewer["recommendation"]) => (r === "accept" ? "Accept" : r === "reject" ? "Reject" : r === "revise" ? "Revise" : null);
