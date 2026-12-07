"use client";

import { CalendarDays, CheckCircle2, ClipboardList, FileSpreadsheet, Receipt, Search, Send, Settings, Users, Wallet, X } from "lucide-react";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { FlowToast, type FlowToastData } from "@/components/ui/flow-toast";
import { ConferenceShell } from "@/features/workspace/components/conference-shell";
import { workspaceGate } from "@/features/workspace/components/workspace-gate";
import { registrations } from "@/services/registrations";
import { PAYMENT_LABELS, type PaymentStatus } from "@/types/chair";
import { receiptNumber, type AuthorRow, type RegistrationRecord, type TaxValue } from "@/types/registration";
import { AuthorsTable, attendsOf, received, withReceipt } from "./authors-table";
import { IconButton } from "./icon-button";
import { ImportDialog } from "./import-dialog";
import { ParticipationDialog } from "./participation-dialog";
import { PaymentDialog } from "./payment-dialog";
import { ReceiptDialog } from "./receipt/receipt-dialog";
import { RegistrationSettingsTab } from "./registration-settings-tab";
import { authorRows, useRegistration } from "./use-registration";

/* Registration (chairs): every author of every accepted paper with their own registration and payment (a paper with five authors shows
   five rows, all under the same paper id), the receipts (view, download, email one or many), how each author attends and their
   participation form; an import from a spreadsheet; and the Payment Receipts tab (who issues the receipts, their designs, the form
   switch). Payments are recorded by hand: the conference has no online payment yet. */

const CARD = { border: "1px solid var(--border)", boxShadow: "var(--shadow-card)" } as const;
const SELECT = "cursor-pointer rounded-lg border border-line bg-white px-3 py-2 text-xs font-semibold text-ink outline-none focus:border-primary";
type Tab = "authors" | "receipts";
type PaymentFilter = "all" | PaymentStatus | "unregistered";
type AttendsFilter = "all" | "physical" | "virtual" | "unknown";
type DateFilter = "any" | "today" | "week" | "month" | "custom";

/** "2026-12-07" in the chair's own time zone. */
const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** The first and last day the registration-date filter keeps (inclusive), or null for any date. */
function dateRange(filter: DateFilter, from: string, to: string): [string, string] | null {
  const now = new Date();
  const today = isoDay(now);
  if (filter === "today") return [today, today];
  if (filter === "week") { const d = new Date(now); d.setDate(d.getDate() - 6); return [isoDay(d), today]; }
  if (filter === "month") return [`${today.slice(0, 7)}-01`, today];
  if (filter === "custom" && (from || to)) return [from || "0000-01-01", to || "9999-12-31"];
  return null;
}

export function RegistrationPage({ slug }: { slug: string }) {
  const { state, retry, putRecord, putSettings, putPicture, setSignatures, setDesigns } = useRegistration(slug);
  // ?tab=receipts (the design studio's way back; ?tab=settings from older links) opens Payment Receipts.
  const [tab, setTab] = useState<Tab>(() => {
    const t = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("tab") : null;
    return t === "receipts" || t === "settings" ? "receipts" : "authors";
  });
  const [search, setSearch] = useState("");
  const [payment, setPayment] = useState<PaymentFilter>("all");
  const [attends, setAttends] = useState<AttendsFilter>("all");
  const [dates, setDates] = useState<DateFilter>("any");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [editing, setEditing] = useState<AuthorRow | null>(null);
  const [viewing, setViewing] = useState<AuthorRow | null>(null);
  const [form, setForm] = useState<AuthorRow | null>(null);
  const [importing, setImporting] = useState(false);
  const [sending, setSending] = useState(false);
  const [toast, setToast] = useState<FlowToastData | null>(null);

  const rows = useMemo(() => (state.status === "ready" ? authorRows(state.papers, state.records) : []), [state]);
  // The taxes already used in this conference, offered as one-click choices when recording a payment.
  const knownTaxes = useMemo<TaxValue[]>(() => {
    if (state.status !== "ready") return [];
    const seen = new Map<string, TaxValue>();
    for (const r of state.records) for (const t of r.taxes) if (!seen.has(`${t.name.toLowerCase()}|${t.rate}`)) seen.set(`${t.name.toLowerCase()}|${t.rate}`, { name: t.name, rate: t.rate });
    return [...seen.values()];
  }, [state]);

  const gate = workspaceGate(state, retry, { title: "Registration", loadingLabel: "Loading the registrations", missingTitle: "We couldn't find that conference.", missingText: "It doesn't exist, or you are not a chair of it. Pick one from My Conferences.", errorTitle: "Couldn't load the registrations." });
  if (gate || state.status !== "ready") return gate;
  const { dbId, conference, roles, others, screening, settings, signatures, pictures, receiptConference, designs, records } = state;

  const q = search.trim().toLowerCase();
  const range = dateRange(dates, from, to);
  const shown = rows.filter((r) => {
    const pay = r.record?.payment ?? "not_paid";
    if (payment === "unregistered" ? r.record?.registered : payment !== "all" && pay !== payment) return false;
    if (attends !== "all" && (attendsOf(r) ?? "unknown") !== attends) return false;
    if (range) { const on = r.record?.registered ? r.record.registeredOn : null; if (!on || on < range[0] || on > range[1]) return false; }
    return !q || [r.paperId, r.paperTitle, r.name, r.email].some((x) => x.toLowerCase().includes(q));
  });
  const filtering = q !== "" || payment !== "all" || attends !== "all" || range !== null;
  const clearFilters = () => { setSearch(""); setPayment("all"); setAttends("all"); setDates("any"); setFrom(""); setTo(""); };
  const chosen = rows.filter((r) => selected.includes(r.key) && withReceipt(r));

  const settled = rows.filter((r) => r.record?.payment === "paid" || r.record?.payment === "waived").length;
  const tiles = [
    { icon: Users, label: "Authors", value: String(rows.length), note: "of accepted papers" },
    { icon: CheckCircle2, label: "Registered", value: String(rows.filter((r) => r.record?.registered).length), note: `of ${rows.length}` },
    { icon: Receipt, label: "Paid", value: String(rows.filter((r) => r.record?.payment === "paid").length), note: `${rows.filter((r) => r.record?.payment === "waived").length} waived` },
    { icon: Wallet, label: "Received", value: received(rows) || "—", note: "fees with tax" },
    { icon: ClipboardList, label: "Participation forms", value: String(rows.filter((r) => r.record?.participation).length), note: settings.participationFormOpen ? `of ${settled} paid or waived` : "form not open" },
  ];

  /** Takes a payment's own signature off: its receipt then prints the conference's signature. */
  const followConferenceSignature = async (rec: RegistrationRecord) => {
    try {
      const saved = await registrations.save(slug, rec.id, {
        category: rec.category, submissionId: rec.submissionId, name: rec.name, email: rec.email, affiliation: rec.affiliation, country: rec.country,
        attendance: rec.attendance, registered: rec.registered, registeredOn: rec.registeredOn, payment: rec.payment, amount: rec.amount, currency: rec.currency,
        taxes: rec.taxes.map((t) => ({ name: t.name, rate: t.rate })), method: rec.method, paidOn: rec.paidOn, transactionRef: rec.transactionRef,
        payerName: rec.payerName, signatureId: null, note: rec.note,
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
        ? { title: result.sent === 1 ? "Receipt sent" : "Receipts sent", text: list.length === 1 ? `Emailed to ${list[0].name} (${list[0].email}).` : `${result.sent} receipts emailed.` }
        : { title: `${result.sent} sent, ${result.notSent.length} not sent`, text: result.notSent.map((n) => `${n.name || "A record"}: ${n.reason}`).join(" "), tone: "warning" });
      setSelected((s) => s.filter((k) => !list.some((r) => r.key === k)));
    } catch (e) {
      setToast({ title: "Couldn't send the receipt", text: e instanceof Error ? e.message : "Try again.", tone: "warning" });
    } finally {
      setSending(false);
    }
  };

  const TABS = [["authors", "Authors & Payments", Users], ["receipts", "Payment Receipts", Settings]] as const;

  return (
    <ConferenceShell role="chair" conference={conference} roles={roles} others={others} active="registration" screening={screening}>
      <PageHeader title="Registration" breadcrumbs={[{ label: "My Conferences", href: "/dashboard" }, { label: conference.acronym }, { label: "Registration", strong: true }]} />
      <div className="hd-page p-8">
        <div role="tablist" aria-label="Registration" className="mb-6 flex items-center gap-2">
          {TABS.map(([key, label, Icon]) => (
            <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-bold transition-colors ${tab === key ? "bg-navy text-white" : "text-ink-soft hover:bg-canvas hover:text-navy"}`}>
              <Icon size={15} aria-hidden="true" />{label}
            </button>
          ))}
        </div>

        {tab === "receipts" ? (
          <RegistrationSettingsTab slug={slug} dbId={dbId} settings={settings} designs={designs} signatures={signatures} onDesigns={setDesigns} onPicture={putPicture} pictures={pictures} receiptConference={receiptConference} onSaved={putSettings} />
        ) : (
          <>
            <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {tiles.map(({ icon: Icon, label, value, note }) => (
                <div key={label} style={CARD} className="flex min-w-0 items-start gap-3 rounded-2xl bg-white px-4 py-3.5">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary"><Icon size={16} aria-hidden="true" /></span>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-ink-muted">{label}</div>
                    <div className="truncate text-lg font-extrabold text-navy" title={value}>{value}</div>
                    <div className="text-[11.5px] text-ink-faint">{note}</div>
                  </div>
                </div>
              ))}
            </div>

            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <label className="flex items-center gap-2 rounded-lg border border-line bg-white px-3 py-2 focus-within:border-primary">
                  <Search size={15} aria-hidden="true" className="text-ink-faint" />
                  <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search paper, author or email…" aria-label="Search paper, author or email" className="w-52 bg-transparent text-sm outline-none" />
                </label>
                <select aria-label="Payment" value={payment} onChange={(e) => setPayment(e.target.value as PaymentFilter)} className={SELECT}>
                  <option value="all">All payments</option>
                  <option value="paid">Paid</option>
                  <option value="not_paid">Not paid</option>
                  <option value="waived">Waived</option>
                  <option value="unregistered">Not registered</option>
                </select>
                <select aria-label="Attends" value={attends} onChange={(e) => setAttends(e.target.value as AttendsFilter)} className={SELECT}>
                  <option value="all">Physical &amp; virtual</option>
                  <option value="physical">Physical</option>
                  <option value="virtual">Virtual</option>
                  <option value="unknown">Not known yet</option>
                </select>
                <span className={`flex items-center gap-1.5 rounded-lg border bg-white pl-2.5 ${dates !== "any" ? "border-primary" : "border-line"}`}>
                  <CalendarDays size={14} aria-hidden="true" className={dates !== "any" ? "text-primary" : "text-ink-faint"} />
                  <select aria-label="Registered on" value={dates} onChange={(e) => setDates(e.target.value as DateFilter)} className="cursor-pointer bg-transparent py-2 pr-3 text-xs font-semibold text-ink outline-none">
                    <option value="any">Registered: any date</option>
                    <option value="today">Registered today</option>
                    <option value="week">Registered in the last 7 days</option>
                    <option value="month">Registered this month</option>
                    <option value="custom">Registered between…</option>
                  </select>
                </span>
                {dates === "custom" && (
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-ink-muted">
                    <input type="date" aria-label="Registered from" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} className={SELECT} />
                    and
                    <input type="date" aria-label="Registered until" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} className={SELECT} />
                  </span>
                )}
                {filtering && (
                  <button type="button" onClick={clearFilters} className="inline-flex items-center gap-1 rounded-lg px-2 py-2 text-xs font-bold text-primary hover:bg-primary-soft">
                    <X size={13} aria-hidden="true" />Clear filters
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2">
                {filtering && <span className="mr-1 text-xs text-ink-faint">{shown.length} of {rows.length} authors</span>}
                <IconButton icon={FileSpreadsheet} label="Import from a spreadsheet" tip="Import from Excel or CSV" side="bottom" size="lg" onClick={() => setImporting(true)} />
                <IconButton icon={Send} label={chosen.length ? `Email the ${chosen.length} chosen receipt${chosen.length === 1 ? "" : "s"}` : "Email receipts"} tip={chosen.length ? `Email ${chosen.length} chosen receipt${chosen.length === 1 ? "" : "s"}` : "Tick paid authors to email their receipts"}
                  side="bottom" size="lg" primary disabled={chosen.length === 0 || sending} badge={chosen.length || undefined} onClick={() => { void send(chosen); }} />
              </div>
            </div>

            <div style={CARD} className="overflow-hidden rounded-2xl bg-white">
              <AuthorsTable rows={rows} shown={shown} formOpen={settings.participationFormOpen} selected={selected} onSelected={setSelected} sending={sending}
                onView={setViewing} onSend={(r) => { void send([r]); }} onEdit={setEditing} onForm={setForm} />
            </div>
            {filtering && shown.length === 0 && rows.length > 0 && (
              <p className="mt-3 text-center text-xs"><button type="button" onClick={clearFilters} className="font-bold text-primary hover:underline">Clear the filters</button></p>
            )}
          </>
        )}
      </div>

      {importing && (
        <ImportDialog slug={slug} acronym={conference.acronym} rows={rows} onClose={() => setImporting(false)}
          onDone={async (result) => {
            for (const r of await registrations.list(slug)) putRecord(r);
            setImporting(false);
            setToast({ title: "Import saved", text: `${result.counts.new} new and ${result.counts.update} changed registration${result.counts.new + result.counts.update === 1 ? "" : "s"}.` });
          }} />
      )}
      {editing && (
        <PaymentDialog slug={slug} row={editing} conferenceCurrency={receiptConference.currency} signatures={signatures} knownTaxes={knownTaxes} onSignatures={setSignatures}
          onClose={() => setEditing(null)}
          onSaved={(saved) => { putRecord(saved); setEditing(null); setToast({ title: "Payment saved", text: `${editing.paperId} · ${editing.name}: ${PAYMENT_LABELS[saved.payment]}${saved.receiptNo && saved.payment === "paid" ? ` (receipt ${receiptNumber(saved.receiptNo)})` : ""}.` }); }} />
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
