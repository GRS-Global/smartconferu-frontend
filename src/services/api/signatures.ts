import { api } from "@/lib/api-client";
import { rememberSignatureImages } from "@/features/certificates/studio/images";
import type { SignatureService } from "../signatures";
import type { SignatureRecord } from "../signatures";

/* The conference's signature library through the own backend (Backend/src/modules/certificates, "Signature library" in ../API.md). Every answer
   carries each signature's signed picture link, remembered for drawing it (features/certificates/studio/images.ts). */

function remember<T extends SignatureRecord | SignatureRecord[]>(r: T): T {
  for (const s of Array.isArray(r) ? r : [r]) if (s.imageUrl) rememberSignatureImages({ [s.id]: s.imageUrl });
  return r;
}

function form(fields: Record<string, string>, file?: File): FormData {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.append(k, v); // text fields first: the server reads them before the file
  if (file) f.append("file", file);
  return f;
}

export const apiSignatureService: SignatureService = {
  list: (conferenceDbId) => api<SignatureRecord[]>(`/conferences/${conferenceDbId}/certificate-signatures`).then(remember),
  create: (conferenceDbId, { file, name, designation, institution }) =>
    api<SignatureRecord>(`/conferences/${conferenceDbId}/certificate-signatures`, { method: "POST", body: form({ name, designation, institution }, file) }).then(remember),
  update: (id, patch) => api<SignatureRecord>(`/certificate-signatures/${id}`, { method: "PATCH", body: patch }).then(remember),
  replaceImage: (id, file) => api<SignatureRecord>(`/certificate-signatures/${id}/image`, { method: "PUT", body: form({}, file) }).then(remember),
  remove: async (id, opts) => { await api(`/certificate-signatures/${id}${opts?.removeFromDesigns ? "?removeFromDesigns=true" : ""}`, { method: "DELETE" }); },
};
