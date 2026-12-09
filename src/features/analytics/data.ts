import type { Tone } from "./chart-theme";

/* What the Analytics page shows (the prototype's src/chair-analytics/data.js). The figures are worked out by the own backend from the conference's
   own submitted papers (Backend/src/modules/analytics; same shapes as its analytics.types.ts), so nothing is made up. What the data does not hold is
   `null`, and its tab shows the prototype's empty state:
   - rounds (the CFP has no rounds) have no data; the Review tab has no design yet;
   - countries, institutions, regions and authors come from the authors' declared country and affiliation, so they are only as complete as what
     authors typed. A paper whose authors gave no country is left out of the country, region and domestic / international figures. */

export interface Summary {
  totalPapers: number; uniqueAuthors: number; countries: number | null; organizations: number | null;
  accepted: number; rejected: number; awaitingDecision: number; underReview: number;
  acceptanceRate: number;
  domesticPapers: number | null; internationalPapers: number | null; domesticPct: number | null; internationalPct: number | null;
  domesticAccepted: number; internationalAccepted: number; domesticRejected: number; internationalRejected: number;
  domesticAcceptRate: number; internationalAcceptRate: number;
  domesticCountry: string;
}
/** One decision the chair set up in Conference Settings (`outcome` picks its icon; "no_decision" = still open). */
export interface DecisionRow { label: string; outcome: string; count: number; tone: Tone }
export interface KeywordRow { keyword: string; count: number }
export interface AuthorStats {
  unique: number; repeatAuthors: number; repeatAuthorsPct: number;
  avgAuthorsPerPaper: number; maxAuthorsOnPaper: number;
  singleAuthorPapers: number; singleAuthorPapersPct: number; multiAuthorPapers: number;
  avgSubmissionsPerAuthor: number; maxSubmissionsByAuthor: number;
  singlePaperAuthors: number; multiPaperAuthors: number;
  submissionsPerAuthorHistogram: Array<{ bucket: string; authors: number }>;
  authorsPerSubmissionHistogram: Array<{ bucket: string; papers: number }>;
}
export interface InstitutionRow { rank: number; name: string; country: string; submitted: number; accepted: number }
export interface CountryRow { country: string; region: string; papersSubmitted: number; papersAccepted: number; affiliations: number; acceptanceRate: number; authorsSubmitted: number; authorsAccepted: number }
export interface RegionRow { region: string; papersSubmitted: number; papersAccepted: number; countries: number; acceptanceRate: number; sharePct: number; authorsSubmitted: number; authorsAccepted: number }

/* The chair's own submission rounds (the Rounds tab of Analytics): `start` / `end` are YYYY-MM-DD, both days included. */
export interface RoundDef { name: string; start: string; end: string }
export interface RoundRow extends RoundDef { days: number; total: number; accepted: number; rejected: number; domestic: number; international: number; acceptanceRate: number }

export interface AnalyticsData {
  summary: Summary;
  /** null while the chair has set no rounds. */
  rounds: { rows: RoundRow[]; outside: number } | null;
  submissionsOverTime: Array<{ date: string; cumulative: number }> | null;
  peakDay: { date: string; count: number } | null;
  submissionWindowDays: number;
  submissionsPerDay: Array<{ date: string; count: number }> | null;
  decisionBreakdown: DecisionRow[];
  topKeywords: KeywordRow[];
  keywordStats: { listed: number; unique: number; mentions: number } | null;
  authors: AuthorStats | null;
  institutions: { unique: number; domestic: number; international: number; table: InstitutionRow[] } | null;
  countries: { unique: number; leadingCountry: { country: string; papers: number; sharePct: number }; table: CountryRow[] } | null;
  region: { regionsWithPapers: number; leadingRegion: { region: string; papers: number; sharePct: number }; table: RegionRow[] } | null;
}

/* The Review tab (GET conferences/:id/analytics/reviews; Backend/src/modules/analytics/review-analytics.types.ts). Current review round only. */
export interface ReviewerRow {
  reviewerId: string; name: string; assigned: number; completed: number; pending: number; overdue: number; declined: number;
  avgTurnaroundDays: number | null; avgCommentWords: number | null;
}
export interface DisagreementRow { paperNo: number; title: string; reviews: number; accept: number; revise: number; reject: number; minScore: number | null; maxScore: number | null }
export interface ReviewAnalytics {
  summary: {
    assignments: number; submitted: number; pending: number; overdue: number; declined: number; completionRate: number;
    avgTurnaroundDays: number | null; acceptanceRate: number | null; papers: number; papersWithoutReviewer: number; fullyReviewedPapers: number;
  };
  statusBreakdown: Array<{ status: string; label: string; count: number }>;
  reviewsPerPaper: Array<{ bucket: string; papers: number }>;
  progressOverTime: Array<{ date: string; reviews: number }> | null;
  deadline: string | null;
  reviewers: ReviewerRow[];
  workload: Array<{ bucket: string; reviewers: number }>;
  recommendations: Array<{ recommendation: string; label: string; count: number }>;
  confidence: Array<{ confidence: string; label: string; count: number }>;
  scores: Array<{ score: number; count: number }>;
  avgScore: number | null;
  agreement: { comparable: number; unanimous: number; split: number; unanimousPct: number | null; mostSplit: DisagreementRow[] };
  comments: { avgWords: number | null; shortReviews: number; shortThreshold: number };
  declineReasons: Array<{ reason: string; count: number }>;
  extensions: { total: number; pending: number; approved: number; declined: number; approvedPct: number | null; avgDaysAsked: number | null; reviewersAsking: number };
  decisionMatch: {
    decided: number; matched: number; matchedPct: number | null; awaitingDecision: number;
    rows: Array<{ consensus: string; label: string; accepted: number; revision: number; rejected: number; other: number; total: number }>;
  };
}
