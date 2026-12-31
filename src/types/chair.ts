import { DEFAULT_SUBMISSION_GUIDELINES } from "@/lib/default-guidelines";
import type { HybridDates } from "@/lib/hybrid-dates";

/** One author of a paper, as the chair sees them (the chair is never blind to authors). */
export interface ChairAuthor { name: string; email: string; affiliation: string; country: string; /** The author's further affiliations (institution names), after the primary one. */ otherAffiliations?: string[]; corresponding: boolean; hasAccount: boolean }

/** The chair's screening record of one uploaded version (Initial Check / Plagiarism Check), as stored in `submissions.screening`.
 *  Only the parts the stage logic reads are typed; the rest is kept as it is. */
export interface ScreeningCheck {
  decision?: string; passed?: boolean; editable?: boolean; english?: boolean; /** Within the conference's scope: yes / no, or not decided yet (null / absent). A note only: it does not decide the check. */ scope?: boolean | null; column?: "single" | "double"; pages?: string | number | null;
  comment?: string; emailedAt?: string | null; /** Which values the chair set by hand (the rest are what the PDF showed). */ edited?: Record<string, boolean>;
  autoSet?: boolean; chairSet?: boolean; at?: string; by?: string; other?: Array<{ key?: string; label: string; problem: string }>;
}
export interface ScreeningRecord {
  check?: ScreeningCheck;
  correction?: { reasons?: string[]; note?: string; deadline?: string; at?: string; by?: string; emailedAt?: string | null };
  ithenticate?: unknown;
  /** The iThenticate scores and report files the chair attached (up to two PDFs, stored in the papers bucket; `paths` maps each name to its storage path). */
  /** `similarity` / `ai`: the percentages read from the iThenticate reports; `similarityLabel` / `aiLabel` hold what the report prints when it is not a plain number ("*%", "<1%"). */
  report?: { similarity?: number | null; ai?: number | null; similarityLabel?: string; aiLabel?: string; aiParaphrased?: number | null; file?: string; files?: string[]; at?: string; by?: string };
  outcome?: { kind?: string; reasons?: string[]; note?: string; at?: string; by?: string; deadline?: string; shareReport?: boolean; emailedAt?: string | null };
  paths?: Record<string, string>;
}

/** What the chair's decision menu holds for a paper: where it stands, as the database stores it (`submissions.outcome`). */
export type Outcome = "upload_pending" | "no_decision" | "plagiarism_clear" | "revise" | "waitlist" | "accept" | "registered" | "reject";

/** A submitted paper as its conference's chair sees it. */
/** One reviewer's part of a finished review round (read only). */
export interface PastRoundReviewer {
  name: string; email: string;
  /** The state of the assignment when the round ended ("submitted", "accepted", "assigned", "declined", "removed"). */
  status: string;
  /** The review was sent. */
  sent: boolean; score: number | null; recommendation: string; confidence: string; commentsToAuthor: string; commentsToChair: string; submittedAt: string; due: string;
}
/** A finished review round: the version that was reviewed, the reviewers' work and the decision that closed it. */
export interface PastRound {
  round: number; paperVersion: number | null; endedAt: string;
  /** The decision's name ("Revision"), or "" when none was recorded. */
  decision: string; decisionNote: string;
  averageScore: number | null; submitted: number; reviewers: PastRoundReviewer[];
}

export interface ChairPaper {
  /** The paper's label as people see it ("ISBM-680"). */
  id: string;
  dbId: string;
  conferenceId: string;
  title: string;
  track: string;
  presentationType: string;
  authors: ChairAuthor[];
  /** The paper's keywords (Dashboard › Top topics). */
  keywords: string[];
  submittedAt: string | null;
  lastUpdate: string;
  withdrawn: boolean;
  withdrawnAt: string;
  withdrawnBy: "author" | "chair";
  /** The chair's own state of the paper (not what the authors were told). */
  outcome: Outcome;
  /** The decision type the chair picked (decision_types.id), when it is a decision. */
  decisionTypeId: string | null;
  /** The decision the authors have been sent, or null. */
  notifiedOutcome: Outcome | null;
  /** Active reviewers on the paper (not declined or removed), including the ones still waiting to join the committee. */
  reviewersAssigned: number;
  /** The review round the paper is in (1, then 2 ... after each Revision), the version it reviews, and whether a revised version is waiting for its checks. */
  reviewRound?: number;
  reviewRoundVersion?: number | null;
  roundPending?: boolean;
  /** Reviews sent. */
  reviewsReceived: number;
  /** Average of the sent reviews' overall scores, or null. */
  averageScore: number | null;
  /** Paper versions uploaded. */
  versions: number;
  screening: Record<string, ScreeningRecord>;
  /** Payment and attendance the chair recorded by hand: set while the paper is accepted, else null. */
  registration?: PaperRegistration | null;
}

export type PaymentStatus = "not_paid" | "paid" | "waived";
export type AttendanceMode = "physical" | "virtual";
/** An accepted paper's attendance (`PUT /submissions/{id}/registration`) and how far its authors are with their own payments (each author
 *  pays on their own: Registration page). */
export interface PaperRegistration {
  /** Authors on the paper, and their records that are Paid, Waived and marked Registered. */
  payments: { authors: number; paid: number; waived: number; registered: number };
  /** null: not known yet. */
  attendance: AttendanceMode | null;
  presenterEmail: string | null;
  /** The presenter's name from the author list. */
  presenterName: string | null;
  /** The chair's own note; never shown to authors. */
  note: string | null;
  updatedAt: string | null;
}
export const PAYMENT_LABELS: Record<PaymentStatus, string> = { not_paid: "Not paid", paid: "Paid", waived: "Waived" };
/** How far a paper's authors are with their fees: none, some, or every author Paid or Waived. */
export type PaperPayment = "not_paid" | "partly_paid" | "paid";
export function paperPayment(r: PaperRegistration): PaperPayment {
  const settled = r.payments.paid + r.payments.waived;
  return settled === 0 ? "not_paid" : settled >= r.payments.authors ? "paid" : "partly_paid";
}
/** "Not paid", "2 of 5 paid", "All paid" */
export function paperPaymentLabel(r: PaperRegistration): string {
  const settled = r.payments.paid + r.payments.waived;
  const state = paperPayment(r);
  if (state === "not_paid") return "Not paid";
  if (state === "paid") return r.payments.authors === 1 ? "Paid" : "All paid";
  return `${settled} of ${r.payments.authors} paid`;
}
/** A paper is registered once at least one of its authors paid (or had the fee waived). */
export const paperRegistered = (r: PaperRegistration | null | undefined) => Boolean(r && r.payments.paid + r.payments.waived > 0);
export const ATTENDANCE_LABELS: Record<AttendanceMode, string> = { physical: "Physical", virtual: "Virtual" };
export const attendanceLabel = (a: AttendanceMode | null) => (a ? ATTENDANCE_LABELS[a] : "Not known");

/** The decision types a conference offers (`decision_types`), in the chair's order. */
export interface DecisionType { id: string; label: string; color: string; outcome: Outcome; description: string; /** The status text the author sees ("" = the agreed wording for the outcome; migration 0039). */ authorLabel?: string }

/** The conference's screening limits (Conference Settings › Submissions; the prototype's DEFAULT_CRITERIA when the chair set none). */
export interface ScreeningCriteria { column: "single" | "double" | "either"; minPages: number; maxPages: number; doubleMinPages: number; doubleMaxPages: number; similarityLimit: number; aiLimit: number; correctionDays: number; revisionDays: number }
export const DEFAULT_CRITERIA: ScreeningCriteria = { column: "single", minPages: 8, maxPages: 30, doubleMinPages: 4, doubleMaxPages: 15, similarityLimit: 20, aiLimit: 20, correctionDays: 7, revisionDays: 10 };

/** What the PDF itself showed when it was uploaded (`submission_files.auto_check`). */
export interface AutoCheck { status?: "running" | "done" | "failed"; pages?: number; editable?: boolean; english?: boolean; column?: "single" | "double"; confidence?: { column?: string; english?: string }; missing?: string[]; error?: string;
  /** When the check ran, where each value came from ("rules" or "ai"), the AI's one-line note, a failed AI step, and how long it took (ms). */
  at?: string; source?: { column?: string; english?: string }; aiNote?: string; aiError?: string; ms?: number }
/** One uploaded version of a paper (version n = the n-th paper file). */
export interface ScreeningFile { n: number; name: string; uploadedAt: string; auto: AutoCheck | null; storagePath: string | null }

export interface ChairConference {
  /** The conference's database id (the email server asks for it). */
  dbId: string;
  /** The Call for Papers' state (`cfps.status`), or null when the conference has none. */
  cfpStatus: "draft" | "review" | "published" | "closed" | null;
  papers: ChairPaper[];
  decisionTypes: DecisionType[];
  criteria: ScreeningCriteria;
  /** Which screening steps the conference runs (Conference Settings › Submissions); both are on unless the chair switched one off. */
  /** `scopeCheck`: the Initial Check list has a Scope column (Conference Settings › Submissions); on unless switched off. */
  screening: { initialCheck: boolean; plagiarism: boolean; scopeCheck?: boolean };
}

/** One reviewer on a paper, with the review they sent (the chair reads reviews, confidential comments included). */
export interface ChairReview {
  id: string;
  score: number | null;
  confidence: string;
  commentsToAuthor: string;
  commentsToChair: string;
  /** The chair chose to send the comments to the authors with the decision (no name, no score). */
  shared: boolean;
  submittedAt: string;
  /** A chair added this review on the reviewer's behalf. */
  enteredByChair?: boolean;
  /** The review form's answers by field id. */
  answers: Record<string, unknown>;
}
export interface ChairReviewer {
  assignmentId: string;
  reviewerId: string;
  name: string;
  email: string;
  /** "pending": assigned, not accepted yet; "accepted": reviewing. */
  response: "pending" | "accepted";
  assignedAt: string;
  /** When the review is due (YYYY-MM-DD): the chair's date for this reviewer, else the conference's review deadline, else "". */
  due: string;
  /** The chair reviewing the paper themselves. */
  byChair: boolean;
  /** The reviewer has not accepted the committee invitation yet. */
  awaitingInvite: boolean;
  review: ChairReview | null;
  /** The reviewer has started a draft they haven't sent. */
  hasDraft?: boolean;
  /** An open "Ask for more time" from this reviewer, for the chair to approve or decline (migration 0043). Absent when none. */
  extension?: { id: string; date: string; reason: string; at: string } | null;
}
export interface DeclinedReviewer { name: string; reason: string; at: string }
export interface ChairFile { name: string; uploadedAt: string; storagePath: string | null }

/** One paper with everything its chair pages need. */
export interface ChairPaperDetail {
  paper: ChairPaper;
  /** The review form this conference uses (the chair's own, else the default). */
  form: import("@/features/reviewer/form-schema").ReviewSection[];
  /** The paper's conference as its chair sees it (decision types, screening steps). */
  data: ChairConference;
  abstract: string;
  keywords: string[];
  files: ChairFile[];
  supporting: ChairFile[];
  reviewers: ChairReviewer[];
  declined: DeclinedReviewer[];
  /** The finished review rounds, oldest first (read only). */
  pastRounds?: PastRound[];
  /** The conference shares reviewer feedback with the authors (Review settings > Share results to authors); when off, "Share with author" does nothing. */
  shareResults?: boolean;
  /** "Number of reviewers per paper" (Review settings): fewer reviewers than this is only warned about when deciding, never blocked. */
  reviewersTarget?: number;
  /** The chair's note that went (or goes) with the decision. */
  /** An open "Ask author to fix" (migration 0044): what, by when, and when it was asked; null when none. */
  fixRequest?: { issue: string; fixBy: string; at: string } | null;
  decisionNote: string;
  /** When the authors were told ("Oct 20, 2026"), or "". */
  notifiedAt: string;
}

/** What the Peer Review list needs besides the papers: each paper's reviewers (with the reviews they sent) and the ones who declined. */
export interface ReviewBoard {
  /** Reviewers wanted per paper (the conference's Review setting; the database does not keep it, so the prototype's default of 2). */
  target: number;
  /** The conference's review deadline (YYYY-MM-DD), or "". */
  deadline: string;
  /** By the paper's database id. */
  papers: Record<string, { reviewers: ChairReviewer[]; declined: DeclinedReviewer[]; pastRounds?: PastRound[] }>;
}

/** Someone on the conference's reviewer committee (`conference_members`, role reviewer). */
export interface PoolReviewer {
  memberId: string;
  /** Their account, once they have one (the invitation links to it when they sign up). */
  userId: string | null;
  name: string;
  email: string;
  /** The institution on their profile ("" when unknown, e.g. invited without an account): the conflict check compares it with the authors'. */
  affiliation?: string;
  /** Their profile photo address ("" when they have none or have no account yet). */
  photoUrl?: string;
  /** The tracks the chair scoped them to (empty: all tracks). */
  tracks: string[];
  /** "invited": has not accepted the committee invitation yet. */
  status: "invited" | "active" | "declined";
  invitedAt: string;
}
export interface ReviewerPool { reviewers: PoolReviewer[]; /** The conference's tracks, for scoping a reviewer. */ tracks: string[] }
export interface InviteResult { memberId: string; userId: string | null; created: boolean }

/** One thing somebody did in a conference (Settings › Activity Logs). The database keeps no activity log yet, so this is empty outside mock mode. */
/** One page of a log read from the server, newest first; `next` is the cursor of the next (older) page, null at the end. */
export interface LogPage<T> { rows: T[]; next: string | null }

export interface ChairActivityLog {
  id: string; datetime: string; actorName: string; actorRole: "chair" | "author" | "reviewer" | "system";
  action: string; module: string; description: string; status: "success" | "failed";
  /** Shown only to the chair: who the reviewer was (kept out of `description`, as reviews are blind). */
  reviewerName?: string; previousValue?: string; newValue?: string;
}

/** One email the platform sent for a conference (`email_log`), as its chairs read it in Email Logs. */
export interface ChairEmailLog {
  /** Bcc recipients: the email log keeps one recipient per row and no Bcc, so this is empty (the prototype's Bcc column shows "—"). */
  bcc?: Array<{ name: string; email: string }>;
  id: string;
  createdAt: string;
  event: string;
  template: string;
  toEmail: string;
  toName: string;
  recipientType: string;
  /** The template's key ("screeningCorrection") and the paper the email was about (its database id), when it had one. */
  templateKey?: string;
  submissionId?: string;
  subject: string;
  /** The HTML that was sent. */
  body: string;
  /** "queued": waiting to go out (or being sent) right now. */
  status: "sent" | "failed" | "queued";
  /** Why a failed email failed. */
  error: string;
}

/** One of the platform's emails (`email_templates`): what it is, when it goes out and its default text. */
export interface PlatformTemplate { key: string; module: string; role: string; label: string; sendType: string; trigger: string; recipients: string; subject: string; body: string; /** The merge fields this email really fills (own backend); absent = not declared, the editor offers its general list. */ fields?: string[]; alsoFilled?: string[];
  /** When the wording depends on the case: this email's versions (each its own template, key "<email>__<id>"; the first is this one), shown as tabs. */
  versions?: TemplateVersion[];
  /** The Initial Check correction email: the chair can add reasons (versions) of their own to it. */
  canAddVersions?: boolean;
  /** Initial Check / Plagiarism Check emails (own backend): the conference sends the author's latest paper (PDF) with this email. Absent = the email cannot. */
  attachPaper?: boolean }
/** One version of an email: which template holds its words, its tab name and when it is sent. */
export interface TemplateVersion { key: string; label: string; hint: string; /** A reason this conference added (it can be renamed and deleted). */ custom?: boolean }
/** The conference's own copy of an email (`conference_email_templates`); a custom email has a key like "custom:<id>". */
export interface ConferenceTemplate { key: string; label: string; enabled: boolean; subject: string; body: string; custom: boolean }
export interface EmailTemplates { platform: PlatformTemplate[]; mine: Record<string, ConferenceTemplate> }

/** The review period and what reviewers are promised (`conferences.settings.reviewTimeline`; the prototype's reviewTimelineOf). */
export interface ReviewTimeline { opensAt: string; closesAt: string; reviewDays: number; reminder1Enabled: boolean; reminder1Days: number; reminder2Enabled: boolean; reminder2Days: number }
export const DEFAULT_REVIEW_TIMELINE: ReviewTimeline = { opensAt: "", closesAt: "", reviewDays: 14, reminder1Enabled: true, reminder1Days: 3, reminder2Enabled: true, reminder2Days: 0 };
export type ReviewMode = "double_blind" | "single_blind" | "open";
/** A reviewer's load limits (`conference_settings`, migration 0028) and the review mode (`conferences.review_mode`, which the database already enforces: in double-blind reviewers never see the authors). */
export interface ReviewLimits { reviewersPerPaper: number; maxPapersPerReviewer: number | null; reviewMode: ReviewMode }
export const DEFAULT_REVIEW_LIMITS: ReviewLimits = { reviewersPerPaper: 2, maxPapersPerReviewer: null, reviewMode: "double_blind" };
/** Paper Presentation is always on; Workshop and Poster Presentation are off until the chair switches them on. */
export const PRESENTATION_OPTIONS = ["Paper Presentation", "Workshop", "Poster Presentation"] as const;
export const DEFAULT_PRESENTATION_TYPES: string[] = ["Paper Presentation"];
export interface ConferenceTrack { id: string; name: string; description: string }
/** Everything the Conference Settings pages edit that lives outside the papers. `stored` is false until migration 0028_conference_settings.sql is run (limits and presentation types then show their defaults and cannot be saved). */
/** The Submissions settings the prototype has beyond tracks and types (`conferences.settings.submissionPolicy`). The server enforces the deadline and the published CFP; these are recorded for the conference and read by the screens that use them. */
export interface SubmissionPolicy {
  accepting: boolean; opensAt: string; allowUpdates: boolean; allowMultiple: boolean; editAfterAccept: boolean;
  idFormat: "numeric" | "prefixed"; startNumber: number | null; maxSubmissions: number | null; maxPerAuthor: number | null;
  guidelines: string; tracksOn: boolean; typesOn: boolean;
}
export const DEFAULT_SUBMISSION_POLICY: SubmissionPolicy = { accepting: true, opensAt: "", allowUpdates: true, allowMultiple: true, editAfterAccept: false, idFormat: "numeric", startNumber: null, maxSubmissions: null, maxPerAuthor: null, guidelines: DEFAULT_SUBMISSION_GUIDELINES, tracksOn: true, typesOn: true };
/** The Review settings toggles beyond the limits and the review mode (`conferences.settings.reviewPolicy`). `hiddenFields` are review-form field ids reviewers do not see. */
export interface ReviewPolicy { abstractFirst: boolean; presenterRequired: boolean; shareResults: boolean; hiddenFields: string[];
  /** After a Revision, the new version goes back to the reviewers of the earlier one by itself once it has cleared its checks (default off: the chair sends it; on: it goes by itself). */
  sameReviewersForRevision: boolean }
export const DEFAULT_REVIEW_POLICY: ReviewPolicy = { abstractFirst: true, presenterRequired: true, shareResults: true, hiddenFields: [], sameReviewersForRevision: false };
/** The automatic reminders to authors who owe a corrected (Initial Check) or revised (Plagiarism Check) version: like the review reminders, N days before the
 *  deadline the chair gave and on its last day (0). The days the authors get are the screening criteria's correctionDays / revisionDays. */
export interface ScreeningReminder { reminder1Enabled: boolean; reminder1Days: number; reminder2Enabled: boolean; reminder2Days: number }
export interface ScreeningReminders { initialCheck: ScreeningReminder; plagiarism: ScreeningReminder }
export const DEFAULT_SCREENING_REMINDER: ScreeningReminder = { reminder1Enabled: true, reminder1Days: 3, reminder2Enabled: true, reminder2Days: 0 };
export const DEFAULT_SCREENING_REMINDERS: ScreeningReminders = { initialCheck: DEFAULT_SCREENING_REMINDER, plagiarism: DEFAULT_SCREENING_REMINDER };

export interface ConferenceSettings { timeline: ReviewTimeline; limits: ReviewLimits; presentationTypes: string[]; tracks: ConferenceTrack[]; stored: boolean; /** Reminders to authors from the screening pages (absent in the other data sources: the defaults). */ screeningReminders?: ScreeningReminders; submission: SubmissionPolicy; review: ReviewPolicy }

/** The conference's own details a chair edits in Conference Settings (`conferences`; dates are YYYY-MM-DD, "" when not set). */
/** A chair's request to move the license date, and what the Super Admin answered (`license_requests`, migration 0035). */
export interface LicenseRequest { id: string; requestedDate: string; reason: string; status: "pending" | "approved" | "declined" | "withdrawn"; decisionReason: string; newExpiry: string; createdAt: string }
/** A chair's request to have an archived conference deleted, and what the Super Admin answered (`conference_deletion_requests`, migration 0013). */
export interface DeletionRequest { status: "pending" | "approved" | "rejected" | "cancelled"; reason: string; adminNote: string }
/** What the Call for Papers already has, for the Conference Details rail: how many CFP managers, and whether the publishing intent is written. */
export interface CfpFacts { managers: number; publishing: boolean; description: boolean; /** The CFP waits for the Super Admin: what it shows is locked (own backend). */ inReview?: boolean }

export interface ConferenceInfo {
  name: string; acronym: string; about: string; webPage: string; contactEmail: string; primaryArea: string; secondaryArea: string;
  startDate: string; endDate: string; mode: "in_person" | "virtual" | "hybrid" | ""; venue: string; city: string; state: string; country: string;
  /** Hybrid only (`conferences.details`): the in-person and the virtual event's own dates; startDate / endDate then cover both. */
  hybridDates?: HybridDates;
  submissionDeadline: string; reviewDeadline: string;
  /** Kept in `conferences.details` (the prototype's DETAIL_KEYS). `status` is read-only here. */
  timezone: string; abstractDeadline: string; summary: string; /** The summary was written by AI from the description and not edited since: it is written again when the description changes. */ summaryAuto?: boolean; language: string; replyEmail: string; smartConfEmail: string; topics: string[]; status: string;
  /** The venue's address, postal code and the pin's coordinates (in `conferences.details`; the map picker fills them). */
  address: string; postalCode: string; lat: number | null; lng: number | null;
  /** The conference logo: its public address and its path in the `public` storage bucket ("" = none, the monogram is used). */
  logoUrl: string; logoPath: string;
  /** The day the conference was created, and the day its license ends when Smartconferu has set one ("" = 30 days from creation). */
  createdAt: string; licenseExpiry: string;
}

/** The review form and the reviewers' instructions of a conference (`conference_forms` and `conference_settings`, migration 0028). `custom` is false while the standard form is used. */
export interface ReviewSetup { form: import("@/features/reviewer/form-schema").ReviewSection[]; custom: boolean; instructions: string; /** What reviewers read: the written text or the attached PDF (migration 0038). */ instructionsMode: "html" | "pdf"; instructionsPdf: InstructionsPdf | null }
/** A reviewer-instructions PDF: its own file name and its address. `load` (own backend): the file needs sign-in, so it is read through the API and `url`
    only tells two files apart. */
export interface InstructionsPdf { name: string; url: string; load?: () => Promise<Blob> }

/** A page of the chair's paper list, worked out by the server (`GET conferences/:id/chair-papers`). */
export type PaperStage = "all" | "initial" | "plagiarism" | "review" | "decision" | "registration" | "withdrawn";
export type PaperSortKey = "id" | "submittedAt" | "updatedAt" | "reviewProgress" | "avgScore";
export interface PaperQuery {
  stage: PaperStage;
  sort: PaperSortKey | null;
  dir: "asc" | "desc";
  /** Column filters by key (id, title, track, type, status, decision, submittedAt, updatedAt, reviewProgress, avgScore, payment, attendance, presenter); empty or "all" = none. */
  filters: Record<string, string>;
  /** "Submitted between" (yyyy-mm-dd, empty = no limit). */
  from: string;
  to: string;
  /** Another list than Submissions: "initial" = the Initial Check list, with its own filters (`initial`: id, title, submitted, editable, english, scope, column, length, decision, email; "all" = none). */
  list?: "initial" | "plagiarism" | "peer";
  initial?: Record<string, string>;
  /** The Peer Review list: the bucket (`filter`), track, id / title search, reviewers / due / score / decision / initial check (`ic`) / plagiarism (`pl`) filters, the papers just worked on (`keep`), and its own sort. */
  peer?: { filter: string; track: string; id: string; title: string; /** One box for the paper id, title and track. */ q?: string; reviewers: string; due: string; score: string; /** Only papers with a review SENT on a day inside from..to (yyyy-mm-dd, empty = no limit). */ sentFrom?: string; sentTo?: string; decision: string; ic: string; pl: string; keep: string[]; sort: "id" | "avg" | "due" | null; /** Only these papers (database ids), whatever the filters say: how the bulk actions read the selected papers. */ only?: string[] };
  /** The Plagiarism Check list's own filters (id, title, submitted, initial, report, figures, decision, email) and which group: in the step (default) or not cleared by the initial check. */
  plagiarism?: Record<string, string>;
  group?: "in" | "out";
}
/** The Peer Review list's counts and what its page needs beside the rows (the buckets and chips, track and screening options, the papers that need a decision, the decisions not sent, the overdue reviews and every reviewer's load). */
export interface PeerFacets {
  target: number;
  deadline: string;
  buckets: Record<string, number>;
  tracks: string[];
  icCounts: Record<string, number>;
  icTotal: number;
  plCounts: Record<string, number>;
  plTotal: number;
  ready: Array<{ id: string; avg: number | null }>;
  acceptedNow: number;
  decidedNow: number;
  unsent: Array<{ id: string; paperId: string; title: string; typeLabel: string; shared: number }>;
  overdueReviews: Array<{ id: string; paperId: string; assignmentId: string; name: string }>;
  askingForTime: number;
  loads: Record<string, number>;
  /** With a sent-between range: reviews sent in it, by how many reviewers, on how many papers (the papers the list shows, without the range itself). */
  sent?: { reviews: number; reviewers: number; papers: number };
}
/** The Plagiarism Check list's counts: papers in the step per decision (and overdue), the papers the initial check has not cleared, and every paper by its initial check decision. */
export interface PlagFacets { decisions: Record<string, number>; overdue: number; all: number; notPassed: number; initial: Record<string, number>; everyone: number }
/** The Initial Check list's counts over every paper on it, whatever the filters. */
export interface InitialFacets { decisions: Record<string, number>; all: number; toSend: number; overdue: number }
export interface PaperFacets {
  stages: Record<PaperStage, number>;
  /** The dropdown options under the column titles, for the papers of the chosen stage. */
  options: Record<string, Array<{ value: string; count: number }>>;
  registration: { payment: Record<string, number>; attendance: Record<string, number> };
}
/** One row of Peer Review > Manage > Reviews: a reviewer of a paper, their status and (once sent) their review. */
export interface ReviewRow {
  key: string;
  paperId: string;
  paperDbId: string;
  title: string;
  reviewer: string;
  /** The chair's decision on the paper, as the Decision column names it; null while there is none. */
  decision?: string | null;
  reviewerEmail?: string | null;
  reviewerFirstName?: string | null;
  reviewerLastName?: string | null;
  state: "done" | "active" | "waiting" | "invite" | "overdue";
  review: { submittedAt: string | null; score: number | null; confidence: string | null; commentsToAuthor?: string | null; answers: Record<string, unknown> } | null;
}
/** `from` / `to` (YYYY-MM-DD, or ""): only reviews that were SENT inside the range. */
export interface ReviewRowsQuery { search: string; status: string; reviewer: string; dir: "asc" | "desc" | null; from: string; to: string }
export interface ReviewRowsPage { total: number; all: number; offset: number; rows: ReviewRow[]; reviewers: string[] | null; /** With a date range: reviews sent in it, by how many reviewers, on how many papers. */ sent?: { reviews: number; reviewers: number; papers: number } | null }
/** One committee member on the Reviewers page: their papers (with where each stands) and workload. */
export interface ReviewerRow {
  memberId: string;
  userId: string | null;
  name: string;
  email: string;
  affiliation: string;
  tracks: string[];
  status: "invited" | "active" | "declined";
  invitedAt: string;
  papers: Array<{ paperId: string; paperDbId: string; assignmentId: string; title: string; state: "done" | "active" | "waiting" | "invite" | "overdue"; due: string; submittedAt: string | null; decided: boolean }>;
  assigned: number;
  done: number;
  reviewStatus: "not_started" | "in_progress" | "completed";
  sent: number;
  onTime: number;
  rate: number | null;
  overdueNow: number;
}
export interface ReviewerRowsQuery { search: string; track: string; load: string; ontime: string; status: string; sort: "name" | "assigned" | "ontime" | null; dir: "asc" | "desc" }
export interface ReviewerRowsPage { total: number; all: number; offset: number; rows: ReviewerRow[]; canAssign: boolean }
export interface PaperPageResult {
  /** Papers that match (all pages), and every paper of the conference. */
  total: number;
  all: number;
  offset: number;
  papers: ChairPaper[];
  /** The page's papers' uploaded versions, by paper label (what "Download papers" needs). */
  files: Record<string, ScreeningFile[]>;
  /** The page's papers' reviewers (only when asked for). */
  board: ReviewBoard | null;
  facets: PaperFacets | null;
  /** The Initial Check list's counts (with `facets`, `list: "initial"`). */
  initial: InitialFacets | null;
  /** The Plagiarism Check list's counts (with `facets`, `list: "plagiarism"`). */
  plag: PlagFacets | null;
  /** The Peer Review list's counts (with `facets`, `list: "peer"`). */
  peer: PeerFacets | null;
}

/** The chair's Dashboard in short (GET /conferences/{id}/chair-papers/dashboard): the figures and short lists the page draws, so the browser never
 *  reads the conference's papers. */
export interface ChairDashboard {
  /** Submitted papers, withdrawn included. */
  submitted: number;
  /** Papers per stage card, by stage key. */
  stageCounts: Record<string, number>;
  accepted: number;
  /** Accepted papers with a fee paid or waived (or the decision "Registered"). */
  registered: number;
  rejected: number;
  /** Papers with a decision of any kind (accept, reject, revise ...): the Peer Review "Decided" bucket. */
  decisions: number;
  /** Papers still in the conference (not withdrawn). */
  active: number;
  /** Reviewers on papers / reviews in. */
  expected: number;
  received: number;
  needs: number;
  /** Papers in the "In progress" bucket (reviews being written) and the reviews still to come on them. */
  inProgress: number;
  waitingReviews: number;
  /** Papers with all the reviewers they need (or decided already), and the "reviewers per paper" target. */
  covered: number;
  target: number;
  ready: number;
  queue: { total: number; items: Array<{ id: string; paperId: string; title: string; decide: boolean; reviewers: number }> };
  /** Papers by average score rounded to 1..5 (index 0 = 1). */
  scoreBuckets: number[];
  scored: number;
  overall: number | null;
  tally: Record<"Accept" | "Re-review" | "Reject", number>;
  reviewsIn: number;
  borderline: { total: number; items: Array<{ id: string; paperId: string; title: string; avg: number | null; split: boolean }> };
  /** Papers submitted per day (yyyy-mm-dd, UTC). */
  submittedDays: Array<{ day: string; count: number }>;
  recent: Array<{ id: string; paperId: string; title: string; authors: string[]; statusKey: string; reviewers: number; reviewsIn: number }>;
  topics: Array<{ topic: string; count: number }>;
  /** Papers and finished reviews per reviewer (`u:<user id>` / `m:<member id>`). */
  workload: Record<string, { assigned: number; done: number }>;
  /** The reviewer committee in figures (own backend: the server works them out, so no reviewer is read). Other sources leave it out and the page uses the pool. */
  reviewers?: { total: number; top: Array<{ name: string; assigned: number; done: number }>; withLoad: number; heaviest: number; lightest: number; loadTotal: number };
  everyPaperHasReviewers: boolean;
  everyPaperDecided: boolean;
  everyDecisionSent: boolean;
}

/** A conference's own mail server (Conference Settings › Email Server). The password is never read back: `passwordSet` only says one is saved. */
export interface ConferenceSmtp {
  configured: boolean;
  host: string;
  port: number | null;
  secure: boolean;
  username: string;
  passwordSet: boolean;
  fromName: string;
  fromEmail: string;
  replyTo: string;
  /** The conference sends its emails through this server. */
  enabled: boolean;
  /** When a test email last got through ("" = never, or the connection was changed since). */
  verifiedAt: string;
  /** The newest delivery problem through this server ("" = none). */
  lastError: string;
  lastErrorAt: string;
}
/** What the chair types. `password` empty keeps the saved one. */
export interface ConferenceSmtpForm { host: string; port: number; secure: boolean; username: string; password: string; fromName: string; fromEmail: string; replyTo: string }

/** Someone the chair adds a review for. */
export interface ReviewPerson { firstName: string; lastName: string; email: string }
/** The people found for "Who wrote this review?"; `blocked` says why one can't be chosen, `full` why nobody new fits on the paper. */
export interface ReviewerSearch { people: (ReviewPerson & { name: string; affiliation: string | null; onCommittee: boolean; blocked: string | null })[]; full: string | null }
