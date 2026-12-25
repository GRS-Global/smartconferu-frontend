"use client";

import { FileText, Mail, Pencil, Users } from "lucide-react";
import { Fragment } from "react";
import { ListScrollEnd } from "@/components/ui/scroll-paging";
import { useRangeSelect } from "@/lib/use-range-select";
import { PAYMENT_LABELS, type PaymentStatus } from "@/types/chair";
import { receiptNumber, type AuthorRow, type PaperRows } from "@/types/registration";
import { IconButton } from "./icon-button";

/* Registration › Authors & Payments: every accepted paper as a heading row (its id, title and how far its authors are), and under it
   each of its authors with their own registration and payment: the day they registered, whether they attend in person or online, the
   payment, the amount received (with its taxes), the receipt (0001…), the participation form and the actions (view the receipt, email
   it to this author, edit). The filters keep the matching authors; a paper shows while one of its authors matches. */

const TONE: Record<PaymentStatus, string> = {
  not_paid: "bg-warning-soft text-warning-ink",
  paid: "bg-success-soft text-success-ink",
  waived: "bg-[#E0F2FE] text-[#0369A1]",
};
const PILL = "inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold";

export const withReceipt = (r: AuthorRow) => r.record?.payment === "paid" && r.record.receiptNo !== null;

/** "USD 236.00" */
export const money = (amount: number, currency: string | null) =>
  `${currency ?? ""} ${amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`.trim();

/** "02 Dec 2026" */
export const shortDate = (iso: string) =>
  new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });

/** In person, online or not known yet: the author's participation form when sent, else what the chair recorded. */
export function attendsOf(r: AuthorRow): "physical" | "virtual" | null {
  return r.record?.participation?.mode ?? r.record?.attendance ?? null;
}

function Attends({ mode }: { mode: "physical" | "virtual" | null }) {
  if (mode === "physical") return <span className={`${PILL} bg-muted text-ink`}>Physical</span>;
  if (mode === "virtual") return <span className={`${PILL} bg-cat-virtual-soft text-cat-virtual`}>Virtual</span>;
  return <span className={`${PILL} border border-dashed border-line-strong bg-white font-semibold text-ink-faint`}>Not known yet</span>;
}

/** The participation form: sent, waiting for the author (open, and their fee is settled), or not open to them yet. */
function FormStatus({ r, formOpen, onView }: { r: AuthorRow; formOpen: boolean; onView: () => void }) {
  const form = r.record?.participation;
  if (form) {
    return (
      <button type="button" onClick={onView} title="See what the author sent" className={`${PILL} bg-success-soft text-success-ink hover:underline`}>
        Received · {form.mode === "physical" ? "Physical" : "Virtual"}
      </button>
    );
  }
  const settled = r.record?.payment === "paid" || r.record?.payment === "waived";
  if (formOpen && settled) return <span className={`${PILL} bg-warning-soft text-warning-ink`}>Waiting for author</span>;
  return <span className={`${PILL} bg-canvas font-semibold text-ink-faint`} title={formOpen ? "Opens once the fee is Paid or Waived." : "Open it in Payment Receipts."}>Not open yet</span>;
}

function PaperPill({ all }: { all: AuthorRow[] }) {
  const settled = all.filter((r) => r.record?.payment === "paid" || r.record?.payment === "waived").length;
  if (settled === 0) return <span className={`${PILL} ${TONE.not_paid}`}>Not paid</span>;
  if (settled === all.length) return <span className={`${PILL} ${TONE.paid}`}>{all.length === 1 ? "Paid" : "All paid"}</span>;
  return <span className={`${PILL} bg-primary-soft text-primary-hover`}>{settled} of {all.length} paid</span>;
}

/** Amounts received, by currency: "USD 610.00 · INR 15,000.00". */
export function received(rows: AuthorRow[]): string {
  const sums = new Map<string, number>();
  for (const r of rows) if (r.record?.payment === "paid" && r.record.total != null) sums.set(r.record.currency ?? "", (sums.get(r.record.currency ?? "") ?? 0) + r.record.total);
  return [...sums].map(([c, n]) => money(n, c)).join(" · ");
}

export function AuthorsTable({ papers, anyAuthors, paging, formOpen, selected, onSelected, onView, onSend, onEdit, onForm, sending }: {
  /** The papers loaded so far, each with all its authors and the ones the search and filters keep. */
  papers: PaperRows[];
  /** The conference has authors of accepted papers at all (else "No accepted papers yet"). */
  anyAuthors: boolean;
  /** Scrolling to the end reads the next papers. */
  paging: { shown: number; total: number; hasMore: boolean; more: () => void; busy: boolean };
  /** Paid and waived authors may fill in the participation form. */
  formOpen: boolean;
  selected: string[];
  onSelected: (keys: string[]) => void;
  onView: (r: AuthorRow) => void;
  onSend: (r: AuthorRow) => void;
  onEdit: (r: AuthorRow) => void;
  onForm: (r: AuthorRow) => void;
  /** A send is under way: the email buttons wait. */
  sending: boolean;
}) {
  const shown = papers.flatMap((p) => p.shown);
  const pick = (keys: string[], on: boolean) => onSelected(on ? [...new Set([...selected, ...keys])] : selected.filter((k) => !keys.includes(k)));
  const selectable = shown.filter(withReceipt).map((r) => r.key);
  const range = useRangeSelect();
  const rows = range({ ids: selectable, isSelected: (k) => selected.includes(k), setMany: pick });
  const everyChosen = selectable.length > 0 && selectable.every((k) => selected.includes(k));

  if (shown.length === 0) {
    return (
      <div className="py-14 text-center">
        <Users size="1.75rem" aria-hidden="true" className="mx-auto mb-2 text-line-strong" />
        <p className="mb-1 text-sm font-semibold text-ink">{anyAuthors ? "No authors match these filters" : "No accepted papers yet"}</p>
        <p className="text-xs text-ink-faint">{anyAuthors ? "Change or clear the filters." : "Accepted papers appear here, with each of their authors."}</p>
      </div>
    );
  }

  const TH = "whitespace-nowrap px-3.5 py-3 text-left text-xs font-semibold text-ink-muted";
  const TD = "px-3.5 py-3 align-middle text-[0.8438rem] text-ink";
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[70rem] border-collapse">
        <thead>
          <tr className="border-b border-line bg-canvas">
            <th className="w-10 px-3.5 py-3"><input type="checkbox" aria-label="Select every receipt shown" checked={everyChosen} disabled={selectable.length === 0} onChange={() => pick(selectable, !everyChosen)} className="cursor-pointer disabled:cursor-not-allowed" /></th>
            {["Author", "Registered on", "Attends", "Payment", "Amount", "Receipt", "Participation form"].map((h) => <th key={h} className={TH}>{h}</th>)}
            <th className={`${TH} text-right`}>Actions</th>
          </tr>
        </thead>
        <tbody>
          {papers.map((p) => {
            const paperKeys = p.shown.filter(withReceipt).map((r) => r.key);
            const paperChosen = paperKeys.length > 0 && paperKeys.every((k) => selected.includes(k));
            const registered = p.all.filter((r) => r.record?.registered).length;
            const got = received(p.all);
            return (
              <Fragment key={p.submissionId}>
                <tr className="border-b border-line bg-primary-soft/50">
                  <td className="px-3.5 py-2.5">
                    <input type="checkbox" aria-label={`Select the receipts of ${p.paperId}`} checked={paperChosen} disabled={paperKeys.length === 0} onChange={() => pick(paperKeys, !paperChosen)} className="cursor-pointer disabled:cursor-not-allowed" />
                  </td>
                  <td colSpan={8} className="px-3.5 py-2.5">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="text-[0.8438rem] font-extrabold text-navy">{p.paperId}</span>
                      <span className="min-w-0 max-w-[32.5rem] truncate text-[0.8125rem] text-ink-soft" title={p.paperTitle}>{p.paperTitle}</span>
                      <span className="ml-auto text-xs text-ink-muted">
                        {p.all.length} author{p.all.length === 1 ? "" : "s"} · {registered} registered{got ? ` · ${got} received` : ""}
                      </span>
                      <PaperPill all={p.all} />
                    </div>
                  </td>
                </tr>
                {p.shown.map((r) => {
                  const rec = r.record;
                  const status = rec?.payment ?? "not_paid";
                  const hasReceipt = withReceipt(r);
                  const firstName = r.name.split(/\s+/)[0] || r.name;
                  return (
                    <tr key={r.key} {...(hasReceipt ? rows.row(r.key) : {})} className="border-b border-muted hover:bg-row-hover">
                      <td className="px-3.5 py-3"><input type="checkbox" aria-label={`Select the receipt of ${r.name}`} checked={selected.includes(r.key)} disabled={!hasReceipt} {...rows.box(r.key)} className="cursor-pointer disabled:cursor-not-allowed" /></td>
                      <td className={TD}>
                        <div className="font-bold">{r.name} <span className="ml-1 rounded-full bg-muted px-2 py-0.5 text-[0.6563rem] font-bold text-ink-muted">{r.position === 0 ? "Main" : "Co-author"}</span></div>
                        <div className="text-xs text-ink-faint">{r.email || "No email yet"}</div>
                      </td>
                      <td className={`${TD} whitespace-nowrap`}>{rec?.registeredOn ? shortDate(rec.registeredOn) : <span className="text-ink-faint">—</span>}</td>
                      <td className={TD}><Attends mode={attendsOf(r)} /></td>
                      <td className={TD}><span className={`${PILL} ${TONE[status]}`}>{PAYMENT_LABELS[status]}</span></td>
                      <td className={`${TD} whitespace-nowrap`}>
                        {rec?.payment === "paid" && rec.total != null ? (
                          <>
                            <div className="font-bold">{money(rec.total, rec.currency)}</div>
                            <div className="text-[0.7188rem] text-ink-faint">{rec.taxes.length ? `${money(rec.amount ?? 0, null)} + ${rec.taxes.map((t) => `${t.name} ${t.rate}%`).join(" + ")}` : "No tax"}</div>
                          </>
                        ) : <span className="text-ink-faint">—</span>}
                      </td>
                      <td className={`${TD} whitespace-nowrap`}>
                        {hasReceipt ? (
                          <>
                            <div className="font-bold tabular-nums">{receiptNumber(rec!.receiptNo!)}</div>
                            <div className="text-[0.7188rem] text-ink-faint">{rec!.receiptSentAt ? `Sent ${shortDate(rec!.receiptSentAt)}` : "Not sent"}</div>
                          </>
                        ) : <span className="text-ink-faint">—</span>}
                      </td>
                      <td className={TD}><FormStatus r={r} formOpen={formOpen} onView={() => onForm(r)} /></td>
                      <td className={`${TD} whitespace-nowrap text-right`}>
                        <span className="inline-flex gap-1.5">
                          <IconButton icon={FileText} label={`View receipt of ${r.name}`} tip={hasReceipt ? `View receipt ${receiptNumber(rec!.receiptNo!)}` : "No receipt yet (only for a Paid fee)"} disabled={!hasReceipt} onClick={() => onView(r)} />
                          <IconButton icon={Mail} label={`Email the receipt to ${r.name}`} tip={!hasReceipt ? "No receipt to email yet" : rec!.receiptSentAt ? `Email the receipt to ${firstName} again` : `Email the receipt to ${firstName}`} disabled={!hasReceipt || sending} onClick={() => onSend(r)} />
                          <IconButton icon={Pencil} label={rec ? `Edit the registration and payment of ${r.name}` : `Record the registration and payment of ${r.name}`} tip={!r.email ? "Add the author's email on the paper first" : rec ? "Edit registration & payment" : "Record registration & payment"} disabled={!r.email} onClick={() => onEdit(r)} />
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </Fragment>
            );
          })}
        </tbody>
      </table>
      <ListScrollEnd paging={paging} noun={paging.total === 1 ? "paper" : "papers"} />
    </div>
  );
}
