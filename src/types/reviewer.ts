/** A paper assigned to the signed-in reviewer, as that reviewer sees it. Authors are never part of it: the review is double-blind
 *  (the prototype's default, and the only mode its database setup uses), and nothing here ever needs them. */
export interface ReviewerPaper {
  /** The paper's label as people see it ("ISBM-680"). */
  id: string;
  /** The database id of the paper. */
  dbId: string;
  /** The database id of this reviewer's assignment to it. */
  assignmentId: string;
  /** The conference's slug. */
  conferenceId: string;
  title: string;
  abstract: string;
  track: string;
  presentationType: string;
  keywords: string[];
  /** "pending": the chair assigned it and the reviewer has not answered yet; "accepted": they are reviewing it. */
  response: "pending" | "accepted";
  /** When the chair assigned it ("Aug 19, 2026"). */
  assignedOn: string;
  /** When the review is due (YYYY-MM-DD): the chair's own date for this reviewer, else the conference's review deadline, else an estimate from its start date. */
  due: string;
  /** The review the reviewer has sent (null while it is a draft or not started). */
  review: { score: number | null; submittedAt: string } | null;
  /** A draft is saved. */
  draft: boolean;
  withdrawn: boolean;
  /** The review round the paper is in (2 or more: the author revised it and it came back), and the version this round reviews. */
  round?: number;
  paperVersion?: number | null;
  /** The reviewer's latest "Ask for more time" (migration 0043): the date asked for, why, when, and whether the chair has answered. Absent when none was made. */
  extension?: { date: string; reason: string; at: string; status: "pending" | "approved" | "declined" } | null;
}

/** What the reviewer's pages are built from: the papers they hold, and how many invitations they turned down. */
export interface ReviewerAssignments {
  papers: ReviewerPaper[];
  /** Assignments the reviewer declined (they are no longer on the list). */
  declined: number;
}

/** The reviewer's own list read one page at a time (`GET /me/review-assignments/rows`): the server filters, sorts and counts. */
export type ReviewStatusName = "respond" | "overdue" | "draft" | "todo" | "sent" | "closed";
export interface ReviewerPageQuery {
  /** The counts strip: all, respond (needs a response), todo (pending), sent (reviewed). */
  tab?: "all" | "respond" | "todo" | "sent";
  /** Only the papers the reviewer accepted (the Dashboard list). */
  accepted?: boolean;
  /** The cards' search. */
  search?: string;
  /** The table's column filters. */
  id?: string;
  title?: string;
  due?: "overdue" | "week" | "none";
  status?: ReviewStatusName;
  score?: "scored" | "none";
  paperNo?: number;
  /** "status" (what needs the reviewer first), "statusdue" (then the soonest deadline) or a table column. */
  sort?: "status" | "statusdue" | "id" | "due" | "score";
  dir?: "asc" | "desc";
}
export interface ReviewerFacets {
  total: number;
  declined: number;
  counts: Record<ReviewStatusName, number>;
  accepted: number;
  sent: number;
  averageScore: number | null;
  /** The conference is over. */
  finished: boolean;
  /** Every accepted paper still to review that has a due date (the calendar file). */
  calendar: Array<{ paperId: string; title: string; due: string }>;
}
export interface ReviewerPage {
  papers: ReviewerPaper[];
  /** Papers matching the filters (all pages). */
  total: number;
  facets: ReviewerFacets;
  /** The paper to review next, whatever the filters. */
  next: ReviewerPaper | null;
}

export const DECLINE_ASSIGNMENT_REASONS = ["Conflict of interest", "Outside my expertise", "Not enough time", "Other"] as const;

/** The answers on a review form, keyed by the form field's id (the prototype's own keys: "f-score", "f-to-author", …). */
export type ReviewValues = Record<string, string | number | string[] | boolean | null | undefined>;

/** A file of the paper the reviewer may open. `storagePath` is only ever used to ask for a short-lived link. */
export interface ReviewFile { name: string; uploadedAt: string; storagePath: string | null }

/** The reviewer's own part in an earlier review round (read only). */
export interface PreviousRound {
  round: number; paperVersion: number | null; endedAt: string;
  /** What the chair decided that round ("Revision"), or "". */
  decision: string;
  review: { status: string; score: number | null; recommendation: string; confidence: string; commentsToAuthor: string; commentsToChair: string; submittedAt: string } | null;
}

/** Everything the review form of one paper needs. */
export interface ReviewDetail {
  paper: ReviewerPaper;
  /** The review form this conference uses (the chair's own, else the default). */
  form: import("@/features/reviewer/form-schema").ReviewSection[];
  /** The chair's instructions for reviewers, or "" for the standard text. */
  instructions: string;
  /** Whether reviewers read the text or the attached PDF, and the PDF (migration 0038). */
  instructionsMode: "html" | "pdf";
  instructionsPdf: import("./chair").InstructionsPdf | null;
  /** The saved answers: the unsent draft if there is one (it is newer), else the sent review's. */
  values: ReviewValues;
  /** "submitted" once the reviewer has sent it; "draft" while only a draft is saved; "none" before. */
  state: "none" | "draft" | "submitted";
  /** The paper's files, oldest first (the last is the version reviewers read). */
  files: ReviewFile[];
  /** The reviewer's own reviews in the earlier rounds, oldest first (after a Revision the paper comes back for a new round). */
  previousRounds?: PreviousRound[];
  /** Why the form is closed (3 days after the review period), or null. A sent review is never affected. */
  lockedReason?: string | null;
  /** The decision the chair has sent to the authors (reviewers hear it when the authors do), or null. A decided paper's review is locked. */
  decision: { label: string; color?: string } | null;
}
