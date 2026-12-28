import type { AppNotification } from "@/types/notification";

/* What a notification's action button says and where it goes, and which role's notification it is — from the prototype's
   liveAlertOf (src/author-journey.jsx), which gives every database notification one primary action and an audience.

   Nothing stored is ever used as an address: the `link` column is not even read (see services/supabase/notifications.ts).
   The action is looked up by `kind`; the address is built here from this app's own routes or the prototype's page paths,
   with a conference slug that has been checked to be a plain slug and a paper label ("ISBM-680") that has been checked
   to be one, both URL-encoded.

   WHERE EACH ACTION GOES. Every action is a page of this app: `{ app: "/route" }`.

     kind                    label                        prototype page (pageToPath)                         target here
     member_invited          "See the invitation"         dashboard                                            app  /dashboard
     conference_decision     "Open My Conferences"        dashboard                                            app  /dashboard
     decision                "Open my submissions"        /prototype/author/<conference>/submissions           app  /author/<conference>/submissions  (ported)
     withdrawn               "Open my submissions"        /prototype/author/<conference>/submissions           app  /author/<conference>/submissions  (as an author)
                             "Open submissions"           /prototype/chair/<conference>                        app  /chair/<conference>  (as the conference's chair)
     review_assigned         "Open my review queue"       /prototype/reviewer/<conference>                     app  /reviewer/<conference>
     review_reminder         "Open my review queue"       /prototype/reviewer/<conference>                     app  /reviewer/<conference>
     review_edited           "Open my review"             /prototype/reviewer/<conference>/review/<paper>      app  /reviewer/<conference>/review/<paper>  (without its paper: the review queue)
     new_submission          "Open submissions"           /prototype/chair/<conference>                        app  /chair/<conference>
     invitation_answer       "Open reviewers"             /prototype/chair/<conference>/peer-review/reviewers  prototype
     assignment_declined     "Find a replacement"         /prototype/chair/<conference>/peer-review            prototype
     new_version             "Open Initial Check"         /prototype/chair/<conference>/initial-check          app  /chair/<conference>/initial-check[?search=<paper>]  (ported; the paper, when known, sets the ID filter once)
     extension_request       "Review request"             (chair)                                              app  /submissions/<paper>/chair/review  (only when its paper is known)
     extension_answer        "Open my review"             (reviewer)                                           app  /reviewer/<conference>/review/<paper>  (without its paper: the review queue)
     coauthor_added          "Open my paper"              /prototype/submissions/<paper>/author                app  /submissions/<paper>/author  (only when its paper is known)
     screening               "Open my paper"              /prototype/submissions/<paper>/author                app  /submissions/<paper>/author  (only when its paper is known)
     email (Emails tab)      "Open paper"                 /prototype/submissions/<paper>/author                app  /submissions/<paper>/author  (author's email; only when its paper is known)
                             "Open paper"                 /prototype/reviewer/<conference>/review/<paper>      prototype  (reviewer's email)

   As in the prototype, an action that needs a conference (or a paper) is left out when there is none. */

export type ActionTarget = { app: string };
export interface NotificationAction { label: string; href: string; /** True when it is a full page load instead of a client-side navigation (always false now). */ external: boolean }

// A plain conference slug, as the dashboard uses it in its own links; a paper label such as ISBM-680.
const SLUG = /^[a-z0-9][a-z0-9_-]{0,79}$/i;
const PAPER = /^[A-Za-z0-9]{1,40}-\d{1,9}$/;

type Chairs = ReadonlySet<string>;
type Maker = (n: Pick<AppNotification, "conference" | "paperLabel" | "email">, chairOf: Chairs) => { label: string; target: ActionTarget } | null;

const conf = (n: Pick<AppNotification, "conference">): string | null => (n.conference && SLUG.test(n.conference.slug) ? encodeURIComponent(n.conference.slug) : null);
const paper = (n: Pick<AppNotification, "paperLabel">): string | null => (n.paperLabel && PAPER.test(n.paperLabel) ? encodeURIComponent(n.paperLabel) : null);

/** A page of this app for a notification that names a conference. */
const inConferenceApp = (label: string, path: (c: string) => string): Maker => (n) => {
  const c = conf(n);
  return c ? { label, target: { app: path(c) } } : null;
};
const myPaper: Maker = (n) => {
  const p = paper(n);
  const c = conf(n);
  // Without its conference the older address still opens (and moves to the current one).
  return p ? { label: "Open my paper", target: { app: c ? `/author/${c}/submissions/${p}` : `/submissions/${p}/author` } } : null;
};

const ACTIONS: Record<string, Maker> = {
  member_invited: () => ({ label: "See the invitation", target: { app: "/dashboard" } }),
  // A decision on the conference itself: a conference this account chairs (approved, or brought back) opens its dashboard; a declined or deleted one
  // is no longer chaired, so My Requests shows what happened.
  conference_decision: (n, chairOf) => {
    const c = conf(n);
    return c && n.conference && chairOf.has(n.conference.slug)
      ? { label: "Open the conference", target: { app: `/chair/${c}/dashboard` } }
      : { label: "Open My Requests", target: { app: "/my-requests" } };
  },
  // The Super Admin's answer on the Call for Papers: its manager page (published, or sent back with the reason).
  cfp_decision: inConferenceApp("Open Call for Papers", (c) => `/chair/${c}/cfp`),
  // "Ask for info" on a conference request, and a suspension: the chair's own request / the conference.
  conference_info_requested: () => ({ label: "Open My Requests", target: { app: "/my-requests" } }),
  conference_suspension: inConferenceApp("Open the conference", (c) => `/chair/${c}/dashboard`),
  decision: inConferenceApp("Open my submissions", (c) => `/author/${c}/submissions`),
  withdrawn: (n, chairOf) => (n.conference && chairOf.has(n.conference.slug)
    ? inConferenceApp("Open submissions", (c) => `/chair/${c}`)(n, chairOf)
    : inConferenceApp("Open my submissions", (c) => `/author/${c}/submissions`)(n, chairOf)),
  review_assigned: inConferenceApp("Open my review queue", (c) => `/reviewer/${c}`),
  review_reminder: inConferenceApp("Open my review queue", (c) => `/reviewer/${c}`),
  review_edited: (n, chairOf) => {
    const p = paper(n);
    const c = conf(n);
    if (!c) return null;
    return p
      ? { label: "Open my review", target: { app: `/reviewer/${c}/review/${p}` } }
      : inConferenceApp("Open my review", (cc) => `/reviewer/${cc}`)(n, chairOf);
  },
  new_submission: inConferenceApp("Open submissions", (c) => `/chair/${c}`),
  invitation_answer: inConferenceApp("Open reviewers", (c) => `/chair/${c}/peer-review/reviewers`),
  assignment_declined: inConferenceApp("Find a replacement", (c) => `/chair/${c}/peer-review?filter=declined`),
  // Initial Check is ported. As the prototype's chair notification about a new version (`notifyChairNewVersion`, ctx.screeningSearch = the paper's
  // ID) it opens with the ID filter set to that paper; without a paper it opens the plain table (as the database notification does there).
  new_version: (n) => {
    const c = conf(n);
    if (!c) return null;
    const p = paper(n);
    return { label: "Open Initial Check", target: { app: `/chair/${c}/initial-check${p ? `?search=${p}` : ""}` } };
  },
  // "Ask for more time": the chair opens the paper's review page to approve or decline; the reviewer opens the review.
  extension_request: (n) => {
    const p = paper(n);
    const c = conf(n);
    return p ? { label: "Review request", target: { app: c ? `/chair/${c}/submissions/${p}/review` : `/submissions/${p}/chair/review` } } : null;
  },
  extension_answer: (n) => {
    const p = paper(n);
    const c = conf(n);
    if (!c) return null;
    return p ? { label: "Open my review", target: { app: `/reviewer/${c}/review/${p}` } } : { label: "Open my review queue", target: { app: `/reviewer/${c}` } };
  },
  // The own backend writes a few more kinds (Backend/src/modules/*): the chair's answer to "more time" is called extension_decision there, a moved
  // due date and a chair's message go to the reviewer, "fix this" to the authors, a sent review to the chairs.
  extension_decision: (n, chairOf) => ACTIONS.extension_answer(n, chairOf),
  due_date_changed: (n, chairOf) => ACTIONS.extension_answer(n, chairOf),
  reviewer_message: (n, chairOf) => ACTIONS.extension_answer(n, chairOf),
  assignment_removed: inConferenceApp("Open my review queue", (c) => `/reviewer/${c}`),
  fix_requested: myPaper,
  review_submitted: (n) => {
    const p = paper(n);
    const c = conf(n);
    return p ? { label: "Open reviews", target: { app: c ? `/chair/${c}/submissions/${p}/review` : `/submissions/${p}/chair/review` } } : null;
  },
  license_decision: inConferenceApp("Open Conference Details", (c) => `/chair/${c}/settings`),
  // What the own backend sends to the Super Admins (Backend notifySuperAdmins): each opens the console list where the request is answered.
  // The request's own drawer opens when its conference is known (`?open=<slug>`), otherwise the plain list.
  conference_request: (n) => {
    const c = conf(n);
    return { label: "Review request", target: { app: `/super-admin/conference-requests${c ? `?open=${c}` : ""}` } };
  },
  cfp_review: (n) => {
    const c = conf(n);
    return { label: "Review CFP page", target: { app: `/super-admin/cfp-review${c ? `?open=${c}` : ""}` } };
  },
  conference_request_cancelled: (n) => {
    const c = conf(n);
    return { label: "Open the request", target: { app: `/super-admin/conference-requests${c ? `?open=${c}` : ""}` } };
  },
  conference_deletion_request: () => ({ label: "Review request", target: { app: "/super-admin/deletion-requests" } }),
  license_request: () => ({ label: "Review request", target: { app: "/super-admin/license-requests" } }),
  // A new institution / society / research area a member typed: its list page shows the request.
  // A member asked for their profile to be verified; the Super Admin's answer comes back to them.
  profile_verification_request: () => ({ label: "Review request", target: { app: "/super-admin/profile-verification" } }),
  profile_verification_approved: () => ({ label: "Open my profile", target: { app: "/profile" } }),
  profile_verification_rejected: () => ({ label: "Open my profile", target: { app: "/profile" } }),
  profile_request_institution: () => ({ label: "Review request", target: { app: "/super-admin/institutions?tab=requests" } }),
  profile_request_society: () => ({ label: "Review request", target: { app: "/super-admin/societies?tab=requests" } }),
  profile_request_research_area: () => ({ label: "Review request", target: { app: "/super-admin/research-areas?tab=requests" } }),
  // The Super Admin's answer to a new institution / society a member typed.
  profile_request_approved: () => ({ label: "Open my profile", target: { app: "/profile" } }),
  profile_request_rejected: () => ({ label: "Open my profile", target: { app: "/profile" } }),
  coauthor_added: myPaper,
  screening: myPaper,
  // An email copy: "Open paper" (a reviewer's email goes to the review page, anyone else's to the paper), only when its paper is known.
  email: (n) => {
    const p = paper(n);
    const c = conf(n);
    if (!p) return null;
    if (n.email?.audience === "reviewer") return c ? { label: "Open paper", target: { app: `/reviewer/${c}/review/${p}` } } : null;
    return { label: "Open paper", target: { app: c ? `/author/${c}/submissions/${p}` : `/submissions/${p}/author` } };
  },
};

/** The action button of a notification, or null when the prototype gives it none (or what it needs is missing). */
export function actionOf(n: Pick<AppNotification, "kind" | "conference" | "paperLabel" | "email">, chairOf: Chairs = new Set()): NotificationAction | null {
  if (!Object.prototype.hasOwnProperty.call(ACTIONS, n.kind)) return null;
  const made = ACTIONS[n.kind](n, chairOf);
  if (!made) return null;
  return { label: made.label, href: made.target.app, external: false };
}

export type Audience = "author" | "reviewer" | "chair" | "admin";
export const AUDIENCE_LABEL: Record<Audience, string> = { author: "Author", reviewer: "Reviewer", chair: "Chair", admin: "Super Admin" };

const AUDIENCE: Record<string, Audience> = {
  decision: "author",
  review_assigned: "reviewer",
  member_invited: "reviewer",
  new_submission: "chair",
  invitation_answer: "chair",
  assignment_declined: "chair",
  conference_decision: "chair",
  cfp_decision: "chair",
  conference_info_requested: "chair",
  conference_suspension: "chair",
  conference_request_cancelled: "admin",
  coauthor_added: "author",
  screening: "author",
  review_reminder: "reviewer",
  review_edited: "reviewer",
  new_version: "chair",
  extension_request: "chair",
  extension_answer: "reviewer",
  extension_decision: "reviewer",
  due_date_changed: "reviewer",
  reviewer_message: "reviewer",
  assignment_removed: "reviewer",
  review_submitted: "chair",
  license_decision: "chair",
  conference_request: "admin",
  cfp_review: "admin",
  conference_deletion_request: "admin",
  license_request: "admin",
  profile_verification_request: "admin",
  profile_request_institution: "admin",
  profile_request_society: "admin",
  profile_request_research_area: "admin",
};

/** Whose notification it is — the role on its conference chip. A withdrawal goes to the conference's chairs and to the
 *  authors: the chair's copy when this account chairs that conference. Anything unmapped is an author's. */
export function audienceOf(n: Pick<AppNotification, "kind" | "conference" | "email">, chairOf: ReadonlySet<string>): Audience {
  if (n.kind === "email") return n.email?.audience ?? "author";
  if (n.kind === "withdrawn") return n.conference && chairOf.has(n.conference.slug) ? "chair" : "author";
  return Object.prototype.hasOwnProperty.call(AUDIENCE, n.kind) ? AUDIENCE[n.kind] : "author";
}
