import type { IconName, RoleId } from "./types";

export interface Journey {
  role: RoleId;
  title: string;
  /** Who this person is, in one or two plain sentences. */
  who: string;
  /** What they see after signing in. */
  landing: string;
  responsibilities: string[];
  /** Ordered steps; `module` opens that module's detail. */
  steps: { title: string; text: string; module?: string }[];
}

export const JOURNEYS: Journey[] = [
  {
    role: "visitor", title: "Visitor", who: "Anyone who has not signed in. They can read public pages and open a published call for papers.",
    landing: "The public pages: the home page, a conference's call for papers, public receipts and the Smart CFP preview.",
    responsibilities: ["Read a conference's call for papers", "Create an account to submit a paper", "Check a receipt link they were sent"],
    steps: [
      { title: "Open a call for papers", text: "A published conference has a public page with its topics, dates and submission guidelines.", module: "public-cfp-page" },
      { title: "Create an account", text: "Sign up with an email address and confirm it with the link that is emailed.", module: "register" },
      { title: "Sign in", text: "Use a password, a code sent by email, or a linked sign-in such as ORCID.", module: "sign-in" },
    ],
  },
  {
    role: "author", title: "Author", who: "Anyone who submits a paper or is listed as an author on one. This is not a stored role: it comes from the papers a person is attached to.",
    landing: "My Conferences, the list of conferences the person takes part in. Opening one shows the author Dashboard with to-dos and key dates.",
    responsibilities: ["Complete the profile", "Submit the paper and its authors", "Answer requests to fix or revise", "Register after acceptance"],
    steps: [
      { title: "Complete the profile", text: "Name, institute, country and city are needed before submitting.", module: "my-profile" },
      { title: "Find the conference", text: "My Conferences lists the conferences and invitations of the account.", module: "my-conferences" },
      { title: "Submit the paper", text: "Drop the PDF, let Smart Fill complete the form, then confirm the authors and declarations.", module: "submit-paper" },
      { title: "Follow the paper", text: "My Submissions shows each paper with its next step in plain words.", module: "my-submissions" },
      { title: "Revise if asked", text: "A paper sent back by a check or a decision gets a new version from the author.", module: "author-paper-page" },
      { title: "Read the decision and register", text: "Accepted papers move to registration; the chair records payment and attendance.", module: "registration-handoff" },
    ],
  },
  {
    role: "reviewer", title: "Reviewer", who: "A person a chair assigns to review papers. Reviewers see only the papers assigned to them.",
    landing: "The reviewer Dashboard and My Reviews, with the assigned papers, due dates and status.",
    responsibilities: ["Accept or decline an assignment, with a reason if declining", "Confirm there is no conflict of interest", "Submit the review before the due date"],
    steps: [
      { title: "Receive an invitation", text: "A chair invites the reviewer by email; the assignment starts when the invitation is accepted.", module: "review-invitation" },
      { title: "Open My Reviews", text: "The dashboard lists assigned papers with due dates.", module: "reviewer-dashboard" },
      { title: "Write the review", text: "Fill in the chair's review form; drafts are saved as you go.", module: "review-form" },
      { title: "Polish the wording", text: "Smart Assist offers three better-worded versions of the reviewer's own text.", module: "smart-assist-review" },
      { title: "Ask for more time", text: "A reviewer can request an extension; the chair approves or declines.", module: "time-extensions" },
    ],
  },
  {
    role: "chair", title: "Chair", who: "Runs a conference. A track chair is treated as a chair in the screens. The conference creator is a chair too.",
    landing: "The conference Dashboard (opened from My Conferences) with the setup checklist and figures about papers and reviewers.",
    responsibilities: ["Create and configure the conference", "Publish the call for papers", "Screen, assign and decide papers", "Manage registration and read analytics"],
    steps: [
      { title: "Create the conference", text: "One long form with a live preview and a list of what is still required.", module: "create-conference" },
      { title: "Follow the setup checklist", text: "A guided checklist and tour take a new chair through the settings.", module: "setup-checklist-tour" },
      { title: "Publish the call for papers", text: "The call page opens to authors once it is published.", module: "call-for-papers" },
      { title: "Screen new papers", text: "Initial Check and Plagiarism Check decide which papers go to review.", module: "initial-check" },
      { title: "Assign reviewers", text: "Pick reviewers by hand or use auto-assign, with conflict checks and load limits.", module: "peer-review" },
      { title: "Record and send decisions", text: "Choose a decision for each paper, then send it to the authors.", module: "decisions" },
      { title: "Handle registration", text: "Accepted authors register; payments are recorded by hand.", module: "registration" },
      { title: "Read the analytics", text: "Figures for submissions, people, countries, reviews and comparisons.", module: "analytics-overview" },
    ],
  },
  {
    role: "super_admin", title: "Super Admin", who: "Staff who run the platform. It is a flag on the account and counts only after two-step verification.",
    landing: "The Super Admin console with a dashboard of pending items and approval queues.",
    responsibilities: ["Approve requests and queues", "Look after users, conferences and master data", "Publish a system notice", "Review the audit log"],
    steps: [
      { title: "Sign in with two-step verification", text: "Super Admin powers apply only in a verified session.", module: "two-step-verification" },
      { title: "Open the console", text: "The console gathers queues, users, conferences and platform settings.", module: "super-admin-console" },
      { title: "Set platform options", text: "Platform settings switch some features on or off for everyone.", module: "platform-settings" },
      { title: "Tell users about updates", text: "A system notice can warn that the platform is updating.", module: "system-notice" },
    ],
  },
];

export interface LifeStep {
  id: string; icon: IconName; title: string; actor: string;
  /** Short line under the node. */
  tag: string;
  text: string;
  happens: string[];
  after: string;
  module: string;
}

/** The real path of a paper (from the code: stage.ts, submissions.service, reviews). */
export const LIFECYCLE: LifeStep[] = [
  { id: "submit", icon: "upload", title: "Submit", actor: "Author", tag: "Paper Upload Pending, then Under Review", module: "submit-paper",
    text: "The author drops a PDF, Smart Fill completes the form, and the paper gets an ID.",
    happens: ["Allowed only while the call is published, before the deadline and under the conference limits", "A duplicate title is stopped", "A chair can also submit on behalf of an author"],
    after: "The author gets a confirmation email, co-authors with accounts are told, and the chairs get an alert." },
  { id: "initial", icon: "check", title: "Initial Check", actor: "Chair", tag: "Due, With author, On hold", module: "initial-check",
    text: "The chair checks the paper against the basics: format, language, scope and page count.",
    happens: ["Choices: Check Cleared, Hold, Revision or Reject", "The chair picks a reason, or adds reasons of their own", "An optional Scope column is the chair's own note"],
    after: "Authors are told only when the chair clicks Send Email. Reminders go out before the deadline you set." },
  { id: "plag", icon: "search", title: "Plagiarism Check", actor: "Chair", tag: "Ready to send, In iThenticate, Report added", module: "plagiarism-check",
    text: "The paper goes to the similarity tool, then the report and its percentages are added.",
    happens: ["The chair marks it as sent, then adds the report PDF with the similarity and AI percentages", "Choices: Plag Cleared, Hold, Revision or Reject"],
    after: "A revision or reject sends an email, with the report attached if the chair shares it, plus the same reminder steps." },
  { id: "assign", icon: "users", title: "Assign reviewers", actor: "Chair", tag: "Needs reviewers", module: "peer-review",
    text: "The chair picks reviewers by hand or uses auto-assign.",
    happens: ["Conflicts of interest and reviewer load are checked", "Limits on reviewers per paper and papers per reviewer are enforced", "Invited members start when they accept the invitation"],
    after: "The reviewer gets a bell notification and an email; an AI summary of the paper is prepared for reviewers." },
  { id: "respond", icon: "send", title: "Reviewer responds", actor: "Reviewer", tag: "Assigned, Accepted, Declined", module: "review-invitation",
    text: "The reviewer accepts or declines. Accepting means confirming there is no conflict of interest.",
    happens: ["A decline needs a reason", "Chairs are told when someone declines"],
    after: "The assignment moves from assigned to accepted or declined." },
  { id: "review", icon: "star", title: "Review", actor: "Reviewer", tag: "Draft, Submitted", module: "review-form",
    text: "The reviewer fills in the chair's review form. Drafts autosave, then the review is submitted.",
    happens: ["Smart Assist can reword the text in three styles", "Reviewers can ask for more time", "Reminders and overdue notices run by themselves"],
    after: "Chairs are notified; when the last review arrives the chair is told the paper is ready to decide." },
  { id: "decide", icon: "award", title: "Decision", actor: "Chair", tag: "Accept, Revision, Waitlist, Reject", module: "decisions",
    text: "The chair records a decision, then sends it to the authors as a separate step.",
    happens: ["Decision names, colours and the wording the author sees can be changed per conference", "Reviewer comments reach authors only if sharing is on and the chair ticks them"],
    after: "Authors get the email for that outcome; everyone who reviewed is told the final decision." },
  { id: "revise", icon: "refresh", title: "Revision rounds", actor: "Author and Chair", tag: "Round 2, 3, ...", module: "review-rounds",
    text: "After a Revision decision the author uploads a new version. It is screened again, then goes back for another round.",
    happens: ["Same reviewers automatically only if the conference turns that on; otherwise the chair starts the round", "Finished rounds stay readable"],
    after: "The paper returns to Under Review for the new round." },
  { id: "register", icon: "flag", title: "Registration", actor: "Author and Chair", tag: "Registration pending, Registered", module: "registration-handoff",
    text: "Accepted authors register. Payment and attendance are recorded by the chair.",
    happens: ["Authors are locked from editing unless the conference allows edits after acceptance", "Payments are recorded by hand; there is no online gateway"],
    after: "The paper shows Registered once a fee is recorded as paid or waived." },
];
