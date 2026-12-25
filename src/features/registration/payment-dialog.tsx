"use client";

import { CreditCard, Plus, X } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { CurrencySelect } from "@/components/ui/currency-select";
import { Field, INPUT_CLASS } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { Switch } from "@/components/ui/switch";
import { registrations } from "@/services/registrations";
import { PAYMENT_LABELS, type AttendanceMode, type PaymentStatus } from "@/types/chair";
import { receiptNumber, type AuthorRow, type PaymentMethod, type ReceiptSignature, type RecordInput, type RegistrationRecord, type TaxValue } from "@/types/registration";
import { SignaturePicker } from "./signature-picker";

/* The chair's record of one author of an accepted paper (Registration › Authors & Payments), in three steps:
   1. Registration: registered or not, the day they registered (today when first turned on; the chair can change it) and whether they
      attend in person or online (the author's participation form updates it later).
   2. Payment: Not paid, Paid or Waived; for a Paid fee the fee before tax and its currency (the conference's, else USD), the date, the
      mode and the reference, and any taxes: as many as needed, each with its own name and rate, kept with this payment only.
   3. Receipt: the name printed on it, the signature and a private note.
   A summary on the side shows the receipt number, the fee, each tax and the total as they are typed. The receipt number comes from the
   server the first time the fee is saved as Paid. */

const STATUSES: PaymentStatus[] = ["not_paid", "paid", "waived"];
const TONE: Record<PaymentStatus, string> = { not_paid: "text-warning-ink", paid: "text-success-ink", waived: "text-[#0369A1]" };
const today = () => new Date().toISOString().slice(0, 10);
/** A whole amount: digits with up to 2 decimals. */
const AMOUNT = /^\d+(\.\d{1,2})?$/;
/** What may be in the box while typing ("260.", "0.5"). */
const AMOUNT_TYPING = /^\d{0,10}(\.\d{0,2})?$/;
const RATE_TYPING = /^\d{0,3}(\.\d{0,3})?$/;
const fmt = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const cents = (n: number) => Math.round(n * 100) / 100;

interface TaxRow { key: number; name: string; rate: string }

interface Values {
  registered: boolean;
  registeredOn: string;
  attendance: AttendanceMode | null;
  payment: PaymentStatus;
  paidOn: string;
  method: PaymentMethod;
  transactionRef: string;
  payerName: string;
  currency: string;
  amount: string;
  taxes: TaxRow[];
  signatureId: string;
  note: string;
}

let nextKey = 1;
function valuesOf(row: AuthorRow, conferenceCurrency: string | null): Values {
  const r = row.record;
  return {
    registered: r?.registered ?? false,
    registeredOn: r?.registeredOn ?? today(),
    attendance: r?.participation?.mode ?? r?.attendance ?? null,
    payment: r?.payment ?? "not_paid",
    paidOn: r?.paidOn ?? today(),
    method: r?.method === "offline" ? "offline" : r?.method && r.method !== "online" ? "offline" : "online",
    transactionRef: r?.transactionRef ?? "",
    payerName: r?.payerName ?? row.name,
    // A new payment is in the conference's currency, else US dollars.
    currency: r?.currency ?? conferenceCurrency ?? "USD",
    amount: r?.amount != null ? String(r.amount) : "",
    taxes: (r?.taxes ?? []).map((t) => ({ key: nextKey++, name: t.name, rate: String(t.rate) })),
    // "" = the conference's signature (Signature tab of the receipt studio): it follows a later change; a picked one stays.
    signatureId: r?.signatureId ?? "",
    note: r?.note ?? "",
  };
}

function Section({ n, title, children, id }: { n: number; title: string; children: ReactNode; id: string }) {
  return (
    <section aria-labelledby={id} className="rounded-2xl border border-line bg-white p-5">
      <h3 id={id} className="mb-4 flex items-center gap-2.5 text-[0.9375rem] font-extrabold text-navy">
        <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-primary-soft text-xs font-extrabold text-primary-hover">{n}</span>{title}
      </h3>
      {children}
    </section>
  );
}

export function PaymentDialog({ slug, row, conferenceCurrency, signatures, knownTaxes, onSignatures, onSaved, onClose }: {
  slug: string;
  row: AuthorRow;
  conferenceCurrency: string | null;
  signatures: ReceiptSignature[];
  /** Taxes already used on this conference's payments, offered as one-click choices. */
  knownTaxes: TaxValue[];
  /** The signature list after one was added or removed here. */
  onSignatures: (list: ReceiptSignature[]) => void;
  onSaved: (r: RegistrationRecord) => void;
  onClose: () => void;
}) {
  const uid = useId();
  const id = (k: string) => `${uid}-${k}`;
  const [v, setV] = useState<Values>(() => valuesOf(row, conferenceCurrency));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [tried, setTried] = useState(false);
  const set = <K extends keyof Values>(k: K, value: Values[K]) => setV((x) => ({ ...x, [k]: value }));
  const paid = v.payment === "paid";

  // A payment belongs to a registered author: turning Registered off sets it back to Not paid, turning it on again (before saving)
  // brings back what was chosen, and dates the registration today when it had no date.
  const [held, setHeld] = useState<PaymentStatus | null>(null);
  const toggleRegistered = (on: boolean) => {
    if (on) {
      setV((x) => ({ ...x, registered: true, payment: held ?? x.payment, registeredOn: x.registeredOn || today() }));
      setHeld(null);
    } else {
      setHeld(v.payment);
      setV((x) => ({ ...x, registered: false, payment: "not_paid" }));
    }
  };

  const setTax = (key: number, patch: Partial<TaxRow>) => set("taxes", v.taxes.map((t) => (t.key === key ? { ...t, ...patch } : t)));
  const addTax = (t?: TaxValue) => set("taxes", [...v.taxes, { key: nextKey++, name: t?.name ?? "", rate: t ? String(t.rate) : "" }]);
  const removeTax = (key: number) => set("taxes", v.taxes.filter((t) => t.key !== key));
  const suggestions = knownTaxes.filter((k) => !v.taxes.some((t) => t.name.trim().toLowerCase() === k.name.toLowerCase())).slice(0, 4);

  const fee = Number(v.amount) || 0;
  const lines = v.taxes
    .filter((t) => t.name.trim() && Number(t.rate) > 0)
    .map((t) => ({ name: t.name.trim(), rate: Number(t.rate), amount: cents((fee * Number(t.rate)) / 100) }));
  const total = cents(lines.reduce((s, t) => s + t.amount, fee));
  const currency = v.currency.trim().toUpperCase() || "—";

  type Key = "registeredOn" | "paidOn" | "amount" | "currency" | "taxes";
  const fieldErrors = (): Partial<Record<Key, string>> => {
    const e: Partial<Record<Key, string>> = {};
    if (v.registered) {
      if (!v.registeredOn) e.registeredOn = "Enter the registration date.";
      else if (v.registeredOn > today()) e.registeredOn = "The registration date can’t be in the future.";
    }
    if (!paid) return e;
    if (!v.paidOn) e.paidOn = "Enter the payment date.";
    else if (v.paidOn > today()) e.paidOn = "The payment date can’t be in the future.";
    if (!v.amount.trim()) e.amount = "Enter the fee paid.";
    else if (!AMOUNT.test(v.amount) || !Number.isFinite(fee)) e.amount = "Enter a number, e.g. 260 or 260.50.";
    else if (fee <= 0) e.amount = "The fee must be more than 0.";
    else if (fee >= 1_000_000_000) e.amount = "The fee is too large.";
    if (!/^[A-Za-z]{3}$/.test(v.currency.trim())) e.currency = "Choose the currency.";
    const names = new Set<string>();
    for (const t of v.taxes) {
      const name = t.name.trim();
      const rate = Number(t.rate);
      if (!name) { e.taxes = "Give each tax a name, e.g. GST or VAT."; break; }
      if (names.has(name.toLowerCase())) { e.taxes = `${name} is listed twice.`; break; }
      names.add(name.toLowerCase());
      if (!t.rate.trim() || !Number.isFinite(rate) || rate <= 0) { e.taxes = `Enter the rate of ${name}, more than 0%.`; break; }
      if (rate > 100) { e.taxes = `The rate of ${name} can’t be more than 100%.`; break; }
    }
    return e;
  };
  const shown = tried ? fieldErrors() : {};

  const save = async () => {
    setTried(true);
    if (Object.keys(fieldErrors()).length > 0) { setError(""); return; }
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
      attendance: v.attendance,
      registered: v.registered,
      registeredOn: v.registered ? v.registeredOn : null,
      payment: v.payment,
      amount: paid ? cents(fee) : null,
      taxes: paid ? v.taxes.map((t) => ({ name: t.name.trim(), rate: Number(t.rate) })) : [],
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
      setError(e instanceof Error ? e.message : "Couldn't save the registration.");
      setBusy(false);
    }
  };

  const receiptNo = row.record?.receiptNo;
  const choice = (on: boolean) =>
    `flex flex-col gap-0.5 rounded-xl border-[1.5px] px-3.5 py-3 text-left transition-colors ${on ? "border-primary bg-primary-soft text-[#4C1D95]" : "border-line bg-white text-ink hover:border-line-strong"}`;

  return (
    <Modal
      title={row.record ? `Edit registration · ${row.name}` : `Record registration · ${row.name}`}
      subtitle={`${row.position === 0 ? "Main author" : "Co-author"} · ${row.paperId} · ${row.paperTitle}`}
      icon={CreditCard}
      roomy
      onClose={onClose}
      closeOnBackdrop={false}
      maxWidth="max-w-[67.5rem]"
      actions={(
        <>
          {error && <p role="alert" className="mr-auto text-sm font-semibold text-danger-ink">{error}</p>}
          <Button variant="outline" size="sm" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button size="sm" onClick={() => { void save(); }} disabled={busy}>{busy ? "Saving…" : "Save"}</Button>
        </>
      )}
    >
      <div className="flex flex-wrap gap-5">
        <div className="flex min-w-0 flex-[999_1_33.75rem] flex-col gap-4">
          <Section n={1} title="Registration" id={id("s1")}>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <span id={id("reg")} className="mb-1.5 block text-xs font-bold text-ink-soft">Registered</span>
                <div className="flex h-[2.625rem] items-center gap-3">
                  <Switch checked={v.registered} onChange={toggleRegistered} labelledBy={id("reg")} />
                  <span className="text-sm font-semibold text-ink">{v.registered ? "Yes, registered" : "Not registered yet"}</span>
                </div>
              </div>
              <Field label="Registered on" htmlFor={id("regon")} required={v.registered} error={shown.registeredOn}>
                <input id={id("regon")} type="date" value={v.registered ? v.registeredOn : ""} max={today()} disabled={!v.registered} onChange={(e) => set("registeredOn", e.target.value)} aria-invalid={Boolean(shown.registeredOn)} className={`${INPUT_CLASS} disabled:cursor-not-allowed disabled:opacity-50`} />
              </Field>
            </div>
            <div className="mt-4">
              <span id={id("att")} className="mb-1.5 block text-xs font-bold text-ink-soft">Will attend the conference</span>
              <div role="radiogroup" aria-labelledby={id("att")} className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {([["physical", "Physical", "In person at the venue"], ["virtual", "Virtual", "Presents online"], [null, "Not known yet", "Decide later"]] as const).map(([mode, label, sub]) => (
                  <button key={label} type="button" role="radio" aria-checked={v.attendance === mode} onClick={() => set("attendance", mode)} className={choice(v.attendance === mode)}>
                    <span className="text-sm font-extrabold">{label}</span>
                    <span className="text-xs font-medium text-ink-muted">{sub}</span>
                  </button>
                ))}
              </div>
              <p className="mt-2 text-xs text-ink-faint">{row.record?.participation ? "Set from the author's participation form; a change here is kept until they send it again." : "If the author fills in the participation form later, their answer replaces this."}</p>
            </div>
          </Section>

          <Section n={2} title="Payment" id={id("s2")}>
            <div role="radiogroup" aria-label="Payment" aria-disabled={!v.registered} className={`mb-1 flex gap-1 rounded-xl bg-muted p-1 ${v.registered ? "" : "opacity-50"}`}>
              {STATUSES.map((st) => {
                const on = st === v.payment;
                return (
                  <button key={st} type="button" role="radio" aria-checked={on} disabled={!v.registered} onClick={() => set("payment", st)}
                    className={`flex-1 rounded-[9px] px-2 py-2 text-[0.8438rem] font-extrabold transition-colors disabled:cursor-not-allowed ${on ? `bg-white shadow-sm ${TONE[st]}` : "text-ink-muted enabled:hover:text-ink"}`}>
                    {PAYMENT_LABELS[st]}
                  </button>
                );
              })}
            </div>
            {!v.registered && <p className="mb-2 text-xs text-ink-muted">Turn on Registered to record the payment.</p>}

            {paid ? (
              <>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <Field label="Fee (before tax)" htmlFor={id("amount")} required error={shown.currency ?? shown.amount}
                    hint={conferenceCurrency && v.currency && v.currency !== conferenceCurrency ? `The conference's own currency is ${conferenceCurrency}.` : undefined}>
                    <div className="flex">
                      <CurrencySelect value={v.currency} invalid={Boolean(shown.currency)} onChange={(code) => set("currency", code)} wrapperClassName="w-32 shrink-0" triggerClassName="!rounded-r-none" />
                      <input id={id("amount")} inputMode="decimal" autoComplete="off" value={v.amount} placeholder="0.00"
                        onChange={(e) => { const next = e.target.value.replace(/,/g, "").trim(); if (next === "" || AMOUNT_TYPING.test(next)) set("amount", next); }}
                        aria-invalid={Boolean(shown.amount)} aria-label="Fee before tax" className={`${INPUT_CLASS} -ml-[1.5px] min-w-0 flex-1 !rounded-l-none font-bold focus:relative`} />
                    </div>
                  </Field>
                  <Field label="Payment date" htmlFor={id("date")} required error={shown.paidOn}>
                    <input id={id("date")} type="date" value={v.paidOn} max={today()} onChange={(e) => set("paidOn", e.target.value)} aria-invalid={Boolean(shown.paidOn)} className={INPUT_CLASS} />
                  </Field>
                  <Field label="Mode of payment" htmlFor={id("mode")} required>
                    <select id={id("mode")} value={v.method} onChange={(e) => set("method", e.target.value as PaymentMethod)} className={`${INPUT_CLASS} cursor-pointer`}>
                      <option value="online">Online</option>
                      <option value="offline">Offline</option>
                    </select>
                  </Field>
                  <Field label="Reference no." htmlFor={id("ref")}>
                    <input id={id("ref")} value={v.transactionRef} maxLength={200} onChange={(e) => set("transactionRef", e.target.value)} placeholder="Transaction or bank reference" className={INPUT_CLASS} />
                  </Field>
                </div>

                <div className="mt-5 border-t border-dashed border-line pt-4">
                  <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-ink-soft">Tax on this payment <span className="font-medium text-ink-faint">(optional)</span></span>
                    <button type="button" onClick={() => addTax()} className="inline-flex items-center gap-1 rounded-lg border-[1.5px] border-primary-soft-border bg-primary-soft px-3 py-1.5 text-xs font-bold text-primary-hover hover:bg-primary-soft-hover">
                      <Plus size="0.8125rem" aria-hidden="true" />Add tax
                    </button>
                  </div>
                  {v.taxes.length === 0 ? (
                    <div className="flex flex-wrap items-center gap-2 rounded-xl border-[1.5px] border-dashed border-line px-3.5 py-3 text-[0.8125rem] text-ink-muted">
                      No tax on this payment: the receipt shows the fee only.
                      {suggestions.map((t) => (
                        <button key={t.name} type="button" onClick={() => addTax(t)} className="rounded-full border border-line bg-white px-2.5 py-0.5 text-xs font-bold text-ink-soft hover:border-primary hover:text-primary">+ {t.name} {t.rate}%</button>
                      ))}
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {v.taxes.map((t, i) => (
                        <div key={t.key} className="grid grid-cols-[minmax(0,1fr)_112px_110px_2rem] items-center gap-2.5">
                          <input value={t.name} maxLength={60} autoFocus={!t.name && i === v.taxes.length - 1} onChange={(e) => setTax(t.key, { name: e.target.value })} aria-label={`Tax ${i + 1} name`} placeholder="Tax name, e.g. GST, VAT, Sales tax" className={INPUT_CLASS} />
                          <div className="flex">
                            <input value={t.rate} inputMode="decimal" onChange={(e) => { const next = e.target.value.trim(); if (next === "" || RATE_TYPING.test(next)) setTax(t.key, { rate: next }); }} aria-label={`Tax ${i + 1} rate in percent`} placeholder="0" className={`${INPUT_CLASS} min-w-0 !rounded-r-none text-right`} />
                            <span className="flex items-center rounded-r-[10px] border-[1.5px] border-l-0 border-line bg-canvas px-2.5 text-sm font-bold text-ink-muted">%</span>
                          </div>
                          <span className="text-right text-sm font-bold tabular-nums text-ink">{fmt(cents((fee * (Number(t.rate) || 0)) / 100))}</span>
                          <button type="button" aria-label={`Remove ${t.name || `tax ${i + 1}`}`} onClick={() => removeTax(t.key)} className="flex h-8 w-8 items-center justify-center rounded-lg text-danger-ink hover:bg-danger-soft"><X size="1rem" aria-hidden="true" /></button>
                        </div>
                      ))}
                    </div>
                  )}
                  {shown.taxes && <p role="alert" className="mt-2 text-xs font-semibold text-danger-ink">{shown.taxes}</p>}
                  <p className="mt-2 text-xs text-ink-faint">Any tax name and rate, as many as needed. Kept with this payment only and added on top of the fee.</p>
                </div>
              </>
            ) : (
              <p className="mt-3 rounded-xl bg-canvas px-3.5 py-3 text-[0.8125rem] text-ink-muted">
                {v.payment === "waived" ? "The fee is let off: no receipt is made. The author can still send the participation form." : "Nothing to record yet. Choose Paid once the fee arrives, or Waived when it is let off."}
              </p>
            )}
          </Section>

          <Section n={3} title={paid ? "Receipt" : "Note"} id={id("s3")}>
            {paid && (
              <div className="mb-4 grid gap-4 sm:grid-cols-2">
                <Field label="Name printed on the receipt" htmlFor={id("name")} hint="The author can change it in the participation form.">
                  <input id={id("name")} value={v.payerName} maxLength={200} onChange={(e) => set("payerName", e.target.value)} className={INPUT_CLASS} />
                </Field>
                <div className="min-w-0">
                  <SignaturePicker slug={slug} signatures={signatures} value={v.signatureId} onChange={(sid) => set("signatureId", sid)} onSignatures={onSignatures} />
                </div>
              </div>
            )}
            <Field label="Private note" htmlFor={id("note")}>
              <textarea id={id("note")} value={v.note} maxLength={1000} rows={2} onChange={(e) => set("note", e.target.value)} placeholder="Only the chairs see it" className={`${INPUT_CLASS} resize-y`} />
            </Field>
          </Section>
        </div>

        <aside aria-label="Receipt summary" className="min-w-0 flex-[1_1_17.5rem]">
          <div className="sticky top-0 rounded-2xl border border-line bg-white p-5 shadow-[0_8px_24px_rgba(15,23,42,0.06)]">
            <div className="text-[0.6875rem] font-extrabold tracking-[0.08em] text-ink-faint">RECEIPT SUMMARY</div>
            <dl className="mt-3 space-y-1.5 text-[0.8125rem]">
              <div className="flex justify-between"><dt className="text-ink-muted">Receipt</dt><dd className="font-extrabold tabular-nums text-ink">{receiptNo ? receiptNumber(receiptNo) : paid ? "Given on save" : "—"}</dd></div>
              <div className="flex justify-between"><dt className="text-ink-muted">Status</dt><dd className={`font-bold ${TONE[v.payment]}`}>{PAYMENT_LABELS[v.payment]}</dd></div>
              <div className="flex justify-between"><dt className="text-ink-muted">Attends</dt><dd className="font-semibold text-ink">{v.attendance === "physical" ? "Physical" : v.attendance === "virtual" ? "Virtual" : "Not known yet"}</dd></div>
            </dl>
            {paid && (
              <>
                {lines.length > 0 && (
                  <div className="mt-3 space-y-1.5 border-t border-muted pt-3 text-sm tabular-nums">
                    <div className="flex justify-between"><span>Registration fee</span><b>{currency} {fmt(fee)}</b></div>
                    {lines.map((t) => <div key={t.name} className="flex justify-between text-ink-soft"><span>{t.name} ({t.rate}%)</span><span>{fmt(t.amount)}</span></div>)}
                  </div>
                )}
                <div className="mt-3 flex items-center justify-between rounded-xl bg-navy px-4 py-3.5 text-white">
                  <span className="text-[0.8125rem] text-white/75">Total received</span>
                  <span className="text-xl font-extrabold tabular-nums">{currency} {fmt(total)}</span>
                </div>
                <p className="mt-3 text-xs leading-relaxed text-ink-muted">{lines.length ? "The receipt shows the fee, each tax on its own line, and the total." : "No tax: the receipt shows the amount only, with no tax section."}</p>
              </>
            )}
            {!paid && <p className="mt-3 text-xs leading-relaxed text-ink-muted">{v.payment === "waived" ? "Waived: no receipt is issued." : "No receipt until the fee is recorded as Paid."}</p>}
          </div>
        </aside>
      </div>
    </Modal>
  );
}
