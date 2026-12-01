"use client";

import { ClipboardList } from "lucide-react";
import { useEffect, useState } from "react";
import { Modal } from "@/components/ui/modal";
import { registrations } from "@/services/registrations";
import type { ParticipationAnswers, RegistrationRecord } from "@/types/registration";

/* An author's participation form, for the chairs (Registration › Authors & Payments › Form). */

function Row({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div className="grid grid-cols-[150px_1fr] gap-3 border-b border-line py-2 text-sm last:border-0">
      <span className="text-ink-faint">{label}</span>
      <span className="min-w-0 break-words font-semibold text-ink">{value || "—"}</span>
    </div>
  );
}

export function ParticipationDialog({ slug, record, paperTitle, onClose }: { slug: string; record: RegistrationRecord; paperTitle: string; onClose: () => void }) {
  const [form, setForm] = useState<ParticipationAnswers | null>(null);
  const [photo, setPhoto] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    let cancelled = false;
    let url = "";
    registrations.chairParticipation(slug, record.id)
      .then((f) => { if (!cancelled) setForm(f); })
      .catch((e: unknown) => { if (!cancelled) setError(e instanceof Error ? e.message : "Couldn't load the form."); });
    registrations.chairPhoto(slug, record.id)
      .then((b) => { url = URL.createObjectURL(b); if (!cancelled) setPhoto(url); })
      .catch(() => undefined);
    return () => { cancelled = true; if (url) URL.revokeObjectURL(url); };
  }, [slug, record.id]);

  return (
    <Modal title={`Participation form · ${record.name}`} subtitle={`${record.paperId ?? ""}${paperTitle ? ` · ${paperTitle}` : ""}`} icon={ClipboardList} onClose={onClose} maxWidth="max-w-xl">
      {error ? <p role="alert" className="text-sm font-semibold text-danger-ink">{error}</p>
        : !form ? <p className="py-8 text-center text-sm text-ink-faint">Loading the form…</p>
          : (
            <div className="flex flex-col gap-5 sm:flex-row">
              <div className="shrink-0">
                {photo
                  // eslint-disable-next-line @next/next/no-img-element -- a private photo read through the API as a blob
                  ? <img src={photo} alt={`Photograph of ${form.fullName}`} className="h-36 w-28 rounded-xl border border-line object-cover" />
                  : <div className="flex h-36 w-28 items-center justify-center rounded-xl border border-line bg-canvas text-xs text-ink-faint">No photo</div>}
              </div>
              <div className="min-w-0 flex-1">
                <Row label="Mode" value={form.mode === "physical" ? "Physical" : "Digital"} />
                <Row label="Conference date" value={form.conferenceDate} />
                <Row label="Full name" value={form.fullName} />
                <Row label="Email" value={form.email} />
                <Row label="Organization" value={form.organization} />
                <Row label="Designation" value={form.designation} />
                <Row label="Country" value={form.country} />
                <Row label="Contact number" value={form.contactNumber} />
                <Row label="Name on receipt" value={form.receiptName} />
                {form.mode === "physical" && <Row label="Travelling from" value={form.travellingFrom} />}
                <Row label="Sent" value={new Date(form.updatedAt).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })} />
              </div>
            </div>
          )}
    </Modal>
  );
}
