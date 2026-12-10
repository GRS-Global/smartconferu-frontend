import { api, apiBlob } from "@/lib/api-client";
import { DATA_SOURCE } from "@/lib/config";
import type {
  AuthorRow, ImportResult, PaperRows, RegistrationFacets, RegistrationRowsQuery, ParticipationAnswers, ParticipationInput, ParticipationState, ReceiptData, ReceiptDesign, ReceiptSignature, RecordInput, RegistrationRecord, RegistrationSettings, SendReceiptsResult,
} from "@/types/registration";
import { ServiceError } from "./errors";

/* Registrations, payments, receipts and the participation form (own backend only: Backend/src/modules/registrations). Conferences are
   addressed by slug. In mock or Supabase mode every call says the screen needs the own backend. */

function needApi(): void {
  if (DATA_SOURCE !== "api") throw new ServiceError("Registration and payments need the own backend (NEXT_PUBLIC_DATA_SOURCE=api).");
}
const e = encodeURIComponent;

/* Saves that change what a receipt prints (a design, the settings, the signatures) are tracked until the server answered; a read of the
   designs or of a receipt waits for them first. So leaving the design studio straight after a change (its last change is sent as the
   studio closes) and looking at the designs or downloading a receipt always shows that change. */
const inFlight = new Set<Promise<unknown>>();
function tracked<T>(p: Promise<T>): Promise<T> {
  inFlight.add(p);
  const done = () => { inFlight.delete(p); };
  p.then(done, done);
  return p;
}
const settled = () => Promise.allSettled([...inFlight]);

interface RowsDto {
  papers: Array<{ submissionId: string; paperId: string; paperTitle: string; authors: Array<{ position: number; name: string; email: string; affiliation: string; country: string; corresponding: boolean; record: RegistrationRecord | null; match: boolean }> }>;
  total: number;
  facets: RegistrationFacets;
}

function toPaperRows(dto: RowsDto): PaperRows[] {
  return dto.papers.map((p) => {
    const all: AuthorRow[] = p.authors.map((a) => ({ key: `${p.submissionId}:${a.position}`, submissionId: p.submissionId, paperId: p.paperId, paperTitle: p.paperTitle, position: a.position, name: a.name, email: a.email, affiliation: a.affiliation, country: a.country, corresponding: a.corresponding, record: a.record }));
    return { submissionId: p.submissionId, paperId: p.paperId, paperTitle: p.paperTitle, all, shown: all.filter((_, i) => p.authors[i].match) };
  });
}

export const registrations = {
  /** One page of accepted papers (with all their authors) that have an author the filters keep, and the figures of the whole conference. */
  async rowsPage(slug: string, q: RegistrationRowsQuery, offset: number, limit = 25): Promise<{ papers: PaperRows[]; total: number; facets: RegistrationFacets }> {
    needApi();
    const query: Record<string, string | number> = { limit, offset };
    if (q.q.trim()) query.q = q.q.trim();
    if (q.payment !== "all") query.payment = q.payment;
    if (q.attends !== "all") query.attends = q.attends;
    if (q.from) query.from = q.from;
    if (q.to) query.to = q.to;
    const dto = await api<RowsDto>(`/conferences/${e(slug)}/registration-rows`, { query });
    return { papers: toPaperRows(dto), total: dto.total, facets: dto.facets };
  },
  /** Every author of every accepted paper (for the import sheet), read a page at a time. */
  async allAuthors(slug: string): Promise<AuthorRow[]> {
    needApi();
    const none: RegistrationRowsQuery = { q: "", payment: "all", attends: "all", from: "", to: "" };
    const rows: AuthorRow[] = [];
    for (let offset = 0; ; offset += 100) {
      const page = await this.rowsPage(slug, none, offset, 100);
      for (const p of page.papers) rows.push(...p.all);
      if (offset + 100 >= page.total) return rows;
    }
  },
  save(slug: string, id: string | null, input: RecordInput): Promise<RegistrationRecord> {
    needApi();
    return id
      ? api<RegistrationRecord>(`/conferences/${e(slug)}/participants/${id}`, { method: "PUT", body: input })
      : api<RegistrationRecord>(`/conferences/${e(slug)}/participants`, { method: "POST", body: input });
  },
  async remove(slug: string, id: string): Promise<void> {
    needApi();
    await api(`/conferences/${e(slug)}/participants/${id}`, { method: "DELETE" });
  },
  async designs(slug: string): Promise<ReceiptDesign[]> {
    needApi();
    await settled();
    return api<ReceiptDesign[]>(`/conferences/${e(slug)}/receipt-designs`);
  },
  /** A new design (from a template, or a copy of another). The first one of a conference is the one in use. */
  addDesign(slug: string, input: { name: string; templateKey: string; design: ReceiptDesign["design"]; use?: boolean }): Promise<ReceiptDesign> {
    needApi();
    return api<ReceiptDesign>(`/conferences/${e(slug)}/receipt-designs`, { method: "POST", body: input });
  },
  saveDesign(slug: string, id: string, patch: { name?: string; templateKey?: string; design?: ReceiptDesign["design"] }): Promise<ReceiptDesign> {
    needApi();
    return tracked(api<ReceiptDesign>(`/conferences/${e(slug)}/receipt-designs/${id}`, { method: "PATCH", body: patch }));
  },
  useDesign(slug: string, id: string): Promise<ReceiptDesign> {
    needApi();
    return tracked(api<ReceiptDesign>(`/conferences/${e(slug)}/receipt-designs/${id}/use`, { method: "POST" }));
  },
  async removeDesign(slug: string, id: string): Promise<void> {
    needApi();
    await api(`/conferences/${e(slug)}/receipt-designs/${id}`, { method: "DELETE" });
  },
  signatures(slug: string): Promise<ReceiptSignature[]> {
    needApi();
    return api<ReceiptSignature[]>(`/conferences/${e(slug)}/receipt-signatures`);
  },
  /** PNG (transparent works best), JPG or WebP, up to 1 MB. The first one becomes the default. */
  addSignature(slug: string, input: { name: string; designation: string; file: File }): Promise<ReceiptSignature> {
    needApi();
    const form = new FormData();
    form.append("name", input.name);
    if (input.designation) form.append("designation", input.designation);
    form.append("file", input.file);
    return api<ReceiptSignature>(`/conferences/${e(slug)}/receipt-signatures`, { method: "POST", body: form });
  },
  /** Payments without a chosen signature print the default one. Returns the list.  */
  defaultSignature(slug: string, id: string): Promise<ReceiptSignature[]> {
    needApi();
    return tracked(api<ReceiptSignature[]>(`/conferences/${e(slug)}/receipt-signatures/${id}/default`, { method: "POST" }));
  },
  async removeSignature(slug: string, id: string): Promise<void> {
    needApi();
    await api(`/conferences/${e(slug)}/receipt-signatures/${id}`, { method: "DELETE" });
  },
  async settings(slug: string): Promise<RegistrationSettings> {
    needApi();
    await settled();
    return api<RegistrationSettings>(`/conferences/${e(slug)}/registration-settings`);
  },
  /** The design in use is changed with useDesign, not here. */
  saveSettings(slug: string, s: Omit<RegistrationSettings, "updatedAt" | "activeDesignId">): Promise<RegistrationSettings> {
    needApi();
    return tracked(api<RegistrationSettings>(`/conferences/${e(slug)}/registration-settings`, { method: "PUT", body: s }));
  },
  /** A receipt, for the chairs. */
  async receipt(slug: string, id: string): Promise<ReceiptData> {
    needApi();
    await settled();
    return api<ReceiptData>(`/conferences/${e(slug)}/participants/${id}/receipt-data`);
  },
  /** A receipt from the paper page (the chairs, and that author). */
  async paperReceipt(submissionId: string, id: string): Promise<ReceiptData> {
    needApi();
    await settled();
    return api<ReceiptData>(`/submissions/${submissionId}/participants/${id}/receipt-data`);
  },
  /** A receipt by the link in its email (no sign-in). */
  publicReceipt(token: string): Promise<ReceiptData> {
    needApi();
    return api<ReceiptData>(`/receipts/${e(token)}`, { auth: false });
  },
  /** A sheet's rows (cell text keyed by column). apply false: only check them; true: save all, or none while any has an error. */
  importRows(slug: string, rows: Array<Record<string, string | number>>, apply: boolean): Promise<ImportResult> {
    needApi();
    return api<ImportResult>(`/conferences/${e(slug)}/registrations/import`, { method: "POST", body: { kind: "participants", rows, apply } });
  },
  sendReceipts(slug: string, ids: string[]): Promise<SendReceiptsResult> {
    needApi();
    return api<SendReceiptsResult>(`/conferences/${e(slug)}/receipts/send`, { method: "POST", body: { participantIds: ids } });
  },
  participation(submissionId: string): Promise<ParticipationState> {
    needApi();
    return api<ParticipationState>(`/submissions/${submissionId}/participation`);
  },
  saveParticipation(submissionId: string, input: ParticipationInput): Promise<ParticipationState> {
    needApi();
    const form = new FormData();
    // Text fields first: the server reads them before the file.
    const fields: Array<[string, string]> = [
      ["mode", input.mode], ["conferenceDate", input.conferenceDate], ["fullName", input.fullName], ["email", input.email],
      ["organization", input.organization], ["designation", input.designation], ["country", input.country],
      ["contactNumber", input.contactNumber], ["receiptName", input.receiptName],
    ];
    if (input.mode === "physical") fields.push(["travellingFrom", input.travellingFrom]);
    for (const [k, v] of fields) form.append(k, v);
    if (input.photo) form.append("photo", input.photo);
    return api<ParticipationState>(`/submissions/${submissionId}/participation`, { method: "PUT", body: form });
  },
  /** An author's form, for the chairs (null: not filled in yet). */
  chairParticipation(slug: string, id: string): Promise<ParticipationAnswers | null> {
    needApi();
    return api<ParticipationAnswers | null>(`/conferences/${e(slug)}/participants/${id}/participation`);
  },
  chairPhoto(slug: string, id: string): Promise<Blob> {
    needApi();
    return apiBlob(`/conferences/${e(slug)}/participants/${id}/participation/photo`);
  },
  ownPhoto(submissionId: string): Promise<Blob> {
    needApi();
    return apiBlob(`/submissions/${submissionId}/participation/photo`);
  },
};
