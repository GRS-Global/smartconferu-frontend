"use client";

import { CreditCard } from "lucide-react";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { CurrencySelect } from "@/components/ui/currency-select";
import { Field, INPUT_CLASS } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { Switch } from "@/components/ui/switch";
import { registrations } from "@/services/registrations";
import { PAYMENT_LABELS, type PaymentStatus } from "@/types/chair";
import type { AuthorRow, PaymentMethod, ReceiptSignature, RecordInput, RegistrationRecord } from "@/types/registration";
import { SignaturePicker } from "./signature-picker";

/* The chair's payment form for one author of an accepted paper (Registration › Authors & Payments): whether they are registered, and
   their own payment (date, mode, reference no., the name on the receipt, currency, amount) on the left, and the authorized signature
   printed on the receipt on the right (the conference's receipt signatures: pick one, or add one that is kept for the next payments).
   Every author of a paper pays on their own, under the same paper id. The receipt number comes from the server the first time the fee
   is saved as Paid. */

const STATUSES: PaymentStatus[] = ["not_paid", "paid", "waived"];
const TONE: Record<PaymentStatus, string> = { not_paid: "var(--warning-ink)", paid: "var(--success-ink)", waived: "#0369A1" };
const today = () => new Date().toISOString().slice(0, 10);
/** A whole amount: digits with up to 2 decimals. */
const AMOUNT = /^\d+(\.\d{1,2})?$/;
/** What may be in the box while typing ("260.", "0.5"). */
const AMOUNT_TYPING = /^\d{0,10}(\.\d{0,2})?$/;

interface Values {
  registered: boolean;
  payment: PaymentStatus;
  paidOn: string;
  method: PaymentMethod;
  transactionRef: string;
  payerName: string;
  currency: string;
  amount: string;
  signatureId: string;
  note: string;
}

function valuesOf(row: AuthorRow, conferenceCurrency: string | null): Values {
  const r = row.record;
  return {
    registered: r?.registered ?? false,
    payment: r?.payment ?? "not_paid",
    paidOn: r?.paidOn ?? today(),
    method: r?.method === "offline" ? "offline" : r?.method && r.method !== "online" ? "offline" : "online",
    transactionRef: r?.transactionRef ?? "",
    payerName: r?.payerName ?? row.name,
    currency: r?.currency ?? conferenceCurrency ?? "",
    amount: r?.amount != null ? String(r.amount) : "",
    // "" = the conference's signature (Signature tab of the receipt studio): it follows a later change; a picked one stays.
    signatureId: r?.signatureId ?? "",
    note: r?.note ?? "",
  };
}

export function PaymentDialog({ slug, row, conferenceCurrency, signatures, onSignatures, onSaved, onClose }: {
  slug: string;
  row: AuthorRow;
  conferenceCurrency: string | null;
  signatures: ReceiptSignature[];
  /** The signature list after one was added or removed here. */
  onSignatures: (list: ReceiptSignature[]) => void;
  onSaved: (r: RegistrationRecord) => void;
  onClose: () => void;
}) {
  const uid = useId();
  const [v, setV] = useState<Values>(() => valuesOf(row, conferenceCurrency));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = <K extends keyof Values>(k: K, value: Values[K]) => setV((x) => ({ ...x, [k]: value }));
  const paid = v.payment === "paid";
  // A payment belongs to a registered author: turning Registered off sets it back to Not paid, turning it on again (before saving)
  // brings back what was chosen.
  const [held, setHeld] = useState<PaymentStatus | null>(null);
  const toggleRegistered = (on: boolean) => {
    if (on) {
      setV((x) => ({ ...x, registered: true, payment: held ?? x.payment }));
      setHeld(null);
    } else {
      setHeld(v.payment);
      setV((x) => ({ ...x, registered: false, payment: "not_paid" }));
    }
  };
  const id = (k: string) => `${uid}-${k}`;

  const amount = Number(v.amount);
  /** What is wrong with each field of a Paid fee (shown under the field once Save was pressed). */
  const fieldErrors = (): Partial<Record<"paidOn" | "amount" | "currency", string>> => {
    if (!paid) return {};
    const e: Partial<Record<"paidOn" | "amount" | "currency", string>> = {};
    if (!v.paidOn) e.paidOn = "Enter the payment date.";
    else if (v.paidOn > today()) e.paidOn = "The payment date can’t be in the future.";
    if (!v.amount.trim()) e.amount = "Enter the amount paid.";
    else if (!AMOUNT.test(v.amount) || !Number.isFinite(amount)) e.amount = "Enter a number, e.g. 260 or 260.50.";
    else if (amount <= 0) e.amount = "The amount must be more than 0.";
    else if (amount >= 1_000_000_000) e.amount = "The amount is too large.";
    if (!/^[A-Za-z]{3}$/.test(v.currency.trim())) e.currency = "Choose the currency.";
    return e;
  };
  const [errors, setErrors] = useState<ReturnType<typeof fieldErrors>>({});
  const [tried, setTried] = useState(false);
  // After the first Save, a field's message goes as soon as it is right.
  const shown = tried ? fieldErrors() : errors;

  const save = async () => {
    const e = fieldErrors();
    setErrors(e);
    setTried(true);
    if (Object.keys(e).length > 0) { setError(""); return; }
    setBusy(true);
    setError("");
    const r = row.record;
    const input: RecordInput = {
      category: "author",
      submissionId: row.submissionId,
      name: r?.name ?? row.name,
      email: r?.email ?? row.email,
      affiliation: r?.affiliation ?? (row.affiliation || null),
      country: r?.country ?? (row.country || null),
      attendance: r?.attendance ?? null,
      registered: v.registered,
      payment: v.payment,
      amount: paid ? Math.round(amount * 100) / 100 : null,
      currency: paid ? v.currency.trim().toUpperCase() : null,
      method: paid ? v.method : null,
      paidOn: paid ? v.paidOn : null,
      transactionRef: paid ? v.transactionRef.trim() || null : null,
      payerName: paid ? v.payerName.trim() || null : null,
      signatureId: paid ? v.signatureId || null : null,
      note: v.note.trim() || null,
    };
    try {
      onSaved(await registrations.save(slug, r?.id ?? null, input));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save the payment.");
      setBusy(false);
    }
  };

  return (
    <Modal
      title={`Payment · ${row.name}`}
      subtitle={`${row.paperId} · ${row.position === 0 ? "Main author" : "Co-author"}${row.record?.receiptNo ? ` · Receipt no. ${row.record.receiptNo}` : ""}`}
      icon={CreditCard}
      onClose={onClose}
      closeOnBackdrop={false}
      maxWidth={paid ? "max-w-[880px]" : "max-w-xl"}
      actions={(
        <>
          <Button variant="outline" size="sm" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button size="sm" onClick={() => { void save(); }} disabled={busy}>{busy ? "Saving…" : "Save"}</Button>
        </>
      )}
    >
      <div className="space-y-6">
        {/* Registered and the payment status, side by side: no payment without a registration. */}
        <div className="flex flex-col gap-3 rounded-xl border border-line bg-canvas p-3 sm:flex-row sm:items-center sm:gap-5">
          <div className="flex shrink-0 items-center gap-3 sm:border-r sm:border-line sm:pr-5">
            <Switch checked={v.registered} onChange={toggleRegistered} labelledBy={id("reg")} />
            <span id={id("reg")} className="text-sm font-bold text-navy">Registered</span>
          </div>
          <div className="min-w-0 flex-1">
            <div role="radiogroup" aria-label="Payment" aria-disabled={!v.registered} className={`flex rounded-lg border border-line bg-white p-0.5 ${v.registered ? "" : "opacity-50"}`}>
              {STATUSES.map((st) => {
                const on = st === v.payment;
                return (
                  <button key={st} type="button" role="radio" aria-checked={on} disabled={!v.registered} onClick={() => set("payment", st)}
                    style={on ? { background: `color-mix(in srgb, ${TONE[st]} 9%, white)`, color: TONE[st] } : undefined}
                    className={`flex-1 rounded-md px-2 py-1.5 text-xs font-bold transition-colors disabled:cursor-not-allowed ${on ? "" : "text-ink-muted enabled:hover:text-ink"}`}>
                    {PAYMENT_LABELS[st]}
                  </button>
                );
              })}
            </div>
            {!v.registered && <p className="mt-1 text-[11px] text-ink-muted">Turn on Registered to record the payment.</p>}
          </div>
        </div>

        {paid ? (
          <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_264px]">
            {/* Left: the payment and the note, one after the other (nothing waits on the taller column). */}
            <section aria-labelledby={id("details")} className="min-w-0 space-y-4">
              <h3 id={id("details")} className="text-[11px] font-extrabold uppercase tracking-wider text-ink-faint">Payment details</h3>
            <div className="grid gap-x-4 gap-y-4 sm:grid-cols-2">
              <Field label="Payment date" htmlFor={id("date")} required error={shown.paidOn}>
                <input id={id("date")} type="date" value={v.paidOn} max={today()} onChange={(e) => set("paidOn", e.target.value)} aria-invalid={Boolean(shown.paidOn)} className={INPUT_CLASS} />
              </Field>
              <Field label="Mode of payment" htmlFor={id("mode")} required>
                <select id={id("mode")} value={v.method} onChange={(e) => set("method", e.target.value as PaymentMethod)} className={`${INPUT_CLASS} cursor-pointer`}>
                  <option value="online">Online</option>
                  <option value="offline">Offline</option>
                </select>
              </Field>
              <Field label="Amount paid" htmlFor={id("amount")} required error={shown.currency ?? shown.amount} className="sm:col-span-2"
                hint={conferenceCurrency && v.currency && v.currency !== conferenceCurrency ? `The conference's own currency is ${conferenceCurrency}.` : undefined}>
                {/* The currency and the amount as one field. */}
                <div className="flex">
                  <CurrencySelect value={v.currency} invalid={Boolean(shown.currency)} onChange={(code) => set("currency", code)}
                    wrapperClassName="w-32 shrink-0" triggerClassName="!rounded-r-none" />
                  <input id={id("amount")} inputMode="decimal" autoComplete="off" value={v.amount} placeholder="0.00"
                    // Only a number can be typed: digits and one point with up to 2 decimals (pasted "1,250.50" keeps its digits).
                    onChange={(e) => { const next = e.target.value.replace(/,/g, "").trim(); if (next === "" || AMOUNT_TYPING.test(next)) set("amount", next); }}
                    aria-invalid={Boolean(shown.amount)} aria-label="Amount" className={`${INPUT_CLASS} -ml-[1.5px] min-w-0 flex-1 !rounded-l-none focus:relative`} />
                </div>
              </Field>
              <Field label="Reference no." htmlFor={id("ref")}>
                <input id={id("ref")} value={v.transactionRef} maxLength={200} onChange={(e) => set("transactionRef", e.target.value)} placeholder="Transaction or bank reference" className={INPUT_CLASS} />
              </Field>
              <Field label="Name on receipt (M/S)" htmlFor={id("name")} hint="The author can change it in the participation form.">
                <input id={id("name")} value={v.payerName} maxLength={200} onChange={(e) => set("payerName", e.target.value)} className={INPUT_CLASS} />
              </Field>
            </div>
              <Field label="Note (private)" htmlFor={id("note")}>
                <textarea id={id("note")} value={v.note} maxLength={1000} rows={2} onChange={(e) => set("note", e.target.value)} placeholder="Only the chairs see it" className={`${INPUT_CLASS} resize-y`} />
              </Field>
            </section>
            {/* Right: the signature printed on the receipt. */}
            <section className="min-w-0 border-line md:border-l md:pl-6">
              <SignaturePicker slug={slug} signatures={signatures} value={v.signatureId} onChange={(sid) => set("signatureId", sid)} onSignatures={onSignatures} />
            </section>
          </div>
        ) : (
          <Field label="Note (private)" htmlFor={id("note")}>
            <textarea id={id("note")} value={v.note} maxLength={1000} rows={2} onChange={(e) => set("note", e.target.value)} placeholder="Only the chairs see it" className={`${INPUT_CLASS} resize-y`} />
          </Field>
        )}
        {error && <p role="alert" className="text-sm font-semibold text-danger-ink">{error}</p>}
      </div>
    </Modal>
  );
}
