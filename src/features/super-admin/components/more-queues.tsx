"use client";
/* License Extensions and CFP Page Review (the prototype's queues.jsx 2 and 3), on the shared QueuePage. */
import { useMemo } from "react";
import { AlertTriangle, Check, FileCheck2, Hourglass, Send, X } from "lucide-react";
import { decideCfp, decideLicenseRequest, loadCfpRows, loadLicenseRequest, loadLicenseRows, type AdminCfp, type AdminConference, type LicenseRequest } from "../services";
import { CfpReviewDetail } from "./cfp-review-detail";
import { QueuePage, type QueueConfig } from "./queue-page";
import { Avatar, Badge, daysSince, Fields, fmtDate, Section } from "./ui";
import { cfpAddress } from "../site-address";

const today = () => new Date().toISOString().slice(0, 10);
export const daysUntil = (isoDay: string) => Math.round((new Date(isoDay).getTime() - new Date(today()).getTime()) / 86_400_000);
const daysBetween = (a: string, b: string) => Math.round((new Date(b).getTime() - new Date(a).getTime()) / 86_400_000);

function TitleCell({ title, sub }: { title: string; sub?: string | null }) {
  return (
    <div className="min-w-0">
      <p className="font-semibold" style={{ color: "var(--text)" }}>
        {title}
      </p>
      {sub && (
        <p className="text-[0.7813rem] truncate max-w-[20rem]" style={{ color: "var(--text-muted)" }}>
          {sub}
        </p>
      )}
    </div>
  );
}
function Person({ name }: { name: string }) {
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <Avatar name={name} size={32} />
      <span className="break-words md:whitespace-nowrap">{name}</span>
    </div>
  );
}
function CheckRow({ ok, label, detail }: { ok: boolean; label: string; detail?: string | null }) {
  return (
    <li className="flex items-start gap-2.5 py-2 text-[0.8438rem]">
      <span className="w-5 h-5 rounded-full inline-flex items-center justify-center shrink-0 mt-px" style={{ background: ok ? "var(--success-soft)" : "var(--warning-soft)", color: ok ? "var(--success-ink)" : "var(--warning-ink)" }}>
        {ok ? <Check size="0.75rem" strokeWidth={3} /> : <AlertTriangle size="0.75rem" />}
      </span>
      <span>
        <span style={{ color: "var(--text)" }}>{label}</span>
        {detail && (
          <span className="block text-[0.7813rem]" style={{ color: "var(--text-muted)" }}>
            {detail}
          </span>
        )}
      </span>
    </li>
  );
}

// ---------- License Extensions ----------


export function LicenseRequestsPage() {
  const config = useMemo<QueueConfig<LicenseRequest>>(
    () => ({
      queueKey: "licenses",
      title: "License Extensions",
      icon: Hourglass,
      noun: "request",
      idOf: (r) => r.id,
      statusOf: (r) => r.status,
      since: (r) => r.createdAt,
      resolution: (r) => (r.status === "approved" && r.newExpiry ? `Extended to ${fmtDate(r.newExpiry)}` : r.decisionReason),
      loadOne: (id) => loadLicenseRequest(id),
      columns: [
        { label: "Conference", sortKey: "conference", render: (r) => <TitleCell title={r.conferenceAcronym} sub={r.conferenceTitle} /> },
        { label: "Chair", sortKey: "chair", render: (r) => <Person name={r.requestedByName} /> },
        {
          label: "Expires",
          sortKey: "expires",
          render: (r) => {
            const expiry = r.licenseExpiry;
            if (!expiry) return "—";
            const left = daysUntil(expiry);
            return (
              <div>
                <p className="whitespace-nowrap">{fmtDate(expiry)}</p>
                {r.status === "pending" && left <= 7 && (
                  <Badge tone={left < 3 ? "danger" : "warning"} className="mt-1">
                    {left <= 0 ? "Expired" : `${left} days left`}
                  </Badge>
                )}
              </div>
            );
          },
        },
        {
          label: "Asked for",
          sortKey: "asked",
          render: (r) => (
            <span className="whitespace-nowrap font-semibold" style={{ color: "var(--text)" }}>
              {fmtDate(r.requestedDate)}
            </span>
          ),
        },
      ],
      drawerTitle: (r) => `${r.conferenceAcronym} — license extension`,
      drawerSubtitle: (r) => r.conferenceTitle,
      detail: (r) => {
        const current = r.licenseExpiry;
        return (
          <>
            <Section title="Request">
              <Fields
                rows={[
                  ["Current expiry", current ? `${fmtDate(current)}${r.onTrial ? " (30-day trial)" : ""}` : "—"],
                  ["Asked for", fmtDate(r.requestedDate)],
                  ["Extra time", current ? `${daysBetween(current, r.requestedDate)} days` : "—"],
                  ["Submissions so far", String(r.papers)],
                  ["Chair", `${r.requestedByName}${r.requestedByEmail ? ` · ${r.requestedByEmail}` : ""}`],
                ]}
              />
            </Section>
            <Section title="Reason">
              <p className="text-[0.8438rem] rounded-xl p-4" style={{ background: "var(--muted)", color: "var(--text)" }}>
                {r.reason ?? "No reason given."}
              </p>
            </Section>
          </>
        );
      },
      actions: [
        {
          key: "decline",
          label: "Decline",
          icon: X,
          tone: "danger",
          variant: "outline",
          status: "declined",
          form: () => [
            {
              name: "reason",
              label: "Reason (shown to the chair)",
              type: "textarea",
              required: true,
              templates: ["The conference has ended — certificates can still be sent from the archive.", "Please ask again when the license is within 14 days of expiry.", "Extensions are limited to 12 months at a time."],
            },
          ],
          run: (r, v) => decideLicenseRequest(r.id, false, { reason: v.reason }),
          toast: (r) => `Extension for ${r.conferenceAcronym} declined`,
        },
        {
          key: "approve",
          label: "Approve",
          icon: Check,
          tone: "success",
          status: "approved",
          form: (r) => [{ name: "date", label: "New expiry date (change it to approve a different date)", type: "date", required: true, initial: r.requestedDate, min: today() }],
          run: (r, v) => decideLicenseRequest(r.id, true, { newExpiry: v.date }),
          toast: (r, v) => `${r.conferenceAcronym} extended to ${fmtDate(v.date)}`,
        },
      ],
    }),
    [],
  );
  return <QueuePage config={config} load={loadLicenseRows} />;
}

// ---------- CFP Page Review ----------

const PAYMENT_WORDS = /\b(paypal|western union|bank transfer|upi|pay now|payment link)\b/i;
const cfpFlags = (c: AdminConference) => {
  const flags: string[] = [];
  if (c.submissionDeadline && c.submissionDeadline.slice(0, 10) < today()) flags.push("Submission deadline is already in the past");
  if (c.licenseExpiry < today()) flags.push("The license has ended");
  if (PAYMENT_WORDS.test(c.about ?? "")) flags.push("Mentions an external payment");
  return flags;
};

/** What the queue calls a page: waiting (sent for approval), published, or sent back. */
const cfpStateOf = (c: AdminCfp) => (c.cfpStatus === "in_review" ? "pending" : c.cfpStatus === "rejected" ? "sent_back" : "published");

export function CfpReviewPage() {
  const config = useMemo<QueueConfig<AdminCfp>>(
    () => ({
      queueKey: "cfps",
      title: "CFP Page Review",
      icon: FileCheck2,
      noun: "page",
      idOf: (c) => c.id,
      altIdOf: (c) => c.slug,
      statusOf: cfpStateOf,
      since: (c) => c.cfpSubmittedAt ?? c.createdAt ?? "",
      // `?open=` is the conference's id or slug: found by searching the pages for it.
      loadOne: (ref) => loadCfpRows({ tab: "all", search: ref, offset: 0 }).then((p) => p.rows.find((c) => c.id === ref || c.slug === ref) ?? null),
      columns: [
        { label: "CFP page", sortKey: "page", render: (c) => <TitleCell title={c.acronym} sub={c.cfpPage ? cfpAddress(c.cfpPage) : "No CFP page chosen yet"} /> },
        { label: "Chair", sortKey: "chair", render: (c) => <Person name={c.requester?.name ?? "—"} /> },
        { label: "Deadline", sortKey: "deadline", render: (c) => <span className="whitespace-nowrap">{fmtDate(c.submissionDeadline)}</span> },
        {
          label: "Checks",
          sortKey: "checks",
          render: (c) => {
            const n = cfpFlags(c).length;
            return n ? (
              <Badge tone="warning">
                <AlertTriangle size="0.75rem" />
                {n} issue{n === 1 ? "" : "s"}
              </Badge>
            ) : (
              <Badge tone="success">
                <Check size="0.75rem" />
                Clean
              </Badge>
            );
          },
        },
      ],
      hideWaiting: true,
      drawerTitle: (c) => `CFP — ${c.acronym}`,
      drawerSubtitle: (c) => c.title,
      detail: (c) => {
        const flags = cfpFlags(c);
        return (
          <>
            <CfpReviewDetail c={c} />
            <Section title="Automatic checks">
              <ul>
                <CheckRow ok={!flags.includes("Submission deadline is already in the past")} label="Submission deadline is in the future" detail={fmtDate(c.submissionDeadline)} />
                <CheckRow ok={!flags.includes("The license has ended")} label="Conference has an active or trial license" detail={`Until ${fmtDate(c.licenseExpiry)}${c.onTrial ? " (trial)" : ""}`} />
                <CheckRow ok={!flags.includes("Mentions an external payment")} label="No external payment links" />
              </ul>
            </Section>
            {cfpStateOf(c) === "pending" && daysSince(c.createdAt ?? "") > 30 && (
              <p className="text-[0.7813rem]" style={{ color: "var(--text-muted)" }}>
                Conference created {fmtDate(c.createdAt)}.
              </p>
            )}
          </>
        );
      },
      actions: [
        {
          key: "back",
          label: "Send back",
          icon: Send,
          tone: "warning",
          variant: "outline",
          status: "sent_back",
          form: () => [{ name: "reason", label: "What should the chair change?", type: "textarea", required: true, templates: ["The submission deadline is in the past.", "Please add the topics and submission guidelines.", "Please remove external payment links."] }],
          email: (c) => ({ to: c.requester?.email ?? "the chairs", subject: `The Call for Papers of ${c.acronym} was not approved`, body: `Dear ${c.requester?.name.split(" ")[0] ?? "chair"},\n\nThe Call for Papers of ${c.acronym} was not approved. Please update it and send it for approval again.` }),
          run: (c, v) => decideCfp(c.id, false, v.reason),
          toast: (c) => `CFP for ${c.acronym} sent back`,
        },
        {
          key: "publish",
          label: "Approve & publish",
          icon: Check,
          tone: "success",
          status: "published",
          confirm: (c) => `${c.cfpPage ? cfpAddress(c.cfpPage) : `The CFP of ${c.acronym}`} goes live and ${c.requester?.name ?? "the chair"} is notified.`,
          email: (c) => ({ to: c.requester?.email ?? "the chairs", subject: `The Call for Papers of ${c.acronym} is live`, body: `Dear ${c.requester?.name.split(" ")[0] ?? "chair"},\n\nThe Call for Papers of ${c.acronym} has been approved. Submissions are open now.` }),
          run: (c) => decideCfp(c.id, true),
          toast: (c) => `CFP for ${c.acronym} is live`,
        },
      ],
    }),
    [],
  );
  return <QueuePage config={config} load={loadCfpRows} />;
}
