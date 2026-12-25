"use client";

import { AlertTriangle, CheckCircle2, Mail, Power, Server, type LucideIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Spinner } from "@/components/ui/load-more";
import { usePlatformFeatures } from "@/services/api/platform-features";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Field, INPUT_CLASS } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { ConferenceShell } from "@/features/workspace/components/conference-shell";
import { workspaceGate } from "@/features/workspace/components/workspace-gate";
import { localTime } from "@/lib/local-time";
import { getChairService } from "@/services/chair";
import type { ConferenceSmtp, ConferenceSmtpForm } from "@/types/chair";
import { settingsCrumbs } from "../settings-crumbs";
import { SectionsRail } from "./sections-rail";
import { useEmailServer } from "../use-email-server";

/* Conference Settings › Email Server: the chair's own SMTP server for this conference's emails. Nothing set (or switched off) = the platform's
   default sender; those details are never sent to the browser. The password is only ever typed in, never shown back. */

const CARD = { border: "1px solid var(--border)", boxShadow: "var(--shadow-card)" } as const;

const formOf = (s: ConferenceSmtp): ConferenceSmtpForm => ({ host: s.host, port: s.port ?? 587, secure: s.secure, username: s.username, password: "", fromName: s.fromName, fromEmail: s.fromEmail, replyTo: s.replyTo });

export function EmailServerPage({ slug }: { slug: string }) {
  const features = usePlatformFeatures();
  const router = useRouter();
  const { state, retry } = useEmailServer(slug);
  // The Super Admin has not made the Email Server available (Platform settings): the page does not exist for chairs, go back to Conference Details.
  useEffect(() => { if (features.ready && !features.emailServer) router.replace(`/chair/${encodeURIComponent(slug)}/settings`); }, [features.ready, features.emailServer, router, slug]);
  if (!features.ready || !features.emailServer) return <div className="flex min-h-[40vh] items-center justify-center"><Spinner /></div>;
  const gate = workspaceGate(state, retry, { title: "Email Server", loadingLabel: "Loading the email server", missingTitle: "We couldn't find that conference.", missingText: "It doesn't exist, or you are not a chair of it. Pick one from My Conferences.", errorTitle: "Couldn't load the email server." });
  if (gate || state.status !== "ready") return gate;
  const { conference, roles, others, screening, smtp } = state;
  return (
    <ConferenceShell role="chair" conference={conference} roles={roles} others={others} active="settings/email-server" screening={screening}>
      <PageHeader title="Email Server" breadcrumbs={[{ label: "My Conferences", href: "/dashboard" }, ...settingsCrumbs(conference.id, conference.acronym), { label: "Email Server", strong: true }]} />
      <div className="hd-page p-8 [&.hd-page]:!p-8 sm:[&.hd-page]:!pt-4">
        <ServerForm key={conference.id} slug={conference.id} first={smtp} />
      </div>
    </ConferenceShell>
  );
}

function ServerForm({ slug, first }: { slug: string; first: ConferenceSmtp }) {
  const [saved, setSaved] = useState(first);
  const [form, setForm] = useState<ConferenceSmtpForm>(formOf(first));
  const [busy, setBusy] = useState<"" | "save" | "test" | "switch" | "remove">("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const set = <K extends keyof ConferenceSmtpForm>(k: K, v: ConferenceSmtpForm[K]) => { setForm((f) => ({ ...f, [k]: v })); setMsg(null); };
  const dirty = JSON.stringify(form) !== JSON.stringify(formOf(saved));
  const complete = form.host.trim() !== "" && form.username.trim() !== "" && form.fromEmail.trim() !== "" && (saved.passwordSet || form.password !== "");
  const run = async (what: typeof busy, job: (c: NonNullable<Awaited<ReturnType<typeof getChairService>>["saveSmtp"]> extends never ? never : Awaited<ReturnType<typeof getChairService>>) => Promise<string | void>) => {
    setBusy(what); setMsg(null);
    try { const c = await getChairService(); const text = await job(c); if (text) setMsg({ ok: true, text }); }
    catch (e) { setMsg({ ok: false, text: e instanceof Error ? e.message : "Something went wrong." }); }
    finally { setBusy(""); }
  };
  const apply = (s: ConferenceSmtp) => { setSaved(s); setForm(formOf(s)); };
  const save = () => run("save", async (c) => {
    const s = await c.saveSmtp!(slug, { ...form, fromEmail: form.fromEmail.trim() });
    apply(s);
    return s.verifiedAt ? "Saved." : "Saved. Send a test email to switch it on.";
  });
  const test = () => run("test", async (c) => {
    if (dirty) apply(await c.saveSmtp!(slug, form));
    const to = await c.testSmtp!(slug);
    apply(await c.loadSmtp!(slug));
    return `Test email sent to ${to}. Check your inbox.`;
  });
  const toggle = (on: boolean) => run("switch", async (c) => { apply(await c.setSmtpEnabled!(slug, on)); return on ? "Your server is now used for this conference's emails." : "Switched off. Emails go through the platform's default sender."; });
  const remove = () => {
    if (!window.confirm("Remove your email server? Emails will go through the platform's default sender again.")) return;
    void run("remove", async (c) => { await c.removeSmtp!(slug); apply({ ...first, configured: false, host: "", port: null, secure: false, username: "", passwordSet: false, fromName: "", fromEmail: "", replyTo: "", enabled: false, verifiedAt: "", lastError: "", lastErrorAt: "" }); return "Removed."; });
  };
  const off = busy !== "";
  const e = encodeURIComponent(slug);
  const state = !saved.configured ? "Not set up" : saved.enabled ? "On" : "Off";
  const rail = [
    { id: "es-server", label: "Mail server", meta: saved.host ? `${saved.host}:${saved.port ?? ""}${saved.secure ? " · SSL/TLS" : ""}` : "Not set" },
    { id: "es-sender", label: "Sender", meta: saved.fromEmail || "Not set" },
    { id: "es-use", label: "Use this server", meta: !saved.configured ? "Save the settings first" : saved.enabled ? "Emails go through your server" : saved.verifiedAt ? "Tested — ready to switch on" : "Needs a test email",
      tone: saved.enabled ? { label: "On", bg: "var(--success-soft)", color: "var(--success-ink)" } : saved.lastError ? { label: "Problem", bg: "var(--danger-soft)", color: "var(--danger-ink)" } : { label: state, bg: "var(--canvas)", color: "var(--ink-muted)" } },
  ];
  return (
    <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
      <div className="min-w-0 space-y-5">
        {saved.lastError && (
          <div role="alert" className="flex items-start gap-3 rounded-xl border border-danger bg-danger-soft px-4 py-3.5 text-sm text-danger-ink">
            <AlertTriangle size="1.125rem" className="mt-0.5 shrink-0" aria-hidden="true" />
            <div><div className="font-bold">Your email server had a problem</div><div className="mt-0.5 break-words">{saved.lastError}</div>{saved.lastErrorAt && <div className="mt-1 text-xs opacity-80">{localTime(saved.lastErrorAt).full}</div>}<div className="mt-1 text-xs">Emails that could not be sent are not moved to the default sender. Fix the settings and send a test email.</div></div>
          </div>
        )}

        <Card id="es-server" icon={Server} title="Mail server" desc="Send this conference's emails from your own mail (SMTP) server. If nothing is set here, or it is switched off, emails go through the platform's default sender. Account emails (sign-up, password reset) always use the platform's sender.">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Host" htmlFor="smtp-host" required className="sm:col-span-2"><input id="smtp-host" className={INPUT_CLASS} value={form.host} onChange={(ev) => set("host", ev.target.value)} placeholder="smtp.example.com" autoComplete="off" /></Field>
            <Field label="Port" htmlFor="smtp-port" required><input id="smtp-port" type="number" min={1} max={65535} className={INPUT_CLASS} value={form.port} onChange={(ev) => set("port", Number(ev.target.value))} /></Field>
            <div className="flex items-center justify-between gap-4 self-end rounded-xl border border-line px-4 py-2.5">
              <div><label htmlFor="smtp-secure" className="text-sm font-medium text-ink">Secure connection (SSL/TLS)</label><div className="mt-0.5 text-xs text-ink-faint">On for port 465. Off for 587 (it upgrades by itself).</div></div>
              <Switch id="smtp-secure" checked={form.secure} onChange={(v) => set("secure", v)} label="Secure connection" />
            </div>
            <Field label="Username" htmlFor="smtp-user" required><input id="smtp-user" className={INPUT_CLASS} value={form.username} onChange={(ev) => set("username", ev.target.value)} autoComplete="off" /></Field>
            <Field label="Password" htmlFor="smtp-pass" required={!saved.passwordSet} hint={saved.passwordSet ? "A password is saved. Leave empty to keep it." : "Gmail needs an App Password here, not your normal password."}>
              <input id="smtp-pass" type="password" className={INPUT_CLASS} value={form.password} onChange={(ev) => set("password", ev.target.value)} placeholder={saved.passwordSet ? "•••••••• saved" : ""} autoComplete="new-password" />
            </Field>
          </div>
          {(form.port === 465 && !form.secure) || (form.port === 587 && form.secure) ? <p role="status" className="mt-3 flex items-start gap-1.5 text-xs font-semibold text-warning-ink"><AlertTriangle size="0.8125rem" className="mt-px shrink-0" aria-hidden="true" /> {form.port === 465 ? "Port 465 needs Secure connection (SSL/TLS) on." : "Port 587 needs Secure connection (SSL/TLS) off."}</p> : null}
        </Card>

        <Card id="es-sender" icon={Mail} title="Sender" desc="What your recipients see in their inbox." footer={
          <>
            {saved.configured && <Button variant="ghost" onClick={remove} disabled={off} className="mr-auto">Remove</Button>}
            <Button variant="outline" onClick={test} disabled={off || !complete}>{busy === "test" ? "Sending…" : "Send test email"}</Button>
            <Button onClick={save} disabled={off || !dirty || !complete}>{busy === "save" ? "Saving…" : "Save"}</Button>
          </>
        }>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="From name" htmlFor="smtp-fname"><input id="smtp-fname" className={INPUT_CLASS} value={form.fromName} onChange={(ev) => set("fromName", ev.target.value)} placeholder="Conference secretariat" /></Field>
            <Field label="From email" htmlFor="smtp-from" required hint="Use an address your mail server allows (usually the same as the login)."><input id="smtp-from" type="email" className={INPUT_CLASS} value={form.fromEmail} onChange={(ev) => set("fromEmail", ev.target.value)} placeholder={form.username || "name@example.com"} /></Field>
            <Field label="Reply-to (optional)" htmlFor="smtp-reply" className="sm:col-span-2"><input id="smtp-reply" type="email" className={INPUT_CLASS} value={form.replyTo} onChange={(ev) => set("replyTo", ev.target.value)} /></Field>
          </div>
          {msg && <p role={msg.ok ? "status" : "alert"} className={`mt-4 flex items-start gap-2 text-sm ${msg.ok ? "text-success-ink" : "text-danger-ink"}`}>{msg.ok ? <CheckCircle2 size="1rem" className="mt-0.5 shrink-0" aria-hidden="true" /> : <AlertTriangle size="1rem" className="mt-0.5 shrink-0" aria-hidden="true" />}<span className="break-words">{msg.text}</span></p>}
          <p className="mt-3 text-xs text-ink-faint">The test email goes to your own address.</p>
        </Card>

        <Card id="es-use" icon={Power} title="Use this server" desc="Switch it on only after a test email has arrived.">
          <div className="flex items-center justify-between gap-4 rounded-xl border border-line px-4 py-3.5 max-sm:flex-col max-sm:items-start max-sm:gap-2.5">
            <div>
              <div id="smtp-on-label" className="text-sm font-medium text-ink">Use my server for this conference&apos;s emails</div>
              <div className="mt-0.5 text-xs text-ink-faint">{!saved.configured ? "Save the settings first." : saved.verifiedAt ? `Test email worked ${localTime(saved.verifiedAt).full}.` : "Send a test email that arrives, then you can switch it on."}</div>
            </div>
            <Switch checked={saved.enabled} onChange={toggle} labelledBy="smtp-on-label" disabled={off || dirty || !saved.configured || (!saved.enabled && !saved.verifiedAt)} />
          </div>
          {dirty && saved.configured && <p className="mt-3 text-xs font-semibold text-warning-ink">You have unsaved changes. Save them before switching.</p>}
        </Card>
      </div>
      <SectionsRail sections={rail} links={[
        { label: "Email Templates", desc: "Change what each email says", href: `/chair/${e}/settings/email-templates` },
        { label: "Email Logs", desc: "See what was sent and any problem", href: `/chair/${e}/settings/email-logs` },
      ]} />
    </div>
  );
}

function Card({ id, icon: Icon, title, desc, children, footer }: { id: string; icon: LucideIcon; title: string; desc: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <section id={id} data-tour={id} style={CARD} className="scroll-mt-24 rounded-2xl bg-white p-6">
      <div className="mb-4 flex items-center gap-2.5"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary"><Icon size="0.9375rem" aria-hidden="true" /></span><h3 className="text-sm font-bold text-navy">{title}</h3></div>
      <p className="-mt-1 mb-4 text-xs text-ink-faint">{desc}</p>
      {children}
      {footer && <div className="mt-5 flex flex-wrap items-center justify-end gap-3">{footer}</div>}
    </section>
  );
}
