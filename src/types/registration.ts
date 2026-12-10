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

/** A tax on a payment as the chair records it: any name (GST, VAT, Sales tax…) and its rate in percent. */
export interface TaxValue { name: string; rate: number }
/** A tax with its amount worked out on the fee. */
export interface TaxLine extends TaxValue { amount: number }

/** A receipt number as printed: 1 → "0001". */
export const receiptNumber = (no: number): string => String(no).padStart(4, "0");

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
  /** The day they registered (YYYY-MM-DD); null while not registered. */
  registeredOn: string | null;
  payment: PaymentStatus;
  /** The fee before tax. */
  amount: number | null;
  /** Taxes on the fee (empty: no tax). */
  taxes: TaxLine[];
  /** What was received: the fee plus its taxes. */
  total: number | null;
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
  /** null: kept as recorded, or today when Registered is first turned on. */
  registeredOn: string | null;
  payment: PaymentStatus;
  /** The fee before tax. */
  amount: number | null;
  /** Paid only; empty: no tax. */
  taxes: TaxValue[];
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
  /** GSTIN, VAT no.…: printed only on receipts that include tax. */
  taxRegistrationNo: string | null;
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
  /** As printed: "0001". */
  receiptNumber: string;
  date: string;
  /** What was received: the fee plus its taxes. */
  amount: number;
  /** The fee before tax. */
  fee: number;
  /** Empty: no tax (the receipt shows no tax section). */
  taxes: TaxLine[];
  taxTotal: number;
  /** Only when the receipt has taxes. */
  taxRegistrationNo: string | null;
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

/** The Registration page's search and filters (GET /conferences/{id}/registration-rows). */
export interface RegistrationRowsQuery {
  q: string;
  payment: "all" | "paid" | "not_paid" | "waived" | "unregistered";
  attends: "all" | "physical" | "virtual" | "unknown";
  /** Registered on or after / on or before, YYYY-MM-DD; "" = no limit. */
  from: string;
  to: string;
}

/** The figures of the whole conference (the tiles), whatever the filters. */
export interface RegistrationFacets {
  authors: number;
  registered: number;
  paid: number;
  waived: number;
  forms: number;
  settled: number;
  /** Authors the search and filters keep. */
  matching: number;
  received: { currency: string; total: number }[];
  taxes: { name: string; rate: number }[];
}

/** An accepted paper with all its authors; `shown` are the ones the filters keep. */
export interface PaperRows {
  submissionId: string;
  paperId: string;
  paperTitle: string;
  all: AuthorRow[];
  shown: AuthorRow[];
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

/** One row of an import, as the server checked it. */
export interface ImportRowResult {
  row: number;
  status: "new" | "update" | "unchanged" | "error";
  key: string;
  label: string;
  changes: Array<{ field: string; from: string | null; to: string | null }>;
  errors: string[];
  warnings: string[];
}
export interface ImportResult {
  kind: "papers" | "participants";
  applied: boolean;
  counts: { new: number; update: number; unchanged: number; error: number };
  rows: ImportRowResult[];
}
