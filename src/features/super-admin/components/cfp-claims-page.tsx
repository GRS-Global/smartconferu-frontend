"use client";

import { Check, UserCheck, X } from "lucide-react";
import { useState } from "react";
import { decideClaim, useClaims, type CfpClaim, type ClaimStatus } from "@/features/smart-cfp/claims-store";
import { Badge, Button, Card, Modal, PageTitle, Toast, fmtDateTime, type Tone } from "./ui";

/* CFP claims: people who say a Smart CFP call is theirs. The Super Admin accepts (the call becomes a verified one and the person manages it)
   or rejects (with a reason the person reads on the call's page). No condition is checked yet: the owner will decide them later, so for now
   every decision is made by hand. DESIGN PREVIEW: the requests are the ones sent from /smart-cfp in this browser (see claims-store.ts). */

const TABS: { key: ClaimStatus | "all"; label: string }[] = [
  { key: "pending", label: "Pending" },
  { key: "accepted", label: "Accepted" },
  { key: "rejected", label: "Rejected" },
  { key: "all", label: "All" },
];
const TONE: Record<ClaimStatus, [string, Tone]> = { pending: ["Pending", "warning"], accepted: ["Accepted", "success"], rejected: ["Rejected", "danger"] };

export function CfpClaimsPage() {
  const claims = useClaims();
  const [tab, setTab] = useState<ClaimStatus | "all">("pending");
  const [rejecting, setRejecting] = useState<CfpClaim | null>(null);
  const [reason, setReason] = useState("");
  const [toast, setToast] = useState<string | null>(null);

  const count = (k: ClaimStatus | "all") => (k === "all" ? claims.length : claims.filter((c) => c.status === k).length);
  const rows = [...claims].filter((c) => tab === "all" || c.status === tab).reverse();

  const accept = (c: CfpClaim) => { decideClaim(c.id, "accepted"); setToast(`${c.acronym} accepted. ${c.name} is now its verified organizer.`); };
  const confirmReject = () => { if (!rejecting) return; decideClaim(rejecting.id, "rejected", reason); setToast(`Claim on ${rejecting.acronym} rejected.`); setRejecting(null); setReason(""); };

  return (
    <>
      <PageTitle title="CFP claims" crumb="CFP claims" icon={UserCheck} description="People who say a Smart CFP call is theirs. Accept to make the call verified and give it to them, or reject with a reason they will read." />
      <p className="mb-4 rounded-lg px-3 py-2 text-[0.8125rem]" style={{ background: "var(--warning-soft, #fff6dd)", color: "var(--warning-ink, #8a6100)" }}>Design preview: this list shows the requests sent from the Smart CFP pages in this browser. No condition is checked yet, you decide by hand.</p>

      <div role="tablist" aria-label="Claim status" className="mb-4 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)} className="cursor-pointer rounded-full px-3.5 py-1.5 text-[0.8125rem] font-semibold" style={tab === t.key ? { background: "var(--primary)", color: "#fff" } : { background: "var(--primary-soft)", color: "var(--primary)" }}>
            {t.label} <span style={{ opacity: 0.8 }}>{count(t.key)}</span>
          </button>
        ))}
      </div>

      <Card>
        {rows.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="m-0 text-base font-semibold">{tab === "pending" ? "All caught up" : "Nothing here"}</p>
            <p className="mt-1 text-[0.8125rem]" style={{ color: "var(--text-soft)" }}>{claims.length === 0 ? "When someone claims a call on Smart CFP, the request shows up here." : "No claims in this tab."}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[0.8438rem]" style={{ minWidth: "52rem" }}>
              <thead><tr style={{ borderBottom: "1px solid var(--border)", color: "var(--text-soft)" }}>
                {["Call", "Claimed by", "Note", "Sent", "Status", ""].map((h) => <th key={h} className="px-4 py-3 text-xs font-semibold">{h}</th>)}
              </tr></thead>
              <tbody>
                {rows.map((c) => {
                  const [label, tone] = TONE[c.status];
                  return (
                    <tr key={c.id} style={{ borderBottom: "1px solid var(--border)" }}>
                      <td className="px-4 py-3.5"><b className="block">{c.acronym}</b><span className="block max-w-[16rem] truncate text-xs" style={{ color: "var(--text-soft)" }}>{c.title}</span></td>
                      <td className="px-4 py-3.5"><b className="block">{c.name}</b><span className="block text-xs" style={{ color: "var(--text-soft)" }}>{c.email} · {c.role}</span></td>
                      <td className="px-4 py-3.5"><span className="block max-w-[14rem] break-words text-xs">{c.note || "—"}</span></td>
                      <td className="px-4 py-3.5 text-xs" style={{ color: "var(--text-soft)" }}>{fmtDateTime(c.createdAt)}</td>
                      <td className="px-4 py-3.5"><Badge tone={tone}>{label}</Badge>{c.status === "rejected" && c.reason && <span className="mt-1 block max-w-[12rem] text-xs" style={{ color: "var(--text-soft)" }}>{c.reason}</span>}</td>
                      <td className="px-4 py-3.5">
                        {c.status === "pending" && (
                          <div className="flex justify-end gap-2">
                            <Button tone="success" onClick={() => accept(c)}><Check size="0.9375rem" /> Accept</Button>
                            <Button tone="danger" variant="soft" onClick={() => { setRejecting(c); setReason(""); }}><X size="0.9375rem" /> Reject</Button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {rejecting && (
        <Modal title="Reject this claim" subtitle={`${rejecting.name} on ${rejecting.acronym}`} onClose={() => setRejecting(null)}
          footer={<><Button tone="neutral" variant="outline" onClick={() => setRejecting(null)}>Cancel</Button><Button tone="danger" onClick={confirmReject}>Reject claim</Button></>}>
          <label className="block text-[0.8125rem] font-semibold">Reason (they will read it on the call&apos;s page)
            <textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="For example: we could not link you to this conference" className="mt-1 w-full rounded-lg border p-2.5 text-[0.875rem] font-normal" style={{ borderColor: "var(--border)" }} />
          </label>
        </Modal>
      )}
      <Toast text={toast} onDone={() => setToast(null)} />
    </>
  );
}
