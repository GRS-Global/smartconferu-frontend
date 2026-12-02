/* Registrations and payments (own backend, modules/registrations): every author of an accepted paper pays on their own (a paper with five
   authors has five records, all under the same paper id); participants without a paper (Standard, Student) have one each. A fee first
   recorded as Paid gets the conference's next receipt number. The receipt itself is drawn here, with the template the chair chose. */

import type { AttendanceMode, PaymentStatus } from "./chair";

export type RecordCategory = "author" | "standard" | "student";
/** The form offers Online and Offline; the others come from older records and imports. */
export type PaymentMethod = "online" | "offline" | "bank_transfer" | "card" | "cash" | "other";

export const METHOD_LABELS: Record<PaymentMethod, string> = {
  online: "Online", offline: "Offline", bank_transfer: "Bank transfer", card: "Card", cash: "Cash", other: "Other",
};
export const CATEGORY_LABELS: Record<RecordCategory, string> = { author: "Author", standard: "Standard", student: "Student" };

export interface ParticipationSummary { mode: AttendanceMode; conferenceDate: string; submittedAt: string; updatedAt: string }

/** One registration with its own payment (GET /conferences/{id}/participants). */
export interface RegistrationRecord {
  id: string;
  category: RecordCategory;
  submissionId: string | null;
  /** The author line on the paper (null: not on the author list, or not an author). */
  authorId: string | null;
  paperId: string | null;
  paperTitle: string | null;
  name: string;
  email: string;
  affiliation: string | null;
  country: string | null;
  attendance: AttendanceMode | null;
  registered: boolean;
  payment: PaymentStatus;
  amount: number | null;
  /** Its own currency, else the conference's. */
  currency: string | null;
  method: PaymentMethod | null;
  paidOn: string | null;
  transactionRef: string | null;
  payerName: string | null;
  signatureId: string | null;
  receiptNo: number | null;
  receiptSentAt: string | null;
  note: string | null;
  participation: ParticipationSummary | null;
  updatedAt: string;
}

/** What the chair saves (every field each time). */
export interface RecordInput {
  category: RecordCategory;
  submissionId: string | null;
  name: string;
  email: string;
  affiliation: string | null;
  country: string | null;
  attendance: AttendanceMode | null;
  registered: boolean;
  payment: PaymentStatus;
  amount: number | null;
  currency: string | null;
  method: PaymentMethod | null;
  paidOn: string | null;
  transactionRef: string | null;
  payerName: string | null;
  signatureId: string | null;
  note: string | null;
}

export interface RegistrationSettings {
  organiserName: string | null;
  /** A picture of the conference's certificate picture library. */
  organiserLogoId: string | null;
  /** The receipt design in use (Registration Settings › Receipt designs); null while none was made. */
  activeDesignId: string | null;
  participationFormOpen: boolean;
  updatedAt: string | null;
}

/** Everything a receipt prints. */
export interface ReceiptData {
  participantId: string;
  /** The conference's receipt design in use; null: none made yet (the Classic template is drawn). */
  design: { id: string; name: string; templateKey: string; design: import("@/features/certificates/studio/model").StudioDoc } | null;
  /** Author, Standard or Student. */
  category: string;
  attendance: AttendanceMode | null;
  receiptNo: number;
  date: string;
  amount: number;
  currency: string;
  amountInWords: string;
  method: PaymentMethod | null;
  methodLabel: string | null;
  reference: string | null;
  name: string;
  paperId: string | null;
  paperNo: number | null;
  /** How the conference writes its paper ids (Conference Settings › Submissions): #12, or the prefixed APME-12. */
  paperIdFormat: "numeric" | "prefixed";
  paperTitle: string | null;
  conference: { title: string; acronym: string; startDate: string | null; endDate: string | null; venue: string | null; city: string | null; country: string | null; logoPath: string | null };
  organiser: { name: string | null; logoId: string | null } | null;
  /** `imageUrl`: the picture's signed link (expires within the hour). */
  signature: { id: string; name: string; designation: string; imageUrl: string } | null;
}

/** A signature the conference prints on its payment receipts (its own, not the certificates'); the first one added is the default. */
export interface ReceiptSignature { id: string; name: string; designation: string; isDefault: boolean; createdAt: string; /** The picture's signed link (expires within the hour). */ imageUrl: string }

export interface SendReceiptsResult { sent: number; notSent: Array<{ participantId: string; name: string; reason: string }> }

export interface ParticipationAnswers {
  mode: AttendanceMode;
  conferenceDate: string;
  fullName: string;
  email: string;
  organization: string;
  designation: string;
  country: string;
  contactNumber: string;
  receiptName: string;
  travellingFrom: string | null;
  photoName: string;
  photoSize: number;
  submittedAt: string;
  updatedAt: string;
}

/** The author's participation form on their paper page (GET /submissions/{id}/participation). */
export interface ParticipationState {
  open: boolean;
  canFill: boolean;
  reason: string | null;
  participantId: string | null;
  paperId: string;
  paperTitle: string;
  conferenceYear: number | null;
  startDate: string | null;
  endDate: string | null;
  prefill: { fullName: string; email: string; organization: string | null; country: string | null; receiptName: string | null };
  form: ParticipationAnswers | null;
}

export interface ParticipationInput {
  mode: AttendanceMode;
  conferenceDate: string;
  fullName: string;
  email: string;
  organization: string;
  designation: string;
  country: string;
  contactNumber: string;
  receiptName: string;
  travellingFrom: string;
  /** Needed the first time; leave out to keep the one sent before. */
  photo: File | null;
}

/** How an author's line of an accepted paper shows on the chair's Registration page: the author, and their record when there is one. */
export interface AuthorRow {
  key: string;
  submissionId: string;
  paperId: string;
  paperTitle: string;
  position: number;
  name: string;
  email: string;
  affiliation: string;
  country: string;
  corresponding: boolean;
  record: RegistrationRecord | null;
}

/** A payment-receipt design of the conference, made in the design studio. */
export interface ReceiptDesign {
  id: string;
  name: string;
  templateKey: string;
  design: import("@/features/certificates/studio/model").StudioDoc;
  /** Every receipt of the conference uses it. */
  inUse: boolean;
  updatedByName: string | null;
  createdAt: string;
  updatedAt: string;
}
