"use client";

import { CheckCircle2, ClipboardList, Receipt } from "lucide-react";
import { useEffect, useState } from "react";
import { registrations } from "@/services/registrations";
import type { AuthorRegistration } from "@/types/author-submission";
import type { ParticipationState } from "@/types/registration";
import { ParticipationFormDialog } from "./participation-form";
import { ReceiptDialog } from "./receipt/receipt-dialog";

/* On an author's accepted paper: their own receipt (once their fee is recorded as Paid) and the participation form (once the organisers
   opened it and the fee is Paid or Waived). Shown inside the paper's "Registration & attendance" panel. */

const BUTTON = "inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-3.5 py-2 text-xs font-bold text-navy hover:bg-canvas";
const PRIMARY = "inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-bold text-white hover:bg-primary-hover";

export function AuthorRegistrationActions({ submissionId, acronym, registration }: { submissionId: string; acronym: string; registration: AuthorRegistration }) {
  const record = registration.record;
  const settled = registration.payment === "paid" || registration.payment === "waived";
  const [state, setState] = useState<ParticipationState | null>(null);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!record || !settled) return;
    let cancelled = false;
    registrations.participation(submissionId).then((s) => { if (!cancelled) setState(s); }).catch(() => undefined);
    return () => { cancelled = true; };
  }, [submissionId, record, settled]);

  if (!record) return null;
  const sent = Boolean(state?.form);
  return (
    <div className="mt-4 space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {record.receiptNo !== null && registration.payment === "paid" && (
          <button type="button" onClick={() => setReceiptOpen(true)} className={BUTTON}><Receipt size="0.875rem" aria-hidden="true" />View receipt (no. {record.receiptNo})</button>
        )}
        {state?.canFill && (
          <button type="button" onClick={() => setFormOpen(true)} className={sent ? BUTTON : PRIMARY}>
            <ClipboardList size="0.875rem" aria-hidden="true" />{sent ? "View or change your participation form" : "Confirm your participation"}
          </button>
        )}
      </div>
      {state?.open && !state.canFill && state.reason && <p className="text-[0.7813rem] text-ink-muted">{state.reason}</p>}
      {state?.canFill && !sent && <p className="text-[0.7813rem] text-ink-muted">The organisers opened the participation form: fill it in to confirm your seat.</p>}
      {sent && state?.form && (
        <p className="flex items-center gap-1.5 text-[0.7813rem] font-semibold text-success-ink">
          <CheckCircle2 size="0.875rem" aria-hidden="true" />{saved ? "Thank you, your participation is confirmed" : "Participation confirmed"}: {state.form.mode === "physical" ? "Physical" : "Digital"}, {new Date(`${state.form.conferenceDate}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })}.
        </p>
      )}
      {receiptOpen && <ReceiptDialog title="Your payment receipt" load={() => registrations.paperReceipt(submissionId, record.id)} onClose={() => setReceiptOpen(false)} />}
      {formOpen && state && (
        <ParticipationFormDialog submissionId={submissionId} acronym={acronym} state={state} onClose={() => setFormOpen(false)}
          onSaved={(next) => { setState(next); setSaved(true); setFormOpen(false); }} />
      )}
    </div>
  );
}
