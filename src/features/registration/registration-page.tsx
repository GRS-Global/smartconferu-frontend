"use client";

import { CheckCircle2, ClipboardList, Receipt, Search, Send, Users } from "lucide-react";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { FlowToast, type FlowToastData } from "@/components/ui/flow-toast";
import { ConferenceShell } from "@/features/workspace/components/conference-shell";
import { workspaceGate } from "@/features/workspace/components/workspace-gate";
import { registrations } from "@/services/registrations";
import { PAYMENT_LABELS, type PaymentStatus } from "@/types/chair";
import type { AuthorRow, RegistrationRecord } from "@/types/registration";
import { ParticipationDialog } from "./participation-dialog";
import { PaymentDialog } from "./payment-dialog";
import { ReceiptDialog } from "./receipt/receipt-dialog";
import { RegistrationSettingsTab } from "./registration-settings-tab";
import { AuthorsTable, withReceipt } from "./authors-table";
import { authorRows, useRegistration } from "./use-registration";

/* Registration (chairs): every author of every accepted paper with their own registration and payment (a paper with five authors shows
   five rows, all under the same paper id), the receipts (view, download, email one or many) and the participation forms the paid authors
   sent; and the settings tab (organiser, receipt template, the form switch). Payments are recorded by hand: the conference has no online
   payment yet. */

const CARD = { border: "1px solid var(--border)", boxShadow: "var(--shadow-card)" } as const;
const SELECT = "cursor-pointer rounded-lg border border-line bg-canvas px-3 py-2 text-xs font-semibold text-ink outline-none";
type Tab = "authors" | "settings";
type PaymentFilter = "all" | PaymentStatus | "unregistered";

export function RegistrationPage({ slug }: { slug: string }) {
  const { state, retry, putRecord, putSettings, putPicture, setSignatures, setDesigns } = useRegistration(slug);
  // ?tab=settings (the design studio's way back) opens Registration Settings.
  const [tab, setTab] = useState<Tab>(() => (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("tab") === "settings" ? "settings" : "authors"));
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<PaymentFilter>("all");
  const [selected, setSelected] = useState<string[]>([]);
  const [editing, setEditing] = useState<AuthorRow | null>(null);
  const [viewing, setViewing] = useState<AuthorRow | null>(null);
  const [form, setForm] = useState<AuthorRow | null>(null);
  const [sending, setSending] = useState(false);
  const [toast, setToast] = useState<FlowToastData | null>(null);

  const rows = useMemo(() => (state.status === "ready" ? authorRows(state.papers, state.records) : []), [state]);

  const gate = workspaceGate(state, retry, { title: "Registration", loadingLabel: "Loading the registrations", missingTitle: "We couldn't find that conference.", missingText: "It doesn't exist, or you are not a chair of it. Pick one from My Conferences.", errorTitle: "Couldn't load the registrations." });
  if (gate || state.status !== "ready") return gate;
  const { dbId, conference, roles, others, screening, settings, signatures, pictures, receiptConference, designs, records } = state;

  const q = search.trim().toLowerCase();
  const shown = rows.filter((r) => {
    const payment = r.record?.payment ?? "not_paid";
    if (filter === "unregistered" ? r.record?.registered : filter !== "all" && payment !== filter) return false;
    return !q || [r.paperId, r.paperTitle, r.name, r.email].some((x) => x.toLowerCase().includes(q));
  });
  const chosen = rows.filter((r) => selected.includes(r.key) && withReceipt(r));

  const counts = {
    authors: rows.length,
    registered: rows.filter((r) => r.record?.registered).length,
    paid: rows.filter((r) => r.record?.payment === "paid").length,
    forms: rows.filter((r) => r.record?.participation).length,
  };

  /** Takes a payment's own signature off: its receipt then prints the conference's signature. */
  const followConferenceSignature = async (rec: RegistrationRecord) => {
    try {
      const saved = await registrations.save(slug, rec.id, {
        category: rec.category, submissionId: rec.submissionId, name: rec.name, email: rec.email, affiliation: rec.affiliation, country: rec.country,
        attendance: rec.attendance, registered: rec.registered, payment: rec.payment, amount: rec.amount, currency: rec.currency, method: rec.method,
        paidOn: rec.paidOn, transactionRef: rec.transactionRef, payerName: rec.payerName, signatureId: null, note: rec.note,
      });
      putRecord(saved);
    } catch (e) {
      setToast({ title: "Couldn't change the signature", text: e instanceof Error ? e.message : "Try again.", tone: "warning" });
    }
  };

  const send = async (list: AuthorRow[]) => {
    const ids = list.flatMap((r) => (r.record ? [r.record.id] : []));
    if (ids.length === 0) return;
    setSending(true);
    try {
      const result = await registrations.sendReceipts(slug, ids);
      const sentAt = new Date().toISOString();
      for (const r of list) if (r.record && !result.notSent.some((n) => n.participantId === r.record!.id)) putRecord({ ...r.record, receiptSentAt: sentAt });
      setToast(result.notSent.length === 0
        ? { title: "Receipts sent", text: `${result.sent} receipt${result.sent === 1 ? "" : "s"} emailed.` }
        : { title: `${result.sent} sent, ${result.notSent.length} not sent`, text: result.notSent.map((n) => `${n.name || "A record"}: ${n.reason}`).join(" "), tone: "warning" });
      setSelected([]);
    } catch (e) {
      setToast({ title: "Couldn't send the receipts", text: e instanceof Error ? e.message : "Try again.", tone: "warning" });
    } finally {
      setSending(false);
    }
  };

  return (
    <ConferenceShell role="chair" conference={conference} roles={roles} others={others} active="registration" screening={screening}>
      <PageHeader title="Registration" breadcrumbs={[{ label: "My Conferences", href: "/dashboard" }, { label: conference.acronym }, { label: "Registration", strong: true }]} />
      <div className="hd-page p-8">
        <div role="tablist" aria-label="Registration" className="mb-6 flex items-center gap-2">
          {([["authors", "Authors & Payments"], ["settings", "Registration Settings"]] as const).map(([key, label]) => (
            <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)}
              className={`rounded-lg px-4 py-2 text-sm font-bold transition-colors ${tab === key ? "bg-navy text-white" : "text-ink-soft hover:bg-canvas hover:text-navy"}`}>
              {label}
            </button>
          ))}
        </div>

        {tab === "settings" ? (
          <RegistrationSettingsTab slug={slug} dbId={dbId} settings={settings} designs={designs} signatures={signatures} onDesigns={setDesigns} onPicture={putPicture} pictures={pictures} receiptConference={receiptConference} onSaved={(s) => { putSettings(s); setToast({ title: "Settings saved", text: "Receipts and the participation form follow them now." }); }} />
        ) : (
          <>
            <div className="mb-5 grid gap-3 sm:grid-cols-4">
              {([[Users, "Authors", counts.authors], [CheckCircle2, "Registered", counts.registered], [Receipt, "Paid", counts.paid], [ClipboardList, "Forms received", counts.forms]] as const).map(([Icon, label, n]) => (
                <div key={label} style={CARD} className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3.5">
                  <Icon size={18} aria-hidden="true" className="text-primary" />
                  <div><div className="text-lg font-extrabold text-navy">{n}</div><div className="text-xs text-ink-muted">{label}</div></div>
                </div>
              ))}
            </div>

            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <select aria-label="Payment" value={filter} onChange={(e) => setFilter(e.target.value as PaymentFilter)} className={SELECT}>
                  <option value="all">All payments</option>
                  <option value="paid">Paid</option>
                  <option value="not_paid">Not paid</option>
                  <option value="waived">Waived</option>
                  <option value="unregistered">Not registered</option>
                </select>
                <label className="flex items-center gap-2 rounded-lg border border-line bg-canvas px-3 py-2"><Search size={15} aria-hidden="true" className="text-ink-faint" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search paper, author or email..." aria-label="Search paper, author or email" className="w-56 bg-transparent text-sm outline-none" /></label>
              </div>
              <Button size="sm" disabled={chosen.length === 0 || sending} onClick={() => { void send(chosen); }}>
                <Send size={14} aria-hidden="true" />{sending ? "Sending…" : `Send receipts${chosen.length ? ` (${chosen.length})` : ""}`}
              </Button>
            </div>

            <div style={CARD} className="overflow-hidden rounded-2xl bg-white">
              <AuthorsTable rows={rows} shown={shown} filtering={filter !== "all" || q !== ""} selected={selected} onSelected={setSelected}
                renderForm={(r) => (r.record?.participation
                  ? <button type="button" onClick={() => setForm(r)} className="font-semibold text-primary hover:underline">{r.record.participation.mode === "physical" ? "Physical" : "Digital"} · View</button>
                  : <span className="text-ink-faint">Not yet</span>)}
                renderActions={(r) => (
                  <div className="flex items-center justify-end gap-3">
                    {withReceipt(r) && <button type="button" onClick={() => setViewing(r)} className="text-xs font-semibold text-primary hover:underline">Receipt</button>}
                    <button type="button" disabled={!r.email} title={r.email ? undefined : "Add the author's email on the paper first."} onClick={() => setEditing(r)} className="text-xs font-semibold text-primary hover:underline disabled:cursor-not-allowed disabled:text-ink-faint disabled:no-underline">{r.record ? "Edit payment" : "Record payment"}</button>
                  </div>
                )} />
            </div>
          </>
        )}
      </div>

      {editing && (
        <PaymentDialog slug={slug} row={editing} conferenceCurrency={receiptConference.currency} signatures={signatures} onSignatures={setSignatures}
          onClose={() => setEditing(null)}
          onSaved={(saved) => { putRecord(saved); setEditing(null); setToast({ title: "Payment saved", text: `${editing.paperId} · ${editing.name}: ${PAYMENT_LABELS[saved.payment]}${saved.receiptNo && saved.payment === "paid" ? ` (receipt no. ${saved.receiptNo})` : ""}.` }); }} />
      )}
      {viewing?.record && (
        <ReceiptDialog title={`Receipt · ${viewing.name}`} load={() => registrations.receipt(slug, viewing.record!.id)} onClose={() => setViewing(null)} onSend={() => send([viewing])}
          signatureNote={(r, reload) => {
            const rec = records.find((x) => x.id === viewing.record!.id) ?? viewing.record!;
            const conferenceSig = signatures.find((s) => s.isDefault);
            const own = rec.signatureId !== null && rec.signatureId !== conferenceSig?.id;
            return (
              <div className={`flex flex-wrap items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-xs ${own ? "bg-warning-soft text-warning-ink" : "bg-canvas text-ink-muted"}`}>
                <span>
                  Signature: <b className="text-ink">{r.signature?.name ?? "none"}</b>
                  {own ? " — chosen for this payment only." : conferenceSig ? " — the conference's signature (receipt studio › Signature)." : " — add one in the receipt studio › Signature."}
                </span>
                {own && conferenceSig && (
                  <button type="button" onClick={() => { void followConferenceSignature(rec).then(reload); }} className="rounded-lg bg-white px-2.5 py-1 font-bold text-primary shadow-sm hover:underline">
                    Use the conference signature ({conferenceSig.name})
                  </button>
                )}
              </div>
            );
          }} />
      )}
      {form?.record && <ParticipationDialog slug={slug} record={form.record} paperTitle={form.paperTitle} onClose={() => setForm(null)} />}
      <FlowToast toast={toast} onClose={() => setToast(null)} />
    </ConferenceShell>
  );
}
