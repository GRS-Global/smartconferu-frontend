"use client";

import { ChevronDown, ChevronRight, Users } from "lucide-react";
import { Fragment, useState, type ReactNode } from "react";
import { PAYMENT_LABELS, type PaymentStatus } from "@/types/chair";
import type { AuthorRow } from "@/types/registration";

/* Registration › Authors & Payments: one row per accepted paper (collapsed), with how far its authors are (registered, paid, amount
   received, receipts sent, forms received); opening it shows the paper's authors, each with their own registration and payment. A search
   or a payment filter opens the papers it matches and shows only the matching authors. A paper's box selects all its paid receipts. */

const TONE: Record<PaymentStatus, { color: string; bg: string }> = {
  not_paid: { color: "var(--warning-ink)", bg: "var(--warning-soft)" },
  paid: { color: "var(--success-ink)", bg: "var(--success-soft)" },
  waived: { color: "#0369A1", bg: "#E0F2FE" },
};
const PILL = "inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold";
function Pill({ status }: { status: PaymentStatus }) {
  const t = TONE[status];
  return <span style={{ color: t.color, background: t.bg }} className={PILL}>{PAYMENT_LABELS[status]}</span>;
}

const money = (amount: number, currency: string | null) => `${currency ?? ""} ${amount.toLocaleString("en-US", { maximumFractionDigits: 2 })}`.trim();
export const withReceipt = (r: AuthorRow) => r.record?.payment === "paid" && r.record.receiptNo !== null;

interface Paper { submissionId: string; paperId: string; paperTitle: string; all: AuthorRow[]; shown: AuthorRow[] }

/** The paper's payment in one pill: none, some ("2 of 15 paid") or all of its authors paid or waived. */
function PaperPill({ all }: { all: AuthorRow[] }) {
  const settled = all.filter((r) => r.record?.payment === "paid" || r.record?.payment === "waived").length;
  if (settled === 0) return <span style={{ color: TONE.not_paid.color, background: TONE.not_paid.bg }} className={PILL}>Not paid</span>;
  if (settled === all.length) return <span style={{ color: TONE.paid.color, background: TONE.paid.bg }} className={PILL}>{all.length === 1 ? "Paid" : "All paid"}</span>;
  return <span style={{ color: "#0369A1", background: "#E0F2FE" }} className={PILL}>{settled} of {all.length} paid</span>;
}

/** Amounts received, by currency: "USD 610 · INR 15,000". */
function received(all: AuthorRow[]): string {
  const sums = new Map<string, number>();
  for (const r of all) if (r.record?.payment === "paid" && r.record.amount !== null) sums.set(r.record.currency ?? "", (sums.get(r.record.currency ?? "") ?? 0) + r.record.amount);
  return [...sums].map(([c, n]) => money(n, c)).join(" · ") || "—";
}

export function AuthorsTable({ rows, shown, filtering, selected, onSelected, renderActions, renderForm }: {
  /** Every author of every accepted paper. */
  rows: AuthorRow[];
  /** The authors the search and filter keep. */
  shown: AuthorRow[];
  /** A search or filter is on: the matching papers open by themselves. */
  filtering: boolean;
  selected: string[];
  onSelected: (keys: string[]) => void;
  renderActions: (r: AuthorRow) => ReactNode;
  renderForm: (r: AuthorRow) => ReactNode;
}) {
  const [open, setOpen] = useState<string[]>([]);
  const [closed, setClosed] = useState<string[]>([]);

  // The papers, in paper order, with all their authors (for the summary) and the ones the filter keeps.
  const papers: Paper[] = [];
  for (const r of shown) {
    let p = papers.find((x) => x.submissionId === r.submissionId);
    if (!p) { p = { submissionId: r.submissionId, paperId: r.paperId, paperTitle: r.paperTitle, all: rows.filter((x) => x.submissionId === r.submissionId), shown: [] }; papers.push(p); }
    p.shown.push(r);
  }
  const isOpen = (id: string) => (filtering ? !closed.includes(id) : open.includes(id));
  const toggleOpen = (id: string) => {
    if (filtering) setClosed((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));
    else setOpen((o) => (o.includes(id) ? o.filter((x) => x !== id) : [...o, id]));
  };
  const allOpen = papers.length > 0 && papers.every((p) => isOpen(p.submissionId));
  const setAll = (on: boolean) => {
    if (filtering) setClosed(on ? [] : papers.map((p) => p.submissionId));
    else setOpen(on ? papers.map((p) => p.submissionId) : []);
  };

  const pick = (keys: string[], on: boolean) => onSelected(on ? [...new Set([...selected, ...keys])] : selected.filter((k) => !keys.includes(k)));
  const selectable = shown.filter(withReceipt).map((r) => r.key);
  const everyChosen = selectable.length > 0 && selectable.every((k) => selected.includes(k));

  if (shown.length === 0) {
    return (
      <div className="py-14 text-center">
        <Users size={28} aria-hidden="true" className="mx-auto mb-2 text-line-strong" />
        <p className="mb-1 text-sm font-semibold text-ink">{rows.length ? "No authors match these filters" : "No accepted papers yet"}</p>
        <p className="text-xs text-ink-faint">{rows.length ? "Change or clear the filters." : "Accepted papers appear here, with each of their authors."}</p>
      </div>
    );
  }

  const TH = "whitespace-nowrap px-4 py-3 text-left text-xs font-semibold text-ink-muted";
  return (
    <div className="overflow-x-auto">
      <div className="flex items-center justify-between border-b border-line bg-white px-4 py-2 text-xs text-ink-muted">
        <span>{papers.length} paper{papers.length === 1 ? "" : "s"} · {shown.length} author{shown.length === 1 ? "" : "s"}{filtering ? " matching" : ""}</span>
        <button type="button" onClick={() => setAll(!allOpen)} className="font-bold text-primary hover:underline">{allOpen ? "Collapse all" : "Expand all"}</button>
      </div>
      <table className="ui-table w-full text-sm">
        <thead>
          <tr className="border-b border-line bg-canvas">
            <th className="w-10 px-4 py-3"><input type="checkbox" aria-label="Select every paid receipt shown" checked={everyChosen} disabled={selectable.length === 0} onChange={() => pick(selectable, !everyChosen)} className="cursor-pointer" /></th>
            {["Paper", "Main author", "Registered", "Payment", "Received", "Receipts", "Forms"].map((h) => <th key={h} className={TH}>{h}</th>)}
          </tr>
        </thead>
        <tbody>
          {papers.map((p) => {
            const opened = isOpen(p.submissionId);
            const main = p.all.find((r) => r.position === 0) ?? p.all[0];
            const paperKeys = p.shown.filter(withReceipt).map((r) => r.key);
            const paperChosen = paperKeys.length > 0 && paperKeys.every((k) => selected.includes(k));
            const registered = p.all.filter((r) => r.record?.registered).length;
            const receipts = p.all.filter(withReceipt);
            const sent = receipts.filter((r) => r.record?.receiptSentAt).length;
            const forms = p.all.filter((r) => r.record?.participation).length;
            return (
              <Fragment key={p.submissionId}>
                <tr onClick={() => toggleOpen(p.submissionId)} className={`cursor-pointer border-b border-line transition-colors hover:bg-canvas ${opened ? "bg-primary-soft/40" : ""}`}>
                  <td className="px-4 py-3.5" onClick={(e) => e.stopPropagation()}>
                    <input type="checkbox" aria-label={`Select the paid receipts of ${p.paperId}`} checked={paperChosen} disabled={paperKeys.length === 0} onChange={() => pick(paperKeys, !paperChosen)} className="cursor-pointer disabled:cursor-not-allowed" />
                  </td>
                  <td className="max-w-[320px] px-4 py-3.5">
                    <div className="flex items-start gap-2">
                      <button type="button" aria-expanded={opened} aria-label={`${opened ? "Hide" : "Show"} the authors of ${p.paperId}`} onClick={(e) => { e.stopPropagation(); toggleOpen(p.submissionId); }} className="mt-0.5 rounded-md p-0.5 text-ink-muted hover:bg-white hover:text-navy">
                        {opened ? <ChevronDown size={16} aria-hidden="true" /> : <ChevronRight size={16} aria-hidden="true" />}
                      </button>
                      <div className="min-w-0">
                        <div className="font-semibold text-navy">{p.paperId} <span className="ml-1 rounded-full bg-canvas px-2 py-0.5 text-[10.5px] font-bold text-ink-muted">{p.all.length} author{p.all.length === 1 ? "" : "s"}</span></div>
                        <div className="truncate text-xs text-ink-faint" title={p.paperTitle}>{p.paperTitle}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3.5"><div className="font-semibold text-ink">{main.name}</div><div className="text-xs text-ink-faint">{main.email || "No email yet"}</div></td>
                  <td className="whitespace-nowrap px-4 py-3.5 text-xs font-semibold"><span className={registered ? "text-success-ink" : "text-ink-faint"}>{registered} of {p.all.length}</span></td>
                  <td className="px-4 py-3.5"><PaperPill all={p.all} /></td>
                  <td className="whitespace-nowrap px-4 py-3.5 text-ink">{received(p.all)}</td>
                  <td className="whitespace-nowrap px-4 py-3.5 text-xs">{receipts.length ? <><div className="font-semibold text-ink">{receipts.length}</div><div className="text-ink-faint">{sent} sent</div></> : <span className="text-ink-faint">—</span>}</td>
                  <td className="whitespace-nowrap px-4 py-3.5 text-xs">{forms ? <span className="font-semibold text-ink">{forms} received</span> : <span className="text-ink-faint">None yet</span>}</td>
                </tr>
                {opened && (
                  <tr className="border-b border-line">
                    <td colSpan={8} className="bg-canvas px-4 pb-4 pt-1">
                      <div className="overflow-hidden rounded-xl border border-line bg-white">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="border-b border-line">
                              <th className="w-10 px-3 py-2" />
                              {["Author", "Registered", "Payment", "Amount", "Receipt", "Form", ""].map((h) => <th key={h} className="whitespace-nowrap px-3 py-2 text-left text-[11px] font-semibold text-ink-muted">{h}</th>)}
                            </tr>
                          </thead>
                          <tbody>
                            {p.shown.map((r, i) => {
                              const rec = r.record;
                              return (
                                <tr key={r.key} style={{ borderBottom: i < p.shown.length - 1 ? "1px solid var(--muted)" : "none" }}>
                                  <td className="px-3 py-2.5"><input type="checkbox" aria-label={`Select the receipt of ${r.name}`} checked={selected.includes(r.key)} disabled={!withReceipt(r)} onChange={() => pick([r.key], !selected.includes(r.key))} className="cursor-pointer disabled:cursor-not-allowed" /></td>
                                  <td className="px-3 py-2.5">
                                    <div className="font-semibold text-ink">{r.name} <span className="ml-1 rounded-full bg-canvas px-2 py-0.5 text-[10.5px] font-bold text-ink-muted">{r.position === 0 ? "Main" : "Co-author"}</span></div>
                                    <div className="text-xs text-ink-faint">{r.email || "No email yet"}</div>
                                  </td>
                                  <td className="px-3 py-2.5 text-xs font-semibold">{rec?.registered ? <span className="text-success-ink">Yes</span> : <span className="text-ink-faint">No</span>}</td>
                                  <td className="px-3 py-2.5"><Pill status={rec?.payment ?? "not_paid"} /></td>
                                  <td className="whitespace-nowrap px-3 py-2.5 text-ink">{rec?.amount != null ? money(rec.amount, rec.currency) : "—"}</td>
                                  <td className="whitespace-nowrap px-3 py-2.5 text-xs">
                                    {withReceipt(r)
                                      ? <><div className="font-semibold text-ink">No. {rec!.receiptNo}</div><div className="text-ink-faint">{rec!.receiptSentAt ? `Sent ${new Date(rec!.receiptSentAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}` : "Not sent"}</div></>
                                      : <span className="text-ink-faint">—</span>}
                                  </td>
                                  <td className="whitespace-nowrap px-3 py-2.5 text-xs">{renderForm(r)}</td>
                                  <td className="whitespace-nowrap px-3 py-2.5 text-right">{renderActions(r)}</td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
