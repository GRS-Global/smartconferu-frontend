import { score1 } from "@/lib/score";
import { api, apiBlob, ApiError, privateFile, publicFileUrl, writeVersion } from "@/lib/api-client";
import type { ReviewValues } from "@/types/reviewer";
import { PEER_REVIEW_FORM, PROTECTED_FIELD_IDS, sectionsFromStored } from "@/features/reviewer/form-schema";
import { extrasFromStored } from "@/types/author-submission";
import {
  type PastRound, type ReviewerSearch, DEFAULT_CRITERIA, DEFAULT_PRESENTATION_TYPES, DEFAULT_REVIEW_LIMITS, DEFAULT_REVIEW_POLICY, DEFAULT_REVIEW_TIMELINE, DEFAULT_SCREENING_REMINDER, DEFAULT_SUBMISSION_POLICY,
  type CfpFacts, type SubmissionPolicy, type ChairAuthor, type ChairConference, type ChairPaper, type InitialFacets, type PlagFacets, type PeerFacets, type ReviewRow, type ReviewerRowsPage, type PaperFacets, type PaperPageResult, type PaperQuery, type ChairPaperDetail, type PaperRegistration, type ChairReviewer, type DeclinedReviewer, type ReviewBoard, type ScreeningFile, type ConferenceInfo, type ConferenceSettings, type DecisionType, type DeletionRequest,
  type ConferenceSmtp, type ChairEmailLog, type ChairActivityLog, type ChairDashboard, type LogPage, type LicenseRequest, type ConferenceTemplate, type EmailTemplates, type InviteResult, type Outcome, type PoolReviewer, type ReviewerPool, type ScreeningCriteria, type ScreeningReminder, type ScreeningReminders, type ScreeningRecord,
} from "@/types/chair";
import type { AssignResult, ChairService, ReportReading } from "../chair";
import { ServiceError } from "../errors";
import { EMPTY_HYBRID_DATES, hybridDetails, readHybridDates, type HybridDates } from "@/lib/hybrid-dates";
import { isValidEmail } from "@/lib/email";
import { setPaperIdFormat } from "@/lib/paper-id";

/* The Chair workspace through the own backend: the conference (details, settings, reviewer pool, logo, archive and deletion, the overview the workspace frame reads)
   and its papers (the paper page, reviewers and reviews, screening, decisions, "Ask author to fix", tracks, deleting). Still answering "not available yet": the license requests. Every `:conferenceId` in a path may be the conference's slug. Backend/src/modules/conferences + reviews + submissions. */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const str = (v: unknown) => (typeof v === "string" ? v : "");
const isoDay = (ts: string | null | undefined) => (ts ? ts.slice(0, 10) : "");
const label = (ts: string | null | undefined) => (ts ? new Date(ts).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "");
const nul = (v: string) => (v.trim() === "" ? null : v.trim());
const rec = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

/* ---------------------------------------------------------------- backend shapes (only what is read) */

interface ActivityPageDto { entries: ActivityRow[]; nextBefore: string | null }
interface ActivityRow { id: string; at: string; actorName: string; actorRole: "chair" | "author" | "reviewer" | "system"; action: string; module: string; description: string; status: "success" | "failed"; reviewerName: string | null; previousValue: string | null; newValue: string | null }
interface LicenseRow { id: string; requestedDate: string; reason: string | null; status: LicenseRequest["status"]; decisionReason: string | null; newExpiry: string | null; createdAt: string }
const toLicense = (r: LicenseRow): LicenseRequest => ({ id: r.id, requestedDate: r.requestedDate, reason: r.reason ?? "", status: r.status, decisionReason: r.decisionReason ?? "", newExpiry: r.newExpiry ?? "", createdAt: r.createdAt });

interface TemplatesResponse {
  /** label: the heading this conference sends the email with (its own wording, else the default); defaultLabel: the platform heading, which is also the email's name. */
  templates: Array<{ key: string; module: string | null; role: string | null; label: string; defaultLabel?: string; sendType: string | null; triggerText: string | null; recipients: string | null; subject: string; body: string; fields?: string[] | null; alsoFilled?: string[]; versions?: Array<{ key: string; label: string; hint: string; custom?: boolean }>; canAddVersions?: boolean; attachPaper?: boolean; enabled: boolean; customized: boolean; defaultSubject: string; defaultBody: string }>;
  customEmails: Array<{ key: string; name: string; enabled: boolean; subject: string; body: string }>;
  /** The reasons this conference added to emails that allow it ("<email>__x_<id>"). */
  versionTemplates?: Array<{ key: string; name: string; enabled: boolean; subject: string; body: string }>;
}
interface EmailLogPage { data: Array<{ id: string; event: string; templateKey: string; templateLabel: string | null; submissionId: string | null; toEmail: string; toName: string | null; recipientType: string | null; subject: string; body: string | null; status: string; error: string | null; createdAt: string }>; nextCursor: string | null }

interface ConferenceResponse {
  id: string; slug: string; acronym: string; title: string; about: string | null; mode: string | null; venue: string | null; city: string | null; state: string | null; country: string | null;
  webPage: string | null; contactEmail: string | null; primaryArea: string | null; secondaryArea: string | null; startDate: string | null; endDate: string | null;
  submissionDeadline: string | null; reviewDeadline: string | null; reviewMode: string; details: Record<string, unknown> | null; status: string; logoPath: string | null; createdAt: string;
  settings: Record<string, unknown> | null; deletionRequest: { status: string; reason: string; adminNote: string | null } | null; cfpStatus: string;
}
interface MemberResponse { id: string; role: string; status: string; userId: string | null; name: string; email: string | null; affiliation?: string | null; photoPath?: string | null; expertise: string[]; invitedAt: string }
interface OverviewPaper {
  id: string; paperId: string; title: string; track: string | null; presentationType: string | null; keywords: string[]; status: string; outcome: string; decisionTypeId: string | null;
  notifiedOutcome: string | null; screening: Record<string, unknown> | null; files: Array<{ id: string; kind: string; version: number; fileName: string; uploadedAt: string; autoCheck: Record<string, unknown> | null }>; withdrawnAt: string | null; withdrawnBy: string | null; submittedAt: string; updatedAt: string;
  authors: Array<{ name: string; email: string | null; affiliation: string | null; country: string | null; otherAffiliations?: Array<{ affiliation: string | null }>; corresponding: boolean; hasAccount: boolean }> | null;
  registration: PaperRegistration | null;
  reviewersAssigned: number; reviewsReceived: number; averageScore: number | null;
  reviewRound?: number; reviewRoundVersion?: number | null; roundPending?: boolean;
}
interface BoardReview {
  id: string; status: string; score: number | null; confidence: string | null; commentsToAuthor: string | null; commentsToChair: string | null; answers: Record<string, unknown>;
  sharedWithAuthor: boolean; submittedAt: string | null; enteredByChair?: boolean;
}
interface BoardAssignment {
  id: string; reviewer: { userId: string; name: string; email: string | null }; status: string; byChair: boolean; dueAt: string | null; assignedAt: string;
  respondedAt: string | null; declineReason: string | null; review: BoardReview | null;
  extension: { id: string; date: string; reason: string | null; status: string; createdAt: string } | null;
}
interface RoundDto {
  round: number; paperVersion: number | null; endedAt: string; decisionLabel: string | null; outcome: string | null; decisionNote: string | null; averageScore: number | null; submitted: number;
  reviewers: Array<{ reviewerId: string; name: string; email: string | null; assignmentStatus: string; dueAt: string | null;
    review: { status: string; score: number | null; confidence: string | null; recommendation: string | null; commentsToAuthor: string | null; commentsToChair: string | null; submittedAt: string | null } | null }>;
}
interface BoardPending { id: string; memberId: string; name: string; email: string | null; dueAt: string | null; createdAt: string }
interface Board { conferenceId: string; papers: Array<{ submissionId: string; assignments: BoardAssignment[]; pending: BoardPending[]; rounds?: RoundDto[] }> }
interface Overview {
  conferenceId: string; cfpStatus: string; papers: OverviewPaper[];
  decisionTypes: Array<{ id: string; label: string; color: string; outcome: Outcome; description: string | null; authorLabel?: string | null }>;
  screening: { settings: { initialCheck?: boolean; plagiarism?: boolean; scopeCheck?: boolean }; criteria: Partial<ScreeningCriteria> };
}

// Reads of the same conference that start within a moment of each other (the shell, the page and the tour all ask for it when a page opens) share one request.
// An entry is kept for 1.5 s and only while nothing was written since (writeVersion), so a read after a change is never served stale.
const RECENT_MS = 1500;
const recent = new Map<string, { p: Promise<unknown>; at: number; v: number }>();
function shared<T>(key: string, load: () => Promise<T>): Promise<T> {
  const hit = recent.get(key);
  if (hit && hit.v === writeVersion() && Date.now() - hit.at < RECENT_MS) return hit.p as Promise<T>;
  const p = load();
  recent.set(key, { p, at: Date.now(), v: writeVersion() });
  p.catch(() => { if (recent.get(key)?.p === p) recent.delete(key); });
  return p;
}
const getConference = (slug: string) => shared(`conference:${slug}`, () => api<ConferenceResponse>(`/conferences/${slug}`));
const getOverview = (slug: string, paper?: string) => shared(`overview:${slug}:${paper ?? ""}`, () => api<Overview>(`/conferences/${slug}/chair-overview`, paper ? { query: { paper } } : undefined));
const patchConference = (slug: string, body: Record<string, unknown>) => { return api<ConferenceResponse>(`/conferences/${slug}`, { method: "PATCH", body }); };
/** The backend merges these top-level keys into the conference's `settings` (null removes one). */
const mergeSetting = (slug: string, key: string, value: unknown) => { return api<ConferenceResponse>(`/conferences/${slug}/settings`, { method: "PATCH", body: { settings: { [key]: value } } }); };
const notAvailable = (what: string) => new ServiceError(`${what} isn't available with the own backend yet.`);

/* ---------------------------------------------------------------- mappers */

function toChairPaper(p: OverviewPaper, slug: string): ChairPaper {
  const authors: ChairAuthor[] = (p.authors ?? []).map((a) => ({ name: a.name, email: a.email ?? "", affiliation: a.affiliation ?? "", country: a.country ?? "", otherAffiliations: (a.otherAffiliations ?? []).map((p) => p.affiliation ?? "").filter(Boolean), corresponding: a.corresponding, hasAccount: a.hasAccount }));
  return {
    id: p.paperId, dbId: p.id, conferenceId: slug, title: p.title, track: p.track ?? "", presentationType: p.presentationType ?? "", authors, keywords: p.keywords,
    submittedAt: label(p.submittedAt), lastUpdate: label(p.updatedAt), withdrawn: p.status === "withdrawn", withdrawnAt: label(p.withdrawnAt || p.updatedAt), withdrawnBy: p.withdrawnBy === "chair" ? "chair" : "author",
    outcome: p.outcome as Outcome, decisionTypeId: p.decisionTypeId, notifiedOutcome: (p.notifiedOutcome as Outcome | null) ?? null,
    reviewersAssigned: p.reviewersAssigned, reviewsReceived: p.reviewsReceived, averageScore: score1(p.averageScore),
    reviewRound: p.reviewRound ?? 1, reviewRoundVersion: p.reviewRoundVersion ?? null, roundPending: p.roundPending ?? false,
    versions: p.files.filter((f) => f.kind !== "supplementary").length, screening: (p.screening ?? {}) as Record<string, ScreeningRecord>,
    registration: p.registration ?? null,
  };
}

/** A hybrid conference saved before the events had their own dates: both start out on the conference dates. */
function hybridDatesOf(mode: string | null, h: HybridDates, start: string, end: string): HybridDates {
  if (mode !== "hybrid" || h.physicalStart || h.physicalEnd || h.virtualStart || h.virtualEnd) return h;
  return { physicalStart: start, physicalEnd: end, virtualStart: start, virtualEnd: end };
}

function toInfo(c: ConferenceResponse): ConferenceInfo {
  const d = rec(c.details);
  return {
    name: c.title, acronym: c.acronym, about: c.about ?? "", webPage: c.webPage ?? "", contactEmail: c.contactEmail ?? "", primaryArea: c.primaryArea ?? "", secondaryArea: c.secondaryArea ?? "",
    startDate: c.startDate ?? "", endDate: c.endDate ?? "", hybridDates: hybridDatesOf(c.mode, readHybridDates(d), c.startDate ?? "", c.endDate ?? ""), mode: c.mode === "in_person" || c.mode === "virtual" || c.mode === "hybrid" ? c.mode : "", venue: c.venue ?? "", city: c.city ?? "", state: c.state ?? "", country: c.country ?? "",
    submissionDeadline: isoDay(c.submissionDeadline), reviewDeadline: isoDay(c.reviewDeadline), status: c.status,
    timezone: str(d.timezone), abstractDeadline: str(d.abstractDeadline), summary: str(d.summary), summaryAuto: d.summaryAuto === true, language: str(d.language), replyEmail: str(d.replyForwardingEmail), smartConfEmail: str(d.smartConfEmail),
    address: str(d.address), postalCode: str(d.postalCode), lat: typeof d.lat === "number" ? d.lat : null, lng: typeof d.lng === "number" ? d.lng : null,
    logoPath: c.logoPath ?? "", logoUrl: publicFileUrl(c.logoPath), createdAt: isoDay(c.createdAt), licenseExpiry: str(d.licenseExpiry),
    topics: Array.isArray(d.topics) ? (d.topics as unknown[]).filter((t): t is string => typeof t === "string") : [],
  };
}

/** The saved reminders to authors over the defaults (a value that isn't a whole number of days is ignored, as the server does). */
function screeningRemindersOf(saved: unknown): ScreeningReminders {
  const root = rec(saved);
  const one = (stage: "initialCheck" | "plagiarism"): ScreeningReminder => {
    const s = rec(root[stage]);
    const days = (k: "reminder1Days" | "reminder2Days") => { const n = typeof s[k] === "number" ? (s[k] as number) : NaN; return Number.isInteger(n) && n >= 0 && n <= 90 ? n : DEFAULT_SCREENING_REMINDER[k]; };
    const flag = (k: "reminder1Enabled" | "reminder2Enabled") => (typeof s[k] === "boolean" ? (s[k] as boolean) : DEFAULT_SCREENING_REMINDER[k]);
    return { reminder1Enabled: flag("reminder1Enabled"), reminder1Days: days("reminder1Days"), reminder2Enabled: flag("reminder2Enabled"), reminder2Days: days("reminder2Days") };
  };
  return { initialCheck: one("initialCheck"), plagiarism: one("plagiarism") };
}

function toSettings(c: ConferenceResponse): ConferenceSettings {
  const s = rec(c.settings);
  const limits = rec(s.reviewLimits);
  const types = Array.isArray(s.presentationTypes) ? (s.presentationTypes as unknown[]).filter((t): t is string => typeof t === "string") : [];
  const tracks = Array.isArray(s.tracks) ? (s.tracks as unknown[]).map(rec).map((t, i) => ({ id: str(t.id) || `track-${i}`, name: str(t.name), description: str(t.description) })).filter((t) => t.name) : [];
  const mode = c.reviewMode === "single_blind" || c.reviewMode === "open" ? c.reviewMode : "double_blind";
  return {
    timeline: { ...DEFAULT_REVIEW_TIMELINE, ...rec(s.reviewTimeline) },
    screeningReminders: screeningRemindersOf(s.screeningReminders),
    limits: { reviewersPerPaper: typeof limits.reviewersPerPaper === "number" ? limits.reviewersPerPaper : DEFAULT_REVIEW_LIMITS.reviewersPerPaper, maxPapersPerReviewer: typeof limits.maxPapersPerReviewer === "number" ? limits.maxPapersPerReviewer : null, reviewMode: mode },
    presentationTypes: types.length ? types : DEFAULT_PRESENTATION_TYPES,
    tracks, stored: true,
    // Guidelines never saved (or saved empty, as older saves of this card did): the general default.
    submission: (() => { const p = { ...DEFAULT_SUBMISSION_POLICY, ...rec(s.submissionPolicy) } as SubmissionPolicy; return typeof p.guidelines === "string" && p.guidelines.trim() ? p : { ...p, guidelines: DEFAULT_SUBMISSION_POLICY.guidelines }; })(),
    review: { ...DEFAULT_REVIEW_POLICY, ...rec(s.reviewPolicy) },
  };
}

/* ---------------------------------------------------------------- the implemented part */

const DECISION_WORDS: Record<string, string> = { accept: "Accept", registered: "Registered", reject: "Reject", revise: "Revision", waitlist: "Waitlist" };
/** The finished review rounds of a paper, as the Peer Review pages show them (read only). */
function toPastRounds(rounds: RoundDto[] | undefined): PastRound[] {
  return (rounds ?? []).map((r) => ({
    round: r.round, paperVersion: r.paperVersion, endedAt: label(r.endedAt),
    decision: r.decisionLabel ?? (r.outcome ? DECISION_WORDS[r.outcome] ?? r.outcome : ""), decisionNote: r.decisionNote ?? "",
    averageScore: score1(r.averageScore), submitted: r.submitted,
    reviewers: r.reviewers.map((x) => ({
      name: x.name, email: x.email ?? "", status: x.assignmentStatus, sent: x.review?.status === "submitted", score: x.review?.score ?? null,
      recommendation: x.review?.recommendation ?? "", confidence: x.review?.confidence ?? "", commentsToAuthor: x.review?.commentsToAuthor ?? "", commentsToChair: x.review?.commentsToChair ?? "",
      submittedAt: label(x.review?.submittedAt ?? null), due: isoDay(x.dueAt),
    })),
  }));
}

/** A paper's reviewers as the Peer Review pages show them: the ones on the paper, and the invited ones the paper waits for. */
function toReviewers(assignments: BoardAssignment[], pending: BoardPending[], deadline: string): ChairReviewer[] {
  const reviewers: ChairReviewer[] = assignments.filter((a) => a.status !== "declined" && a.status !== "removed").map((a) => {
    const r = a.review && a.review.status === "submitted" ? a.review : null;
    return {
      assignmentId: a.id, reviewerId: a.reviewer.userId, name: a.reviewer.name, email: a.reviewer.email ?? "", response: a.status === "assigned" ? "pending" : "accepted",
      assignedAt: label(a.assignedAt), due: isoDay(a.dueAt) || deadline, byChair: a.byChair, awaitingInvite: false,
      // An open "Ask for more time", for the chair to approve or decline.
      extension: a.extension?.status === "pending" ? { id: a.extension.id, date: a.extension.date, reason: a.extension.reason ?? "", at: label(a.extension.createdAt) } : null,
      review: r ? {
        id: r.id, score: r.score, confidence: r.confidence ? r.confidence[0].toUpperCase() + r.confidence.slice(1) : "", commentsToAuthor: r.commentsToAuthor ?? "",
        commentsToChair: r.commentsToChair ?? "", shared: r.sharedWithAuthor, submittedAt: label(r.submittedAt), enteredByChair: r.enteredByChair === true, answers: r.answers ?? {},
      } : null,
      hasDraft: a.review?.status === "draft",
    };
  });
  // Someone invited who has not joined the committee yet: the paper waits for them.
  for (const w of pending) {
    reviewers.push({ assignmentId: `pending-${w.memberId}`, reviewerId: w.memberId, name: w.name || w.email || "New reviewer", email: w.email ?? "", response: "pending", assignedAt: label(w.createdAt), due: isoDay(w.dueAt) || deadline, byChair: false, awaitingInvite: true, review: null });
  }
  return reviewers;
}

/** The review form's answers -> the review's fields (the prototype's reviewFields); the whole form is kept in `answers`. */
const RECOMMENDATION: Record<string, string> = { accept: "accept", "re-review": "revise", revise: "revise", revision: "revise", reject: "reject" };
function reviewFields(values: ReviewValues) {
  const score = Number(values["f-score"]);
  const confidence = String(values["f-confidence"] ?? "").toLowerCase();
  return {
    score: score >= 1 && score <= 5 ? Math.round(score) : null,
    confidence: ["low", "medium", "high"].includes(confidence) ? confidence : null,
    recommendation: RECOMMENDATION[String(values["f-decision"] ?? "").toLowerCase()] ?? null,
    commentsToAuthor: (values["f-to-author"] as string) || null,
    commentsToChair: (values["f-to-chair"] as string) || null,
    answers: values,
  };
}

interface SmtpDto { configured: boolean; host: string | null; port: number | null; secure: boolean; username: string | null; passwordSet: boolean; fromName: string | null; fromEmail: string | null; replyTo: string | null; enabled: boolean; verifiedAt: string | null; lastError: string | null; lastErrorAt: string | null }
const toSmtp = (d: SmtpDto): ConferenceSmtp => ({ configured: d.configured, host: d.host ?? "", port: d.port, secure: d.secure, username: d.username ?? "", passwordSet: d.passwordSet, fromName: d.fromName ?? "", fromEmail: d.fromEmail ?? "", replyTo: d.replyTo ?? "", enabled: d.enabled, verifiedAt: d.verifiedAt ?? "", lastError: d.lastError ?? "", lastErrorAt: d.lastErrorAt ?? "" });

interface PaperDto {
  id: string; paperId: string; conferenceId: string; conferenceSlug: string; view: "chair" | "author" | "reviewer"; abstract: string; keywords: string[];
  files: Array<{ id: string; kind: string; version: number; fileName: string; uploadedAt: string }>;
  decisionNote: string | null; notifiedAt: string | null; fixRequest: { issue: string; fixBy: string; at: string } | null;
}
interface PaperReviews { assignments: BoardAssignment[]; pending: BoardPending[]; rounds?: RoundDto[] }
/** The conference (slug) a paper belongs to: the bulk routes are per conference. */
const slugOfPaper = async (paperDbId: string) => (await api<PaperDto>(`/submissions/${paperDbId}`)).conferenceSlug;
const needUuid = (...ids: string[]) => { if (ids.some((id) => !UUID.test(id))) throw new ServiceError("Couldn't do that. Reload the page and try again."); };

/** The conference's `cfpStatus` as the chair pages know it. */
const cfpStatusOf = (raw: string): ChairConference["cfpStatus"] => raw === "published" || raw === "closed" || raw === "draft" ? raw : raw === "in_review" ? "review" : raw === "rejected" ? "draft" : null;

const PAGE_LIMIT = 50;

/** The query string of `GET conferences/:id/chair-papers`: only the filters that are set. */
function paperQueryString(q: PaperQuery, o: { offset: number; limit?: number; facets?: boolean; idsOnly?: boolean }): string {
  const p = new URLSearchParams();
  if (q.stage !== "all") p.set("stage", q.stage);
  if (q.sort) { p.set("sort", q.sort); p.set("dir", q.dir); }
  for (const [k, v] of Object.entries(q.filters)) if (v && v !== "all" && v.trim()) p.set(k, v.trim());
  if (q.list) p.set("list", q.list);
  if (q.group) p.set("group", q.group);
  if (q.list === "peer" && q.peer) {
    const x = q.peer;
    const set = (k: string, v: string) => { if (v && v !== "all" && v.trim()) p.set(k, v.trim()); };
    set("prQ", x.q ?? ""); set("prFilter", x.filter); set("prTrack", x.track); set("prId", x.id); set("prTitle", x.title); set("prReviewers", x.reviewers); set("prDue", x.due); set("prScore", x.score); set("prSentFrom", x.sentFrom ?? ""); set("prSentTo", x.sentTo ?? ""); set("prDecision", x.decision); set("prIc", x.ic); set("prPl", x.pl);
    if (x.keep.length) p.set("prKeep", x.keep.slice(0, 200).join(","));
    if (x.only?.length) p.set("prOnly", x.only.slice(0, 100).join(","));
    if (x.sort) { p.set("prSort", x.sort); p.set("dir", q.dir); }
  }
  for (const [k, v] of Object.entries(q.plagiarism ?? {})) if (v && v !== "all" && v.trim()) p.set(`pl${k[0].toUpperCase()}${k.slice(1)}`, v.trim());
  for (const [k, v] of Object.entries(q.initial ?? {})) if (v && v !== "all" && v.trim()) p.set(`ic${k[0].toUpperCase()}${k.slice(1)}`, v.trim());
  if (q.from) p.set("from", q.from);
  if (q.to) p.set("to", q.to);
  if (o.offset) p.set("offset", String(o.offset));
  if (o.limit) p.set("limit", String(o.limit));
  if (o.facets) p.set("facets", "true");
  if (o.idsOnly) p.set("idsOnly", "true");
  return p.toString();
}

function overviewToConference(o: Overview, slug: string): ChairConference {
  const decisionTypes: DecisionType[] = o.decisionTypes.map((t) => ({ id: t.id, label: t.label, color: t.color, outcome: t.outcome, description: t.description ?? "", authorLabel: t.authorLabel ?? "" }));
  const criteria: ScreeningCriteria = { ...DEFAULT_CRITERIA, ...o.screening.criteria };
  return {
    dbId: o.conferenceId,
    cfpStatus: cfpStatusOf(o.cfpStatus),
    papers: o.papers.map((p) => toChairPaper(p, slug)).filter((p) => p.outcome !== undefined),
    decisionTypes, criteria,
    screening: { initialCheck: o.screening.settings.initialCheck !== false, plagiarism: o.screening.settings.plagiarism !== false, scopeCheck: o.screening.settings.scopeCheck !== false },
  };
}

function boardOf(conf: ConferenceResponse, b: Board): ReviewBoard {
  const board: ReviewBoard = { target: toSettings(conf).limits.reviewersPerPaper, deadline: isoDay(conf.reviewDeadline), papers: {} };
  for (const p of b.papers) {
    const reviewers = toReviewers(p.assignments, p.pending, board.deadline);
    const declined: DeclinedReviewer[] = p.assignments.filter((a) => a.status === "declined").map((a) => ({ name: a.reviewer.name, reason: a.declineReason ?? "", at: label(a.respondedAt) }));
    board.papers[p.submissionId] = { reviewers, declined, pastRounds: toPastRounds(p.rounds) };
  }
  return board;
}

const implemented: Partial<ChairService> = {
  async loadCfpStatus(slug) { return cfpStatusOf((await getConference(slug)).cfpStatus); },

  async loadScreeningSteps(slug) {
    const s = await api<Overview["screening"]>(`/conferences/${slug}/screening-settings`);
    return { initialCheck: s.settings.initialCheck !== false, plagiarism: s.settings.plagiarism !== false, scopeCheck: s.settings.scopeCheck !== false };
  },

  async loadConferenceLite(slug) {
    const o = await api<Overview>(`/conferences/${slug}/chair-overview?papers=none`);
    return overviewToConference(o, slug);
  },

  loadDashboard(slug): Promise<ChairDashboard> {
    return api<ChairDashboard>(`/conferences/${encodeURIComponent(slug)}/chair-papers/dashboard`);
  },

  async loadPaperPage(slug, query, { offset, limit = PAGE_LIMIT, facets = false, board = false }) {
    const res = await api<{ total: number; all: number; offset: number; papers: OverviewPaper[]; facets?: PaperFacets; initial?: InitialFacets | PlagFacets | PeerFacets }>(`/conferences/${slug}/chair-papers?${paperQueryString(query, { offset, limit, facets })}`);
    const ids = res.papers.map((p) => p.id);
    // The reviewers of just this page's papers (the "Assigned reviewers" column), read beside the conference's deadline and target.
    const boardResult = board && ids.length ? await Promise.all([getConference(slug), api<Board>(`/conferences/${slug}/review-board?papers=${ids.join(",")}`)]).then(([conf, b]) => boardOf(conf, b)) : null;
    const files: Record<string, ScreeningFile[]> = {};
    for (const p of res.papers) {
      if (p.status === "draft") continue;
      files[p.paperId] = p.files.filter((f) => f.kind !== "supplementary").sort((a, b) => a.version - b.version)
        .map((f, i) => ({ n: i + 1, name: f.fileName, uploadedAt: label(f.uploadedAt), auto: (f.autoCheck ?? null) as ScreeningFile["auto"], storagePath: `${p.id}/${f.id}` }));
    }
    return { total: res.total, all: res.all, offset: res.offset, papers: res.papers.map((p) => toChairPaper(p, slug)), files, board: boardResult, facets: res.facets ?? null, initial: query.list === "initial" ? (res.initial as InitialFacets | undefined) ?? null : null, plag: query.list === "plagiarism" ? (res.initial as PlagFacets | undefined) ?? null : null, peer: query.list === "peer" ? (res.initial as PeerFacets | undefined) ?? null : null } satisfies PaperPageResult;
  },

  async loadReviewRows(slug, query, { offset, limit = PAGE_LIMIT, facets = false }) {
    const p = new URLSearchParams();
    if (query.search.trim()) p.set("search", query.search.trim());
    if (query.status !== "all") p.set("status", query.status);
    if (query.reviewer !== "all") p.set("reviewer", query.reviewer);
    if (query.dir) p.set("dir", query.dir);
    if (query.from) p.set("from", query.from);
    if (query.to) p.set("to", query.to);
    if (offset) p.set("offset", String(offset));
    p.set("limit", String(limit));
    if (facets) p.set("facets", "true");
    const res = await api<{ total: number; all: number; offset: number; rows: ReviewRow[]; reviewers?: string[]; sent?: { reviews: number; reviewers: number; papers: number } }>(`/conferences/${slug}/chair-papers/review-rows?${p.toString()}`);
    return { total: res.total, all: res.all, offset: res.offset, rows: res.rows, reviewers: res.reviewers ?? null, sent: res.sent ?? null };
  },

  async loadReviewerRows(slug, query, { offset, limit = PAGE_LIMIT }) {
    const p = new URLSearchParams();
    for (const k of ["track", "load", "ontime", "status"] as const) if (query[k] !== "all") p.set(k, query[k]);
    if (query.search.trim()) p.set("search", query.search.trim());
    if (query.sort) { p.set("sort", query.sort); p.set("dir", query.dir); }
    if (offset) p.set("offset", String(offset));
    p.set("limit", String(limit));
    const res = await api<ReviewerRowsPage>(`/conferences/${slug}/chair-papers/reviewer-rows?${p.toString()}`);
    return { total: res.total, all: res.all, offset: res.offset, rows: res.rows, canAssign: res.canAssign };
  },

  async loadPaperLabels(slug, query) {
    const res = await api<{ labels?: string[] }>(`/conferences/${slug}/chair-papers?${paperQueryString(query, { offset: 0, idsOnly: true })}`);
    return res.labels ?? [];
  },

  async loadSmtp(slug) { return toSmtp(await api<SmtpDto>(`/conferences/${slug}/smtp-settings`)); },
  async saveSmtp(slug, f) {
    return toSmtp(await api<SmtpDto>(`/conferences/${slug}/smtp-settings`, { method: "PUT", body: { host: f.host.trim(), port: f.port, secure: f.secure, username: f.username.trim(), ...(f.password ? { password: f.password } : {}), fromName: f.fromName.trim() || null, fromEmail: f.fromEmail.trim(), replyTo: f.replyTo.trim() || null } }));
  },
  async setSmtpEnabled(slug, enabled) { return toSmtp(await api<SmtpDto>(`/conferences/${slug}/smtp-settings/enabled`, { method: "PATCH", body: { enabled } })); },
  async testSmtp(slug) { return (await api<{ sentTo: string }>(`/conferences/${slug}/smtp-settings/test`, { method: "POST", body: {} })).sentTo; },
  async removeSmtp(slug) { await api(`/conferences/${slug}/smtp-settings`, { method: "DELETE" }); },

  async loadPaperIds(slug, query) {
    const res = await api<{ ids?: string[] }>(`/conferences/${slug}/chair-papers?${paperQueryString(query, { offset: 0, idsOnly: true })}`);
    return res.ids ?? [];
  },

  async loadConference(slug, options) { return overviewToConference(await getOverview(slug, options?.paper), slug); },

  async loadInfo(slug) {
    try { return toInfo(await getConference(slug)); }
    catch (e) { if (e instanceof ApiError && (e.status === 403 || e.status === 404)) return null; throw e; }
  },

  async saveInfo(slug, i) {
    const url = (v: string) => !v.trim() || /^https?:\/\/\S+$/i.test(v.trim());
    if (!i.name.trim() || i.name.length > 300 || i.about.length > 20000 || !url(i.webPage) || (i.contactEmail.trim() && !isValidEmail(i.contactEmail.trim())) || (i.startDate && i.endDate && i.endDate < i.startDate)) {
      throw new ServiceError("Couldn't save that. Please check the conference details and try again.");
    }
    // Only the keys this form owns: the server merges `details` into the stored ones, so the conference is not read first.
    const details = {
      timezone: i.timezone, abstractDeadline: i.abstractDeadline, summary: i.summary, summaryAuto: i.summaryAuto === true && Boolean(i.summary.trim()), language: i.language, replyForwardingEmail: i.replyEmail, smartConfEmail: i.smartConfEmail,
      topics: i.topics, address: i.address, postalCode: i.postalCode, lat: i.lat, lng: i.lng,
      ...hybridDetails(i.mode === "hybrid", i.hybridDates ?? EMPTY_HYBRID_DATES),
    };
    await patchConference(slug, {
      title: i.name.trim(), about: nul(i.about), webPage: nul(i.webPage), contactEmail: nul(i.contactEmail), primaryArea: nul(i.primaryArea), secondaryArea: nul(i.secondaryArea),
      startDate: nul(i.startDate), endDate: nul(i.endDate), mode: i.mode || null, venue: nul(i.venue), city: nul(i.city), state: nul(i.state), country: nul(i.country),
      submissionDeadline: i.submissionDeadline ? `${i.submissionDeadline}T23:59:59Z` : null, reviewDeadline: i.reviewDeadline ? `${i.reviewDeadline}T23:59:59Z` : null, details,
    });
  },

  async loadSettings(slug) { return toSettings(await getConference(slug)); },

  async saveReviewTimeline(slug, t) {
    const ints = [t.reviewDays, t.reminder1Days, t.reminder2Days];
    if (ints.some((n) => !Number.isInteger(n) || n < 0 || n > 90) || t.reviewDays < 1) throw new ServiceError("Couldn't save that. Please check the timeline and try again.");
    await mergeSetting(slug, "reviewTimeline", t);
  },
  async saveScreeningReminders(slug, r) {
    const bad = (x: ScreeningReminder) => [x.reminder1Days, x.reminder2Days].some((n) => !Number.isInteger(n) || n < 0 || n > 90);
    if (bad(r.initialCheck) || bad(r.plagiarism)) throw new ServiceError("Couldn't save that. Please check the reminder days and try again.");
    await mergeSetting(slug, "screeningReminders", r);
  },
  async saveSubmissionPolicy(slug, p) {
    const counts = [p.startNumber, p.maxSubmissions, p.maxPerAuthor];
    if (counts.some((n) => n !== null && (!Number.isInteger(n) || n < 1))) throw new ServiceError("Couldn't save that. The numbers must be whole numbers of 1 or more.");
    await mergeSetting(slug, "submissionPolicy", p);
    // Keep the ids on screen in step with the chair's choice (numeric / prefixed) without a reload.
    void getConference(slug).then((c) => setPaperIdFormat(c.acronym, p.idFormat)).catch(() => undefined);
  },
  async saveReviewPolicy(slug, p) { await mergeSetting(slug, "reviewPolicy", p); },
  async saveReviewLimits(slug, l) {
    if (!Number.isInteger(l.reviewersPerPaper) || l.reviewersPerPaper < 1 || l.reviewersPerPaper > 20 || (l.maxPapersPerReviewer !== null && (!Number.isInteger(l.maxPapersPerReviewer) || l.maxPapersPerReviewer < 1 || l.maxPapersPerReviewer > 500))) {
      throw new ServiceError("Couldn't save that. Please check the review limits and try again.");
    }
    if (!["double_blind", "single_blind", "open"].includes(l.reviewMode)) throw new ServiceError("Couldn't save that. Please check the review mode and try again.");
    await patchConference(slug, { reviewMode: l.reviewMode });
    await mergeSetting(slug, "reviewLimits", { reviewersPerPaper: l.reviewersPerPaper, maxPapersPerReviewer: l.maxPapersPerReviewer });
  },
  async savePresentationTypes(slug, types) {
    const clean = types.map((t) => t.trim());
    if (!clean.length || clean.length > 20 || clean.some((t) => !t || t.length > 80) || new Set(clean.map((t) => t.toLowerCase())).size !== clean.length) throw new ServiceError("Couldn't save that. Please check the submission types and try again.");
    await mergeSetting(slug, "presentationTypes", clean);
  },
  // The backend has a `tracks` table but no routes for it yet, so the tracks are kept in the conference's settings (see GAP-REPORT.md).
  async saveTracks(slug, tracks) {
    const names = tracks.map((t) => t.name.trim().toLowerCase());
    if (tracks.some((t) => !t.name.trim() || t.name.length > 80 || t.description.length > 500) || new Set(names).size !== names.length) throw new ServiceError("Couldn't save that. Please check the tracks and try again.");
    await mergeSetting(slug, "tracks", tracks.map((t) => ({ id: UUID.test(t.id) ? t.id : crypto.randomUUID(), name: t.name.trim(), description: t.description.trim() })));
  },

  async archiveConference(slug) { await api(`/conferences/${slug}/archive`, { method: "POST" }); },
  async restoreConference(slug) { await api(`/conferences/${slug}/restore`, { method: "POST" }); },
  async requestDeletion(slug, reason) { await api(`/conferences/${slug}/deletion-request`, { method: "POST", body: { reason } }); },
  async cancelDeletion(slug) { await api(`/conferences/${slug}/deletion-request`, { method: "DELETE" }); },
  async loadDeletionRequest(slug) {
    const r = (await getConference(slug)).deletionRequest;
    if (!r) return null;
    return { status: (["pending", "approved", "rejected", "cancelled"].includes(r.status) ? r.status : "pending") as DeletionRequest["status"], reason: r.reason, adminNote: r.adminNote ?? "" };
  },

  async saveLogo(slug, file) {
    // No file: the logo is removed (the conference shows its initials again).
    if (!file) { await api("/files/conference-logo", { method: "DELETE", query: { conferenceId: slug } }); return ""; }
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) throw new ServiceError("Use a PNG, JPEG or WebP image.");
    if (file.size > 5 * 1024 * 1024) throw new ServiceError("The logo is over 5 MB. Choose a smaller file.");
    const form = new FormData();
    form.append("file", file, file.name);
    // The backend stores the file and sets the conference's logo in one step.
    const up = await api<{ path: string }>("/files", { method: "POST", query: { purpose: "conference_logo", conferenceId: slug }, body: form });
    return publicFileUrl(up.path);
  },

  /* The review form, the reviewers' instructions and the submission form are kept in the conference's settings (keys reviewForm, reviewInstructions,
     submissionForm): the backend has no routes of its own for them yet (see GAP-REPORT.md). Settings are only readable by the chairs. */
  async loadReviewSetup(slug) {
    const s = rec((await getConference(slug)).settings);
    const custom = sectionsFromStored(s.reviewForm);
    const ins = rec(s.reviewInstructions);
    const pdf = rec(ins.pdf);
    return {
      form: custom ?? PEER_REVIEW_FORM, custom: custom !== null, instructions: str(ins.text), instructionsMode: ins.mode === "pdf" ? "pdf" : "html",
      instructionsPdf: str(pdf.path) ? { name: str(pdf.name) || "Reviewer instructions.pdf", url: str(pdf.path), load: privateFile(str(pdf.path)) } : null,
    };
  },
  async saveReviewForm(slug, sections) {
    if (sections === null) { await mergeSetting(slug, "reviewForm", null); return; }
    const all = sections.flatMap((s) => s.fields);
    const ids = all.map((f) => f.id);
    if (!sections.length || sections.some((s) => !s.name.trim() || s.name.length > 80) || all.some((f) => !f.label.trim() || f.label.length > 200 || (f.type === "single_choice" && (f.options ?? []).filter((o) => o.trim()).length < 2)) || new Set(ids).size !== ids.length || PROTECTED_FIELD_IDS.some((p) => !ids.includes(p))) {
      throw new ServiceError("Couldn't save that. Please check the form (every field needs a name, a choice field needs two options, and the standard fields stay).");
    }
    await mergeSetting(slug, "reviewForm", { sections });
  },
  async saveReviewInstructions(slug, text) {
    if (text.length > 20000) throw new ServiceError("Couldn't save that. The instructions are too long.");
    const ins = rec(rec((await getConference(slug)).settings).reviewInstructions);
    await mergeSetting(slug, "reviewInstructions", { ...ins, text: text.trim() });
  },
  async saveReviewInstructionsMode(slug, mode) {
    const ins = rec(rec((await getConference(slug)).settings).reviewInstructions);
    await mergeSetting(slug, "reviewInstructions", { ...ins, mode });
  },
  async saveReviewInstructionsPdf(slug, file) {
    if (file.type !== "application/pdf" && !/\.pdf$/i.test(file.name)) throw new ServiceError("Choose a PDF file.");
    if (file.size > 5 * 1024 * 1024) throw new ServiceError("The PDF is over 5 MB. Choose a smaller file.");
    const form = new FormData();
    form.append("file", file, file.name);
    const up = await api<{ path: string }>("/files", { method: "POST", query: { purpose: "review_instructions_pdf", conferenceId: slug }, body: form });
    const ins = rec(rec((await getConference(slug)).settings).reviewInstructions);
    const name = file.name.slice(0, 200);
    await mergeSetting(slug, "reviewInstructions", { ...ins, pdf: { path: up.path, name } });
    return { name, url: up.path, load: privateFile(up.path) };
  },
  async loadSubmissionForm(slug) { return extrasFromStored(rec(rec((await getConference(slug)).settings).submissionForm)); },
  async saveSubmissionForm(slug, extras) {
    const ids = extras.map((f) => f.id);
    if (extras.length > 30 || extras.some((f) => !f.label.trim() || f.label.length > 300 || (f.type === "single_choice" && (f.options ?? []).filter((o) => o.trim()).length < 2)) || new Set(ids).size !== ids.length) {
      throw new ServiceError("Couldn't save that. Please check the questions (each needs a label; a choice question needs two options).");
    }
    await mergeSetting(slug, "submissionForm", extras.length ? { extras } : null);
  },

  /** Every submitted paper's reviewers and reviews: one read of `GET /conferences/:id/review-board` (chairs) plus the conference for the target and deadline. */
  async loadReviewBoard(slug): Promise<ReviewBoard> {
    const [conf, b] = await Promise.all([getConference(slug), api<Board>(`/conferences/${slug}/review-board`)]);
    return boardOf(conf, b);
  },

  /** The versions of every paper (supporting material left out), from the same read as the overview. `storagePath` carries "<paper>/<file>" for the file routes. */
  async loadScreeningFiles(slug, options) {
    const o = await getOverview(slug, options?.paper);
    const out: Record<string, ScreeningFile[]> = {};
    for (const p of o.papers) {
      if (p.status === "draft") continue;
      out[p.id] = p.files.filter((f) => f.kind !== "supplementary").sort((a, b) => a.version - b.version)
        .map((f, i) => ({ n: i + 1, name: f.fileName, uploadedAt: label(f.uploadedAt), auto: (f.autoCheck ?? null) as ScreeningFile["auto"], storagePath: `${p.id}/${f.id}` }));
    }
    return out;
  },

  async loadCfpFacts(slug): Promise<CfpFacts> {
    const [members, cfp] = await Promise.all([
      api<MemberResponse[]>(`/conferences/${slug}/members`, { query: { role: "cfp_manager" } }).catch(() => [] as MemberResponse[]),
      api<{ content: Record<string, unknown>; status: string }>(`/conferences/${slug}/cfp`),
    ]);
    return { managers: members.filter((m) => m.status !== "removed").length, publishing: str(cfp.content.publication).trim() !== "", description: str(cfp.content.description).trim() !== "", inReview: cfp.status === "in_review" };
  },

  async loadReviewerPool(slug): Promise<ReviewerPool> {
    const [members, conf] = await Promise.all([api<MemberResponse[]>(`/conferences/${slug}/members`, { query: { role: "reviewer" } }), getConference(slug)]);
    const reviewers: PoolReviewer[] = members.filter((m) => m.status !== "removed").map((m) => ({
      memberId: m.id, userId: m.userId, name: m.name || m.email || "Reviewer", email: m.email ?? "", affiliation: m.affiliation ?? "", photoUrl: publicFileUrl(m.photoPath), tracks: [...new Set(m.expertise ?? [])],
      status: m.status === "active" ? "active" : m.status === "declined" ? "declined" : "invited", invitedAt: label(m.invitedAt),
    }));
    return { reviewers, tracks: [...new Set(toSettings(conf).tracks.map((t) => t.name))] };
  },

  async inviteReviewer(slug, person): Promise<InviteResult> {
    const email = person.email.trim().toLowerCase();
    if (!isValidEmail(email) || !person.name.trim()) throw new ServiceError("Enter the reviewer's name and a valid email address.");
    const r = await api<{ created: boolean; member: { id: string; userId: string | null } }>(`/conferences/${slug}/members`, { method: "POST", body: { email, role: "reviewer", displayName: person.name.trim(), expertise: person.tracks } });
    return { memberId: r.member.id, userId: r.member.userId, created: r.created };
  },
  /** One paper as its chair sees it: `GET /submissions/by-label/:label` (chair view), its reviewers and reviews (`GET /submissions/:id/reviews`), the conference's overview and review form. */
  async loadPaper(paperLabel) {
    if (!/^([A-Za-z0-9]{1,40})-(\d{1,9})$/.test(paperLabel)) return null;
    let sub: PaperDto;
    try { sub = await api<PaperDto>(`/submissions/by-label/${encodeURIComponent(paperLabel)}`); }
    catch (e) { if (e instanceof ApiError && (e.status === 403 || e.status === 404)) return null; throw e; }
    if (sub.view !== "chair") return null; // an author or reviewer has their own page for it
    const slug = sub.conferenceSlug;
    const [data, conf, rv, setup] = await Promise.all([
      implemented.loadConference!(slug, { paper: paperLabel }), getConference(slug), api<PaperReviews>(`/submissions/${sub.id}/reviews`), implemented.loadReviewSetup!(slug),
    ]);
    const found = data.papers.find((p) => p.dbId === sub.id);
    if (!found) return null;
    const deadline = isoDay(conf.reviewDeadline);
    const toFile = (f: PaperDto["files"][number]) => ({ name: f.fileName, uploadedAt: label(f.uploadedAt), storagePath: `${sub.id}/${f.id}` });
    const files = [...sub.files].sort((a, b) => a.version - b.version);
    return {
      paper: found, data, form: setup.form, abstract: sub.abstract, keywords: sub.keywords,
      files: files.filter((f) => f.kind !== "supplementary").map(toFile), supporting: files.filter((f) => f.kind === "supplementary").map(toFile),
      reviewers: toReviewers(rv.assignments, rv.pending, deadline), pastRounds: toPastRounds(rv.rounds), shareResults: rec(rec(conf.settings).reviewPolicy).shareResults !== false, reviewersTarget: (() => { const n = rec(rec(conf.settings).reviewLimits).reviewersPerPaper; return typeof n === "number" && n > 0 ? n : DEFAULT_REVIEW_LIMITS.reviewersPerPaper; })(),
      declined: rv.assignments.filter((a) => a.status === "declined").map((a) => ({ name: a.reviewer.name, reason: a.declineReason || "No reason given", at: label(a.respondedAt) })),
      fixRequest: sub.fixRequest ? { issue: sub.fixRequest.issue, fixBy: sub.fixRequest.fixBy, at: label(sub.fixRequest.at) } : null,
      decisionNote: sub.decisionNote ?? "", notifiedAt: label(sub.notifiedAt),
    } satisfies ChairPaperDetail;
  },

  async startReviewRound(paperDbId, dueDate) {
    needUuid(paperDbId);
    const r = await api<{ round: number; sent: unknown[]; skipped: Array<{ name: string; reason: string }> }>(`/submissions/${paperDbId}/review-rounds`, { method: "POST", body: dueDate ? { dueDate } : {} });
    return { round: r.round, sent: r.sent.length, skipped: r.skipped.map((s) => `${s.name} ${s.reason}`) };
  },

  async recordDecision(paperDbId, decisionTypeId, note) {
    needUuid(paperDbId, decisionTypeId);
    await api(`/submissions/${paperDbId}/decision`, { method: "POST", body: { decisionTypeId, note: (note ?? "").trim().slice(0, 5000) || null } });
  },
  /** Sends the recorded decision; the reviews the chair marked as shared go with it. */
  async saveRegistration(paperDbId, r) {
    needUuid(paperDbId);
    await api(`/submissions/${paperDbId}/registration`, { method: "PUT", body: { attendance: r.attendance, presenterEmail: r.presenterEmail, note: r.note?.trim() ? r.note.trim() : null } });
  },
  async notifyDecision(paperDbId, note) {
    needUuid(paperDbId);
    const rv = await api<{ assignments: BoardAssignment[] }>(`/submissions/${paperDbId}/reviews`);
    const shareReviewIds = rv.assignments.filter((a) => a.review?.status === "submitted" && a.review.sharedWithAuthor).map((a) => a.review!.id);
    const text = (note ?? "").trim().slice(0, 5000);
    await api(`/submissions/${paperDbId}/decision/notify`, { method: "POST", body: { ...(text ? { note: text } : {}), shareReviewIds } });
  },
  async setReviewShared(reviewId, shared) { needUuid(reviewId); await api(`/reviews/${reviewId}/shared`, { method: "PATCH", body: { shared } }); },
  async editReview(reviewId, values) { needUuid(reviewId); await api(`/reviews/${reviewId}`, { method: "PUT", body: reviewFields(values) }); },
  async submitReviewFor(assignmentId, values, replaceDraft) {
    needUuid(assignmentId);
    try { await api(`/assignments/${assignmentId}/review-on-behalf`, { method: "PUT", body: { ...reviewFields(values), ...(replaceDraft ? { replaceDraft: true } : {}) } }); return "saved"; }
    catch (e) { if (e instanceof ApiError && e.code === "REVIEW_DRAFT_EXISTS") return "draft"; throw e; }
  },
  async searchReviewers(paperDbId, query) { needUuid(paperDbId); return api<ReviewerSearch>(`/submissions/${paperDbId}/reviewer-search`, { query: { q: query } }); },
  async submitReviewForPerson(paperDbId, person, values, replaceDraft) {
    needUuid(paperDbId);
    try {
      const r = await api<{ reviewer: { name: string } }>(`/submissions/${paperDbId}/reviews-on-behalf`, { method: "POST", body: { ...reviewFields(values), email: person.email.trim(), firstName: person.firstName.trim(), lastName: person.lastName.trim(), ...(replaceDraft ? { replaceDraft: true } : {}) } });
      return { name: r.reviewer.name };
    } catch (e) { if (e instanceof ApiError && e.code === "REVIEW_DRAFT_EXISTS") return "draft"; throw e; }
  },
  async submitOwnReview(paperDbId, values) {
    needUuid(paperDbId);
    const r = await api<{ review: { id: string } | null }>(`/submissions/${paperDbId}/chair-review`, { method: "PUT", body: reviewFields(values) });
    if (!r.review) throw new ServiceError("Couldn't save this review.");
    return r.review.id;
  },
  async setReviewDue(assignmentId, dateISO) {
    needUuid(assignmentId);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateISO)) throw new ServiceError("Couldn't change this deadline.");
    await api(`/assignments/${assignmentId}/due-date`, { method: "PATCH", body: { date: dateISO } });
  },
  /** Takes a reviewer off one paper: their assignment, or the paper waiting for an invited reviewer. */
  async removeReviewerFromPaper(paperDbId, reviewerUserId) {
    needUuid(paperDbId, reviewerUserId);
    const rv = await api<PaperReviews>(`/submissions/${paperDbId}/reviews`);
    const a = rv.assignments.find((x) => x.reviewer.userId === reviewerUserId);
    if (a) { await api(`/assignments/${a.id}`, { method: "DELETE" }); return; }
    const w = rv.pending.find((x) => x.memberId === reviewerUserId);
    if (w) { await api(`/pending-assignments/${w.id}`, { method: "DELETE" }); return; }
    throw new ServiceError("We couldn't find that any more — reload the page.");
  },
  async requestFix(paperDbId, issue, fixByISO) {
    needUuid(paperDbId);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fixByISO) || !issue.trim()) throw new ServiceError("Say what needs fixing and by when.");
    await api(`/submissions/${paperDbId}/fix-request`, { method: "POST", body: { issue: issue.trim().slice(0, 2000), fixBy: fixByISO } });
  },
  async setSubmissionTrack(paperDbIds, track) {
    const ids = paperDbIds.filter((id) => UUID.test(id));
    if (!ids.length) return 0;
    const slug = await slugOfPaper(ids[0]);
    return (await api<{ count: number }>(`/conferences/${slug}/submissions/track`, { method: "PATCH", body: { ids, track } })).count;
  },
  async deleteSubmissions(paperDbIds) {
    const ids = paperDbIds.filter((id) => UUID.test(id));
    if (!ids.length) return 0;
    const slug = await slugOfPaper(ids[0]);
    return (await api<{ count: number }>(`/conferences/${slug}/submissions/delete`, { method: "POST", body: { ids } })).count;
  },

  /** Gives papers to a reviewer (an invited one gets them queued on the invitation). Returns the papers given. */
  async assignPapers(reviewer, paperDbIds, dueISO, options) {
    const given: AssignResult = [];
    const skipped: Array<{ id: string; reason: string }> = [];
    let last: unknown = null;
    // Several papers to one reviewer: the server holds the per-paper emails and ONE email listing them all is asked for at the end.
    const oneMail = paperDbIds.length > 1 && Boolean(options?.conference) && Boolean(reviewer.userId);
    for (const id of paperDbIds) {
      try { await api(`/submissions/${id}/assignments`, { method: "POST", body: { memberIds: [reviewer.memberId], dueDate: dueISO || null, ...(oneMail ? { holdEmail: true } : {}) } }); given.push(id); }
      catch (e) { last = e; skipped.push({ id, reason: e instanceof Error ? e.message : "Something went wrong." }); }
    }
    if (!given.length && last) throw last;
    given.skipped = skipped;
    if (oneMail && given.length) {
      try { await api(`/conferences/${options!.conference}/review-assignments/notify`, { method: "POST", body: { memberId: reviewer.memberId, submissionIds: [...given] } }); }
      catch (e) { given.mailProblem = `${reviewer.name} has the papers, but the email telling them wasn't sent: ${e instanceof Error ? e.message : "something went wrong"}`; }
    }
    return given;
  },
  /** Takes someone off the committee: the backend also takes them off their papers. */
  async removeReviewer(slug, reviewer) { await api(`/conferences/${slug}/members/${reviewer.memberId}`, { method: "DELETE" }); },

  async saveScreening(paperDbId, version, record) {
    needUuid(paperDbId);
    await api(`/submissions/${paperDbId}/screening/${version}`, { method: "PUT", body: { record } });
  },
  async uploadScreeningReports(paperDbId, files) {
    needUuid(paperDbId);
    const form = new FormData();
    for (const f of files) form.append("files", f);
    const r = await api<{ reports: ReportReading[] }>(`/submissions/${paperDbId}/plagiarism-reports`, { method: "POST", body: form });
    return r.reports;
  },
  async previewScreeningEmail(paperDbId, version, input) {
    needUuid(paperDbId);
    return api(`/submissions/${paperDbId}/screening/${version}/preview`, { method: "POST", body: { stage: input.stage, kind: input.kind, ...(input.deadline ? { deadline: input.deadline } : {}), ...(input.emailVersion ? { version: input.emailVersion } : {}), ...(input.attachReport ? { attachReport: true } : {}) } });
  },
  async readStoredReports(paperDbId, paths) {
    needUuid(paperDbId);
    const r = await api<{ reports: ReportReading[] }>(`/submissions/${paperDbId}/plagiarism-reports/read`, { method: "POST", body: { paths } });
    return r.reports;
  },
  async uploadScreeningReport(paperDbId, file) {
    needUuid(paperDbId);
    const form = new FormData();
    form.append("file", file);
    const conferenceId = await slugOfPaper(paperDbId);
    const up = await api<{ path: string }>("/files", { method: "POST", query: { purpose: "screening_report", conferenceId, submissionId: paperDbId }, body: form });
    return { name: file.name, path: up.path };
  },
  /** Opens a stored file: a paper file ("<paperId>/<fileId>") or a screening report; the routes need the Bearer header, so the bytes are fetched. */
  async fileUrl(storagePath, download) {
    const m = /^([0-9a-f-]{36})\/([0-9a-f-]{36})$/i.exec(storagePath);
    const blob = m ? await apiBlob(`/submissions/${m[1]}/files/${m[2]}`) : await apiBlob("/files", { query: { path: storagePath } });
    // Opening (not downloading): a PDF must carry the PDF type, or the new tab saves it instead of showing it. The bytes decide, whatever the response said.
    const isPdf = !download && (await blob.slice(0, 5).text()).startsWith("%PDF");
    const url = URL.createObjectURL(download ? new Blob([blob], { type: "application/octet-stream" }) : isPdf && blob.type !== "application/pdf" ? new Blob([blob], { type: "application/pdf" }) : blob);
    setTimeout(() => URL.revokeObjectURL(url), 10 * 60 * 1000);
    return url;
  },
  async saveDecisionTypes(slug, types) {
    const bad = types.some((t) => !t.label.trim() || t.label.length > 100);
    if (!types.length || types.length > 50 || bad) throw new ServiceError("Couldn't save that. Every decision needs a name (up to 100 characters).");
    await api(`/conferences/${slug}/decision-types`, { method: "PUT", body: { types: types.map((t) => ({ ...(UUID.test(t.id) ? { id: t.id } : {}), label: t.label.trim(), color: t.color, outcome: t.outcome, description: t.description.trim() || null, authorLabel: (t.authorLabel ?? "").trim() || null })) } });
  },

  /* ---- emails: the conference's templates, its Email Logs (Backend/src/modules/communications) */
  async loadEmailTemplates(slug) {
    const r = await api<TemplatesResponse>(`/conferences/${slug}/email-templates`);
    const platform = r.templates.map((t) => ({ key: t.key, module: t.module ?? "", role: t.role ?? "", label: t.defaultLabel ?? t.label, sendType: t.sendType ?? "", trigger: t.triggerText ?? "", recipients: t.recipients ?? "", subject: t.defaultSubject, body: t.defaultBody, ...(t.fields ? { fields: t.fields, alsoFilled: t.alsoFilled ?? [] } : {}), ...(t.versions?.length ? { versions: t.versions } : {}), ...(t.canAddVersions ? { canAddVersions: true } : {}), ...(t.attachPaper !== undefined ? { attachPaper: t.attachPaper } : {}) }));
    const mine: Record<string, ConferenceTemplate> = {};
    // A copy exists once the chair changed the text or switched the email off; the backend answers every email with its effective text.
    for (const t of r.templates) if (t.customized || !t.enabled) mine[t.key] = { key: t.key, label: t.label, enabled: t.enabled, subject: t.subject, body: t.body, custom: false };
    for (const c of r.customEmails) mine[c.key] = { key: c.key, label: c.name, enabled: c.enabled, subject: c.subject, body: c.body, custom: true };
    // A reason the chair added to an email: its words are its own row (not a custom email: it stays a tab of its email).
    for (const v of r.versionTemplates ?? []) mine[v.key] = { key: v.key, label: v.name, enabled: v.enabled, subject: v.subject, body: v.body, custom: false };
    return { platform, mine } satisfies EmailTemplates;
  },
  async saveEmailTemplate(slug, t) {
    if (!t.subject.trim() || t.subject.length > 300 || t.body.length > 50000 || t.key.length > 80 || (t.custom && !t.key.startsWith("custom:"))) throw new ServiceError("Couldn't save that. Please check the email and try again.");
    await api(`/conferences/${slug}/email-templates/${encodeURIComponent(t.key)}`, { method: "PUT", body: { enabled: t.enabled, subject: t.subject, body: t.body, ...(t.custom ? (t.label?.trim() ? { label: t.label } : {}) : { label: t.label?.trim() ?? "" }) } });
  },
  async saveEmailAttachPaper(slug, emailKey, on) { await api(`/conferences/${slug}/email-templates/${encodeURIComponent(emailKey)}`, { method: "PUT", body: { attachPaper: on } }); },
  async deleteEmailTemplate(slug, key) { await api(`/conferences/${slug}/email-templates/${encodeURIComponent(key)}`, { method: "DELETE" }); },
  async loadEmailLogPage(slug, cursor, filter) {
    const page: EmailLogPage = await api<EmailLogPage>(`/conferences/${slug}/email-log`, { query: { limit: 100, cursor: cursor ?? null, submissionId: filter?.submissionId ?? null } });
    const rows: ChairEmailLog[] = page.data.map((l) => ({ id: l.id, createdAt: l.createdAt, event: l.event, template: l.templateLabel || l.templateKey, templateKey: l.templateKey, ...(l.submissionId ? { submissionId: l.submissionId } : {}), toEmail: l.toEmail, toName: l.toName ?? "", recipientType: l.recipientType ?? "", subject: l.subject, body: l.body ?? "", status: l.status === "failed" ? "failed" : l.status === "sent" ? "sent" : "queued", error: l.error ?? "" }));
    return { rows, next: page.nextCursor } satisfies LogPage<ChairEmailLog>;
  },
  async loadPaperEmails(slug, paperDbId) {
    // The server keeps to this paper's emails; a paper has a few dozen at most, so a few pages are plenty.
    const out: ChairEmailLog[] = [];
    let cursor: string | null = null;
    for (let i = 0; i < 10; i += 1) {
      const page: LogPage<ChairEmailLog> = await this.loadEmailLogPage!(slug, cursor, { submissionId: paperDbId });
      out.push(...page.rows);
      cursor = page.next;
      if (!cursor) break;
    }
    return out;
  },
  loadEmailAudiences(slug, audiences) { return api<{ counts: Record<string, number>; total: number }>(`/conferences/${slug}/email-audiences`, { query: { audiences: audiences.join(",") || null } }); },
  loadSentEmails(slug) { return api<Array<{ subject: string; at: string; people: number; failed: number; template: string }>>(`/conferences/${slug}/email-log/sent`); },
  async loadEmailLogs(slug, maxPages = 3) {
    // The backend sends 100 at a time; the caller says how many pages it wants (default: the latest 300).
    const out: ChairEmailLog[] = [];
    let cursor: string | null = null;
    for (let i = 0; i < maxPages; i += 1) {
      const page: LogPage<ChairEmailLog> = await this.loadEmailLogPage!(slug, cursor);
      out.push(...page.rows);
      cursor = page.next;
      if (!cursor) break;
    }
    return out;
  },

  /* ---- the activity log (read from the backend's audit log, newest first, page by page with a cursor) and the license extension requests */
  async loadActivityPage(slug, before) {
    const page = await api<ActivityPageDto>(`/conferences/${slug}/activity`, { query: { limit: 100, before: before ?? null } });
    const rows = page.entries.map((r) => ({ id: r.id, datetime: r.at, actorName: r.actorName, actorRole: r.actorRole, action: r.action, module: r.module, description: r.description, status: r.status, ...(r.reviewerName ? { reviewerName: r.reviewerName } : {}), ...(r.previousValue ? { previousValue: r.previousValue } : {}), ...(r.newValue ? { newValue: r.newValue } : {}) }));
    return { rows, next: page.nextBefore } satisfies LogPage<ChairActivityLog>;
  },
  async loadActivityLogs(slug) {
    const out: ChairActivityLog[] = [];
    let before: string | null = null;
    for (let i = 0; i < 10; i += 1) {
      const page: LogPage<ChairActivityLog> = await this.loadActivityPage!(slug, before);
      out.push(...page.rows);
      before = page.next;
      if (!before) break;
    }
    return out;
  },
  async loadLicenseRequest(slug) {
    const r = await api<Partial<LicenseRow>>(`/conferences/${slug}/license-request`);
    return r.id ? toLicense(r as LicenseRow) : null;
  },
  async requestLicenseExtension(slug, requestedDate, reason) { await api(`/conferences/${slug}/license-request`, { method: "POST", body: { requestedDate, ...(reason.trim() ? { reason: reason.trim() } : {}) } }); },
  async withdrawLicenseRequest(slug) { await api(`/conferences/${slug}/license-request`, { method: "DELETE" }); },

  // Conference Settings › Submissions › Paper Screening: the two steps and the criteria (the auto initial check has its own switch and is left as it is).
  async saveScreeningSetup(slug, setup) {
    const c = setup.criteria;
    const nums = [c.minPages, c.maxPages, c.doubleMinPages, c.doubleMaxPages, c.similarityLimit, c.aiLimit, c.correctionDays, c.revisionDays];
    if (nums.some((n) => !Number.isFinite(n) || n < 0 || n > 1000) || !["single", "double", "either"].includes(c.column) || c.minPages > c.maxPages || c.doubleMinPages > c.doubleMaxPages) {
      throw new ServiceError("Couldn't save that. Check the page limits: each minimum must be at or below its maximum.");
    }
    await api(`/conferences/${slug}/screening-settings`, { method: "PUT", body: { settings: { initialCheck: setup.initialCheck, plagiarism: setup.plagiarism, ...(setup.scopeCheck === undefined ? {} : { scopeCheck: setup.scopeCheck }) }, criteria: c } });
  },

  async decideExtension(requestId, approve) { await api(`/extension-requests/${requestId}/decision`, { method: "POST", body: { approve } }); },
  async renameReviewer(slug, memberId, name) { await api(`/conferences/${slug}/members/${memberId}`, { method: "PATCH", body: { displayName: nul(name) } }); },
  async setReviewerTracks(slug, memberId, tracks) { await api(`/conferences/${slug}/members/${memberId}`, { method: "PATCH", body: { expertise: tracks } }); },
};

/** Everything not connected yet answers with a clear message instead of failing in some other way. */
export const apiChairService = new Proxy(implemented, {
  get(target, prop: string) {
    const fn = (target as Record<string, unknown>)[prop];
    if (fn) return fn;
    if (prop === "then") return undefined; // so `await getChairService()` does not treat the proxy as a promise
    return () => Promise.reject(notAvailable("This part of the Chair workspace"));
  },
}) as ChairService;
