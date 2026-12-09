/* Typed calls to the API's Super Admin endpoints (Swagger: /docs on the API, tags "admin",
   "auth", "master data"). Shapes mirror the API's response DTOs. */
import { ApiError, del, get, patch, post, postKept, put, qs, refreshSession, setAccessToken } from "./api";

// ---------- sign-in ----------

/** `devCode`: only while the API runs with DEV_SHOW_EMAIL_CODES (development, no real emails); never in production. */
export type SignInStep = { kind: "code"; message: string; devCode?: string } | { kind: "signed-in" };

/** Step 1: email + password. A super admin then gets a code by email (or uses their authenticator app).
    `remember`: "Keep me signed in on this device"; off, the session ends with the browser. A browser the
    admin trusted ("Trust this device") is signed straight in. */
export async function signInWithPassword(email: string, password: string, remember = true): Promise<SignInStep & { factor?: "email" | "totp" }> {
  const res = await post<{ accessToken?: string; mfaRequired?: true; factor?: "email" | "totp"; message?: string; devCode?: string }>("/auth/sign-in", { email, password, remember });
  if (res.mfaRequired) return { kind: "code", factor: res.factor, message: res.message ?? "", devCode: res.devCode };
  // A password alone never opens the console (super admins always get a second step); an
  // ordinary account lands here, and checkAdminAccess() turns it away.
  setAccessToken(res.accessToken ?? null);
  return { kind: "signed-in" };
}

/** The console's "Forgot password?" (/super-admin/forgot-password): the API emails a super admin a link to the console's own reset
    page (/super-admin/reset-password). It answers the same for any address, so this never tells which addresses are admins. */
export async function sendAdminPasswordReset(email: string): Promise<void> {
  await post("/auth/admin/password/forgot", { email: email.trim() });
}

/** Sets the new password from the emailed link. Every session of the account is signed out; the admin then signs in again. */
export async function resetAdminPassword(token: string, password: string): Promise<void> {
  await post("/auth/password/reset", { token, password });
}

/** Step 2: the emailed code (or a code from the authenticator app). `trustDevice`: skip the emailed
    code on this browser for 14 days. */
export async function verifyCode(code: string, trustDevice = false): Promise<void> {
  const res = await post<{ accessToken: string }>("/auth/mfa/verify", { code, trustDevice });
  setAccessToken(res.accessToken);
}

/** "Confirm it's you" before a high-risk action: emails a code (or says to use the authenticator app). */
export const requestStepUpCode = () => post<{ factor: "email" | "totp"; devCode?: string }>("/auth/step-up/code");
export const verifyStepUp = (code: string) => post<void>("/auth/step-up", { code });

/** "Forget this device": the emailed code is asked again at the next sign-in. */
export const forgetTrustedDevice = () => post<void>("/auth/trusted-device/forget");

/** Emails a new code; `devCode` comes back only in development (DEV_SHOW_EMAIL_CODES). */
export const resendCode = async (): Promise<{ devCode?: string }> => (await post<{ devCode?: string } | undefined>("/auth/mfa/email-code")) ?? {};

/** 200 for a super admin in a verified session; throws ApiError (403 FORBIDDEN / AUTH_MFA_REQUIRED) otherwise. */
export const checkAdminAccess = () => get<{ superAdmin: true }>("/admin/access");

export interface Me {
  id: string;
  email: string | null;
  firstName: string | null;
  lastName: string | null;
  /** The profile picture (stored file path), or null for initials. */
  photoPath: string | null;
}
export const loadMe = () => get<Me>("/me");

/** Restores the session after a reload; true when the stored session is a verified super admin's. */
export async function resumeAdminSession(): Promise<boolean> {
  if (!(await refreshSession())) return false;
  try {
    await checkAdminAccess();
    return true;
  } catch (e) {
    if (e instanceof ApiError && (e.status === 403 || e.status === 401)) return false;
    throw e;
  }
}

export async function signOut(): Promise<void> {
  try {
    await post<void>("/auth/sign-out");
  } finally {
    setAccessToken(null);
  }
}

/** "Log out of all devices": every session of this account ends, and every trusted device. */
export async function signOutEverywhere(): Promise<void> {
  try {
    await post<void>("/auth/sign-out/everywhere");
    await post<void>("/auth/sign-out").catch(() => undefined);
  } finally {
    setAccessToken(null);
  }
}

// ---------- dashboard ----------

export interface AdminStats {
  conferences: { pendingApproval: number; active: number; archived: number; rejected: number; deleted: number; pendingDeletion: number };
  papers: { submitted: number; withdrawn: number; drafts: number };
  users: { total: number; disabled: number; superAdmins: number; newThisWeek: number };
  reviewsSubmitted: number;
  emailsLastWeek: { sent: number; queued: number; failed: number };
}
/** The dashboard chart: papers submitted and reviews sent per month of a year. */
export const loadMonthlyActivity = (year: number) =>
  get<{ year: number; years: number[]; months: { month: string; submissions: number; reviews: number }[] }>(`/admin/stats/activity${qs({ year })}`);
export const loadStats = () => get<AdminStats>("/admin/stats");

export interface ActivityEntry {
  id: number;
  occurredAt: string;
  action: string;
  entityType: string | null;
  entityId: string | null;
  actor: { id: string; name: string; email: string | null } | null;
  data: Record<string, unknown>;
}
export const loadActivity = (params: { limit?: number; before?: number | null; action?: string; actorId?: string; entityId?: string; from?: string; to?: string; q?: string } = {}) =>
  get<{ data: ActivityEntry[]; nextBefore: number | null }>(`/admin/activity${qs(params)}`);

// ---------- conferences ----------

export type ConferenceStatus = "pending_approval" | "active" | "archived" | "rejected" | "deleted";

export interface AdminConference {
  id: string;
  slug: string;
  acronym: string;
  title: string;
  status: ConferenceStatus;
  about: string | null;
  mode: string | null;
  venue: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  webPage: string | null;
  contactEmail: string | null;
  primaryArea: string | null;
  secondaryArea: string | null;
  startDate: string | null;
  endDate: string | null;
  submissionDeadline: string | null;
  cfpStatus: string;
  createdAt?: string;
  details: Record<string, unknown>;
  deletionRequest: { id: string; status: string; reason: string; adminNote: string | null; createdAt: string } | null;
  requester: { id: string; name: string; email: string | null; affiliation: string | null } | null;
  /** Submitted papers (drafts not counted). */
  papers: number;
  /** When the license ends (set by a Super Admin, else 30 days after creation). */
  licenseExpiry: string;
  /** No license date set yet: still on the 30-day trial. */
  onTrial: boolean;
  /** Suspended by a Super Admin: read-only for everyone else. */
  suspended: boolean;
  /** What it is doing (the conference list and detail page; not on CFP review rows). */
  figures?: ConferenceFigures;
}
export interface ConferenceFigures {
  /** Accepted papers, not withdrawn. */
  accepted: number;
  withdrawn: number;
  /** Reviews asked for (declined ones left out), handed in, and past due. */
  reviews: { done: number; total: number; overdue: number };
  /** People marked Registered, and fees recorded as Paid. */
  registrations: { total: number; paid: number };
  /** Fees recorded as Paid, taxes included, by currency (largest first). */
  fees: { currency: string; total: number; payments: number }[];
  chairs: number;
}
/** The dashboard's figures for the last `days` days (GET /admin/dashboard), each trend against the period before it. */
export interface PeriodCount { now: number; before: number }
export interface AdminDashboard {
  days: number;
  users: { total: number; verified: number; suspended: number; joined: PeriodCount; signedIn: number; twoStepOn: number };
  papers: { total: number; withdrawn: number; drafts: number; submitted: PeriodCount };
  reviews: { total: number; submitted: PeriodCount; onTimePercent: number | null; perPaper: number };
  emails: { sent: number; failed: number; waiting: number };
  fees: { byCurrency: { currency: string; total: number; payments: number }[]; conferences: number; today: number };
  ai: { costUsd: number; requests: number; failed: number };
}
export const loadDashboard = (days: number) => get<AdminDashboard>(`/admin/dashboard${qs({ days })}`);
export const loadConferences = (status?: ConferenceStatus) => get<AdminConference[]>(`/admin/conferences${qs({ status })}`);
/** The email text typed in the decision popup; `saveAsDefault` keeps it as the text of the next decisions. */
export interface DecisionEmailEdit { subject: string; body: string; saveAsDefault: boolean }
export const decideConferenceRequest = (id: string, approve: boolean, note?: string, email?: DecisionEmailEdit) =>
  postKept<void>(`/admin/conferences/${id}/decision`, { approve, note: note || null, ...(email ? { emailSubject: email.subject, emailBody: email.body, saveEmailAsDefault: email.saveAsDefault } : {}) });
/** Both decision emails as plain text (the popup's starting point) and the logo they carry. */
export const loadDecisionEmails = () => get<import("./decision-email").DecisionEmails>("/admin/decision-emails");
/** "Extend license": the license runs until `expiry` (YYYY-MM-DD); the chairs are told. */
export const extendLicense = (id: string, expiry: string) => post<void>(`/admin/conferences/${id}/license`, { expiry });

// ---------- license extension requests ----------

export type LicenseRequestStatus = "pending" | "approved" | "declined" | "withdrawn";
export interface LicenseRequest {
  id: string;
  requestedDate: string;
  reason: string | null;
  status: LicenseRequestStatus;
  decisionReason: string | null;
  newExpiry: string | null;
  createdAt: string;
  conferenceId: string;
  conferenceSlug: string;
  conferenceAcronym: string;
  conferenceTitle: string;
  currentExpiry: string | null;
  requestedByName: string;
  requestedByEmail: string | null;
}
export const loadLicenseRequests = (status: LicenseRequestStatus = "pending") => get<LicenseRequest[]>(`/admin/license-requests${qs({ status })}`);
export const decideLicenseRequest = (id: string, approve: boolean, v: { newExpiry?: string; reason?: string | null } = {}) =>
  postKept<void>(`/admin/license-requests/${id}/decision`, { approve, ...v });

// ---------- Calls for Papers waiting for approval ----------

export type CfpState = "draft" | "in_review" | "published" | "rejected" | "closed";
/** A conference in CFP Page Review: the page the chair chose and when the CFP was sent for approval. */
export interface AdminCfp extends AdminConference { cfpPage: string | null; cfpSubmittedAt: string | null }
export const loadCfps = (status: CfpState = "in_review") => get<AdminCfp[]>(`/admin/cfps${qs({ status })}`);
export const decideCfp = (conferenceId: string, approve: boolean, note?: string | null) => postKept<void>(`/admin/conferences/${conferenceId}/cfp/decision`, { approve, note: note || null });

// ---------- queue working state (claims, notes, messages) ----------

export interface AdminNote {
  id: string;
  itemId: string;
  kind: "note" | "message";
  text: string;
  createdAt: string;
  author: { id: string; name: string } | null;
}
export interface QueueState {
  claims: { itemId: string; admin: { id: string; name: string }; claimedAt: string }[];
  notes: AdminNote[];
}
export const loadQueueState = (queue: string) => get<QueueState>(`/admin/queues/${queue}`);
export const claimQueueItem = (queue: string, itemId: string) => put<void>(`/admin/queues/${queue}/${itemId}/claim`, {});
export const releaseQueueItem = (queue: string, itemId: string) => del<void>(`/admin/queues/${queue}/${itemId}/claim`);
export const addQueueNote = (queue: string, itemId: string, text: string) => post<AdminNote>(`/admin/queues/${queue}/${itemId}/notes`, { text });
/** "Ask for info" on a conference request: the chair gets the message; the request stays waiting. */
export const askForInfo = (conferenceId: string, message: string) => post<void>(`/admin/conferences/${conferenceId}/ask-info`, { message });

export const undeleteConference = (id: string) => post<void>(`/admin/conferences/${id}/undelete`);
export const archiveConference = (id: string) => post<void>(`/conferences/${id}/archive`);
export const restoreConference = (id: string) => post<void>(`/conferences/${id}/restore`);

export interface AdminPaper {
  id: string;
  paperId: string;
  title: string;
  status: string;
  outcome: string;
  decision: string | null;
  track: string | null;
  stage: string | null;
  reviewersWanted: number;
  reviewsIn: number;
  averageScore: number | null;
  /** Reviewers far apart (scores 2+ apart). */
  split?: boolean;
  authors?: { name: string; email: string | null; affiliation: string | null; corresponding: boolean }[];
  reviewers?: AdminReviewer[];
  submittedAt: string;
  updatedAt: string;
}
export interface AdminReviewer {
  userId: string;
  name: string;
  status: "assigned" | "accepted" | "declined" | "submitted" | "removed";
  byChair: boolean;
  dueAt: string | null;
  assignedAt: string;
  declineReason: string | null;
  reviewStatus: "draft" | "submitted" | null;
  score: number | null;
  recommendation: "accept" | "revise" | "reject" | null;
  submittedAt: string | null;
}
export const loadConferencePapers = (id: string) => get<AdminPaper[]>(`/admin/conferences/${id}/papers`);

export interface DeletionRequest {
  id: string;
  conferenceId: string;
  acronym: string;
  title: string;
  status: "pending" | "approved" | "rejected" | "cancelled";
  reason: string;
  adminNote: string | null;
  requestedBy: { id: string; name: string; email: string | null };
  createdAt: string;
  decidedAt: string | null;
}
export const loadDeletionRequests = (status?: DeletionRequest["status"]) =>
  get<DeletionRequest[]>(`/admin/deletion-requests${qs({ status })}`);
export const decideDeletionRequest = (id: string, approve: boolean, note?: string) =>
  postKept<void>(`/admin/deletion-requests/${id}/decision`, { approve, note: note || null });

// ---------- users ----------

export interface AdminUser {
  id: string;
  name: string;
  email: string | null;
  affiliation: string | null;
  country: string | null;
  roles: string[];
  status: "active" | "disabled";
  emailVerified: boolean;
  twoStepOn: boolean;
  createdAt: string;
  lastSignInAt: string | null;
  /** Their profile picture (a stored file path), or null. */
  photoPath: string | null;
  /** What they do: conferences chaired, papers (and accepted), reviews handed in and overdue. */
  work: { chairs: number; papers: number; accepted: number; reviews: number; overdue: number };
}
export interface AdminUserDetail extends AdminUser {
  conferences: { id: string; slug: string; acronym: string; title: string; status: string; roles: string[]; papers: number }[];
  recentActivity: ActivityEntry[];
}
export type UserRoleFilter = "chair" | "reviewer" | "author";
export type UserStateFilter = "active" | "unverified" | "suspended";
export interface AdminUsersSummary { total: number; joinedWeek: number; chairs: number; reviewers: number; activeReviewers: number; authors: number; unverified: number; suspended: number }
export const loadUsersSummary = () => get<AdminUsersSummary>("/admin/users/summary");
export const loadUsers = (params: { search?: string; cursor?: string; limit?: number; role?: UserRoleFilter; state?: UserStateFilter; joinedDays?: number } = {}) =>
  get<{ data: AdminUser[]; nextCursor: string | null }>(`/admin/users${qs(params)}`);
export const loadUser = (id: string) => get<AdminUserDetail>(`/admin/users/${id}`);

// Support actions on one account. The ones marked (step-up) ask for a fresh code first (api.ts handles it).
export interface AdminSession {
  id: string;
  signedInAt: string;
  lastActiveAt: string;
  userAgent: string | null;
  ipAddress: string | null;
}
export const loadUserSessions = (id: string) => get<AdminSession[]>(`/admin/users/${id}/sessions`);
export const revokeUserSession = (id: string, sessionId: string) => del<void>(`/admin/users/${id}/sessions/${sessionId}`);
/** (step-up) The authenticator app is removed; they set it up again at the next sign-in. */
export const resetUserMfa = (id: string) => post<void>(`/admin/users/${id}/reset-mfa`);
/** (step-up) Everything of `otherUserId` moves to `id`; the other account is closed. */
export const mergeUsers = (id: string, otherUserId: string) => post<void>(`/admin/users/${id}/merge`, { otherUserId });
/** (step-up) A read-only, 30-minute token for the user app as this person. */
export const viewAsUser = (id: string, reason: string) =>
  post<{ accessToken: string; expiresAt: string; user: { id: string; name: string; email: string | null } }>(`/admin/users/${id}/view-as`, { reason });
/** (step-up) Suspend: read-only for its chairs, authors and reviewers. */
export const suspendConference = (id: string, reason?: string) => post<void>(`/admin/conferences/${id}/suspend`, { reason: reason || null });
/** (step-up) Lift a suspension. */
export const reactivateConference = (id: string) => post<void>(`/admin/conferences/${id}/reactivate`);
export const suspendUser = (id: string, reason?: string) => post<AdminUser>(`/admin/users/${id}/suspend`, { reason: reason || undefined });
export const reactivateUser = (id: string) => post<AdminUser>(`/admin/users/${id}/reactivate`);

// ---------- master data ----------

export interface Society {
  id: string;
  key: string;
  name: string;
  acronym: string;
  url: string | null;
  status: "active" | "inactive";
  updatedAt: string;
}
export const loadSocieties = () => get<Society[]>("/admin/master-data/societies");
export const createSociety = (v: { name: string; acronym: string; url: string | null }) => post<Society>("/admin/master-data/societies", v);
export const updateSociety = (id: string, v: Partial<Pick<Society, "name" | "acronym" | "url" | "status">>) =>
  patch<Society>(`/admin/master-data/societies/${id}`, v);

export interface Institution {
  id: string;
  key: string;
  name: string;
  aliases: string[];
  country: string | null;
  city: string | null;
  website: string | null;
  departments: string[];
  status: "active" | "retired";
  mergedInto: { id: string; name: string } | null;
  people: number;
  updatedAt: string;
}
export const loadInstitutions = () => get<Institution[]>("/admin/master-data/institutions");
export const createInstitution = (v: { name: string; aliases: string[]; country: string | null; city: string | null; website: string | null; departments: string[] }) =>
  post<Institution>("/admin/master-data/institutions", v);
export const updateInstitution = (
  id: string,
  v: Partial<{ name: string; aliases: string[]; country: string | null; city: string | null; website: string | null; departments: string[]; status: "active" | "retired" }>,
) => patch<Institution>(`/admin/master-data/institutions/${id}`, v);
/** "Suggest with AI": the web's official name, place, website and other names for this name (saved; `refresh` asks again). */
export const suggestInstitution = (name: string, refresh = false) => post<InstitutionLookup>("/admin/master-data/institutions/suggest", { name, ...(refresh ? { refresh } : {}) });
export const mergeInstitution = (id: string, intoId: string) => post<Institution>(`/admin/master-data/institutions/${id}/merge`, { intoId });

export interface SecondaryArea {
  id: string;
  name: string;
  status: "active" | "retired";
  conferences: number;
}
export interface PrimaryArea extends SecondaryArea {
  subareas: SecondaryArea[];
}
export interface ResearchAreaGroup {
  label: string;
  areas: PrimaryArea[];
}
export const loadResearchAreas = () => get<ResearchAreaGroup[]>("/admin/master-data/research-areas");
export const createResearchArea = (v: { name: string; parentId?: string; groupLabel?: string }) =>
  post<{ id: string }>("/admin/master-data/research-areas", v);
export const updateResearchArea = (id: string, v: { name?: string; status?: "active" | "retired" }) =>
  patch<{ id: string; conferencesRenamed: number }>(`/admin/master-data/research-areas/${id}`, v);

// ---------- email templates ----------

export interface EmailTemplate {
  key: string;
  module: string | null;
  role: string | null;
  label: string;
  sendType: string | null;
  triggerText: string | null;
  recipients: string | null;
  subject: string;
  body: string;
  updatedAt: string | null;
}
export const loadEmailTemplates = () => get<EmailTemplate[]>("/admin/email-templates");
export const saveEmailTemplate = (key: string, v: { subject: string; body: string }) => put<EmailTemplate>(`/admin/email-templates/${encodeURIComponent(key)}`, v);
export const testEmailTemplate = (key: string, v: { subject?: string; body?: string }) =>
  post<void>(`/admin/email-templates/${encodeURIComponent(key)}/test`, v);

// ---------- Profile Verification: names members typed that are not on the lists ----------

export interface ProfileRequest {
  id: string;
  kind: "institution" | "society" | "research_area";
  name: string;
  /** A secondary research area: the primary area it was typed under. */
  parentName: string | null;
  url: string | null;
  status: "pending" | "approved" | "rejected";
  resolvedName: string | null;
  reason: string | null;
  createdAt: string;
  resolvedAt: string | null;
  requesters: { id: string; name: string; email: string | null }[];
  /** Waiting institutions: spellings that look like the same place share this value. */
  cluster: string;
  /** Waiting institutions: an entry already on the list that looks like the same place. */
  onList: { id: string; name: string; country: string | null } | null;
  /** Waiting institutions: the saved AI lookup, if one was run. */
  lookup: InstitutionLookup | null;
}
/** What "Look it up with AI" found on the web. */
export interface InstitutionLookup {
  found: boolean;
  name: string;
  city: string;
  state: string;
  country: string;
  website: string;
  aliases: string[];
  typedMatches: string[];
  confidence: "high" | "medium" | "low";
  note: string;
  sources: { title: string; url: string }[];
  lookedUpAt: string;
}
export const lookupInstitution = (id: string, v: { alsoIds?: string[]; refresh?: boolean }) => post<InstitutionLookup>(`/admin/profile-requests/${id}/lookup`, v);
export const loadProfileRequests = (kind: ProfileRequest["kind"], status: "pending" | "resolved" = "pending") => get<ProfileRequest[]>(`/admin/profile-requests${qs({ status, kind })}`);
/** Adds the name to the master data (or, with `intoId`, links it to an entry already listed); the members who typed it are updated and told. */
export const approveProfileRequest = (
  id: string,
  v: { name?: string; acronym?: string; url?: string; country?: string; city?: string; website?: string; aliases?: string[]; alsoIds?: string[]; group?: string; parentId?: string; intoId?: string },
) => post<void>(`/admin/profile-requests/${id}/approve`, v);
export const rejectProfileRequest = (id: string, reason: string, alsoIds?: string[]) => post<void>(`/admin/profile-requests/${id}/reject`, { reason, ...(alsoIds?.length ? { alsoIds } : {}) });

// ---------- Profile Verification: members asking for the green tick ----------

export interface ProfileVerificationRequest {
  id: string;
  status: "pending" | "approved" | "rejected" | "withdrawn";
  note: string | null;
  reason: string | null;
  createdAt: string;
  resolvedAt: string | null;
  person: {
    id: string;
    name: string;
    email: string | null;
    emailVerified: boolean;
    designation: string | null;
    affiliation: string | null;
    country: string | null;
    orcidId: string | null;
    institutionalEmail: string | null;
    institutionalEmailVerified: boolean;
    webPage: string | null;
  };
}
export const loadProfileVerifications = (status: "pending" | "resolved" = "pending") => get<ProfileVerificationRequest[]>(`/admin/profile-verifications${qs({ status })}`);
/** Green tick on the member's profile; they are emailed. */
export const approveProfileVerification = (id: string) => post<void>(`/admin/profile-verifications/${id}/approve`);
export const rejectProfileVerification = (id: string, reason: string) => post<void>(`/admin/profile-verifications/${id}/reject`, { reason });

// ---------- admins (the Admins page and the emailed invitation) ----------

export interface AdminTeamMember {
  id: string;
  name: string;
  email: string | null;
  photoPath: string | null;
  /** May add admins and take admin access away. */
  mainAdmin: boolean;
  /** Made admin from an existing user: they also use the user app. */
  alsoUser: boolean;
  twoStepOn: boolean;
  status: "active" | "disabled";
  lastSignInAt: string | null;
  adminSince: string | null;
  addedBy: string | null;
}
export interface AdminTeamInvite { id: string; email: string; name: string; existingUser: boolean; invitedBy: string | null; sentAt: string; expiresAt: string; expired: boolean }
export interface AdminTeam { canManage: boolean; admins: AdminTeamMember[]; invites: AdminTeamInvite[] }
export const loadAdminTeam = () => get<AdminTeam>("/admin/admins");
export const inviteAdmin = (v: { email: string; firstName?: string; lastName?: string }) => post<AdminTeam>("/admin/admins", v);
export const resendAdminInvite = (id: string) => post<AdminTeam>(`/admin/admins/invites/${id}/resend`);
export const cancelAdminInvite = (id: string) => del<AdminTeam>(`/admin/admins/invites/${id}`);
export const removeAdmin = (userId: string) => del<AdminTeam>(`/admin/admins/${userId}`);
export interface AdminInvitePreview { email: string; name: string; invitedBy: string | null; existingAccount: boolean; needsPassword: boolean }
export const loadAdminInvite = (token: string) => get<AdminInvitePreview>(`/admin-invite${qs({ token })}`);
export const acceptAdminInvite = (token: string, password?: string) => post<{ email: string }>("/admin-invite/accept", { token, password });

/* ---- System update notice: a message at the top of every screen, to warn people before an update ---- */
export type SystemNoticeTone = "info" | "warning" | "urgent";
export interface AdminSystemNotice {
  message: string;
  tone: SystemNoticeTone;
  hideAt: string | null;
  updatedAt: string;
  /** Showing to everyone right now. */
  active: boolean;
  updatedByName: string | null;
}
/** The "System is updating" screen, while it is on for everyone. */
export interface AdminUpdatingScreen {
  since: string;
  /** It turns off by itself at this time. */
  until: string;
}
export interface AdminSystemStatus {
  notice: AdminSystemNotice | null;
  updating: AdminUpdatingScreen | null;
}
const systemStatus = (r: Partial<AdminSystemStatus>): AdminSystemStatus => ({ notice: r.notice ?? null, updating: r.updating ?? null });
export const loadSystemNotice = () => get<AdminSystemStatus>("/admin/system-notice").then(systemStatus);
export const showSystemNotice = (v: { message: string; tone: SystemNoticeTone; hideAt: string | null }) =>
  put<AdminSystemStatus>("/admin/system-notice", v).then(systemStatus);
export const hideSystemNotice = () => del<AdminSystemStatus>("/admin/system-notice").then(systemStatus);
export const UPDATING_SCREEN_MINUTES = [15, 30, 60] as const;
export const startUpdatingScreen = (minutes: (typeof UPDATING_SCREEN_MINUTES)[number]) =>
  put<AdminSystemStatus>("/admin/system-notice/updating-screen", { minutes }).then(systemStatus);
export const stopUpdatingScreen = () => del<AdminSystemStatus>("/admin/system-notice/updating-screen").then(systemStatus);
