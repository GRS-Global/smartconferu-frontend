"use client";
/* My admin account, inside the console: the admin's name and picture, password, two-step verification and the devices signed in to this account.
   An admin account is not an author's profile, so nothing here asks for an affiliation, a city or the other author details, and nothing
   opens the user app. */
import { KeyRound, Laptop, Monitor, ShieldCheck, Smartphone, UserRound } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { initialsOf } from "@/features/profile/components/profile-avatar";
import { PhotoField, type PhotoValue } from "@/features/profile/components/photo-field";
import { api, del, get, patch, post } from "../api";
import type { Me } from "../services";
import { useAdmin } from "../session";
import { Avatar, Badge, Button, Card, CardTitle, deviceOf, errorText, fmtDateTime, PageTitle, TextField, Toast } from "./ui";

interface DeviceSession { id: string; current: boolean; signedInAt: string; lastActiveAt: string; userAgent: string | null; ipAddress: string | null }
interface MfaStatus { enabled: boolean; recoveryCodesLeft: number; required: boolean }

export function AccountPage() {
  const { me, name, photoUrl, setMe, signOutEverywhere } = useAdmin();
  const [toast, setToast] = useState<string | null>(null);
  return (
    <>
      <PageTitle title="My admin account" icon={UserRound} description="Your name, picture, password and sign-in security for the admin console." />
      <Card className="mb-5 flex flex-wrap items-center gap-4">
        <Avatar name={name} photoUrl={photoUrl} size={56} />
        <div className="min-w-0 flex-1">
          <p className="text-[1.125rem] font-bold" style={{ color: "var(--text)" }}>{name}</p>
          <p className="text-[0.8438rem]" style={{ color: "var(--text-muted)" }}>{me.email}</p>
        </div>
        <Badge tone="primary" solid>Super admin</Badge>
      </Card>
      <div className="grid gap-5 *:min-w-0 lg:grid-cols-2">
        <NameCard me={me} photoUrl={photoUrl} onSaved={(m, what) => { setMe(m); setToast(what); }} />
        <PasswordCard onSaved={() => setToast("Password changed. Your other devices are signed out.")} />
        <TwoStepCard />
        <DevicesCard onSignOutAll={() => void signOutEverywhere()} onToast={setToast} />
      </div>
      <Toast text={toast} onDone={() => setToast(null)} />
    </>
  );
}

/** Uploads a cropped picture to the admin's own folder and returns its path. */
async function uploadPhoto(photo: Blob): Promise<string> {
  const form = new FormData();
  form.append("file", photo, "photo");
  return (await api<{ path: string }>("/files?purpose=profile_photo", { method: "POST", body: form })).path;
}

function NameCard({ me, photoUrl, onSaved }: { me: Me; photoUrl: string; onSaved: (m: Me, what: string) => void }) {
  const [first, setFirst] = useState(me.firstName ?? "");
  const [last, setLast] = useState(me.lastName ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const changed = first.trim() !== (me.firstName ?? "") || last.trim() !== (me.lastName ?? "");
  const save = async () => {
    if (!first.trim()) { setError("Enter your first name."); return; }
    setBusy(true);
    setError("");
    try {
      const saved = await patch<Me>("/me", { firstName: first.trim(), lastName: last.trim() });
      onSaved({ ...me, firstName: saved.firstName ?? first.trim(), lastName: saved.lastName ?? last.trim() }, "Your name is saved");
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  // The picture is saved as soon as it is cropped or removed; the name has its own Save button.
  const [photoBusy, setPhotoBusy] = useState(false);
  const photo: PhotoValue = photoUrl ? { kind: "stored", url: photoUrl, name: "" } : { kind: "none" };
  const changePhoto = async (v: PhotoValue) => {
    if (v.kind === "stored") return;
    setPhotoBusy(true);
    setError("");
    try {
      const photoPath = v.kind === "new" ? await uploadPhoto(v.blob) : null;
      const saved = await patch<Me>("/me", { photoPath });
      onSaved({ ...me, photoPath: saved.photoPath ?? photoPath }, photoPath ? "Your picture is saved" : "Your picture is removed");
    } catch (e) {
      setError(errorText(e));
    } finally {
      setPhotoBusy(false);
    }
  };
  return (
    <Card>
      <CardTitle title="Your name and picture" subtitle="Shown in the console and in the activity log." />
      <div className="mb-4" aria-busy={photoBusy} style={{ opacity: photoBusy ? 0.6 : 1, pointerEvents: photoBusy ? "none" : undefined }}>
        <PhotoField value={photo} onChange={(v) => void changePhoto(v)} initials={initialsOf(me.firstName ?? "", me.lastName ?? "", me.email ?? "")} />
        {photoBusy && <p className="mt-1 text-[0.75rem]" style={{ color: "var(--text-muted)" }}>Saving your picture…</p>}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField label="First name" value={first} onChange={setFirst} required />
        <TextField label="Last name" value={last} onChange={setLast} />
      </div>
      <p className="mt-3 text-[0.7813rem]" style={{ color: "var(--text-muted)" }}>Email: <b style={{ color: "var(--text-soft)" }}>{me.email}</b> (the address you sign in with).</p>
      {error && <p role="alert" className="mt-2 text-[0.8125rem] font-semibold" style={{ color: "var(--danger-ink)" }}>{error}</p>}
      <div className="mt-4 flex justify-end"><Button busy={busy} disabled={!changed} onClick={() => void save()}>Save name</Button></div>
    </Card>
  );
}

function PasswordCard({ onSaved }: { onSaved: () => void }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const save = async () => {
    if (next.length < 8) { setError("Use at least 8 characters for the new password."); return; }
    if (next !== again) { setError("The two new passwords are not the same."); return; }
    setBusy(true);
    setError("");
    try {
      await post("/auth/password/change", { currentPassword: current || undefined, newPassword: next });
      setCurrent(""); setNext(""); setAgain("");
      onSaved();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card>
      <CardTitle title="Password" subtitle="Changing it signs out your other devices." />
      <div className="grid gap-3">
        <TextField label="Current password" type="password" value={current} onChange={setCurrent} />
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField label="New password" type="password" value={next} onChange={setNext} hint="At least 8 characters." />
          <TextField label="New password again" type="password" value={again} onChange={setAgain} />
        </div>
      </div>
      {error && <p role="alert" className="mt-2 text-[0.8125rem] font-semibold" style={{ color: "var(--danger-ink)" }}>{error}</p>}
      <div className="mt-4 flex justify-end"><Button busy={busy} disabled={!next || !again} onClick={() => void save()}><KeyRound size="0.9375rem" aria-hidden="true" />Change password</Button></div>
    </Card>
  );
}

function TwoStepCard() {
  const [mfa, setMfa] = useState<MfaStatus | null>(null);
  const [error, setError] = useState("");
  const [code, setCode] = useState("");
  const [codes, setCodes] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { get<MfaStatus>("/auth/mfa").then(setMfa).catch((e: unknown) => setError(errorText(e))); }, []);
  const renew = async () => {
    setBusy(true);
    setError("");
    try {
      const r = await post<{ recoveryCodes: string[] }>("/auth/mfa/recovery-codes", { code: code.trim() });
      setCodes(r.recoveryCodes);
      setCode("");
      setMfa((m) => (m ? { ...m, recoveryCodesLeft: r.recoveryCodes.length } : m));
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card>
      <CardTitle title="Two-step verification" subtitle="Every admin sign-in asks for a code as well as the password." />
      {!mfa ? (
        <p className="text-[0.8438rem]" style={{ color: "var(--text-muted)" }}>{error || "Checking…"}</p>
      ) : (
        <>
          <div className="flex items-center gap-3 rounded-xl p-3" style={{ background: mfa.enabled ? "var(--success-soft)" : "var(--warning-soft)" }}>
            <ShieldCheck size="1.25rem" aria-hidden="true" style={{ color: mfa.enabled ? "var(--success)" : "var(--warning)" }} />
            <div className="text-[0.8438rem]">
              <p className="font-semibold" style={{ color: "var(--text)" }}>{mfa.enabled ? "On, with an authenticator app" : "Codes by email"}</p>
              <p style={{ color: "var(--text-muted)" }}>{mfa.enabled ? `${mfa.recoveryCodesLeft} recovery code${mfa.recoveryCodesLeft === 1 ? "" : "s"} left for when you don't have your phone.` : "A code is emailed to you at each sign-in."}</p>
            </div>
          </div>
          {mfa.enabled && !codes && (
            <div className="mt-4">
              <p className="mb-2 text-[0.8125rem] font-semibold" style={{ color: "var(--text-soft)" }}>New recovery codes</p>
              <div className="flex flex-wrap items-end gap-2">
                <div className="flex-1 min-w-[11.25rem]"><TextField label="A code from your authenticator app" value={code} onChange={setCode} placeholder="123456" /></div>
                <Button variant="soft" busy={busy} disabled={code.trim().length < 6} onClick={() => void renew()}>Make new codes</Button>
              </div>
              <p className="mt-1.5 text-[0.75rem]" style={{ color: "var(--text-muted)" }}>The old codes stop working.</p>
            </div>
          )}
          {codes && (
            <div className="mt-4 rounded-xl p-3" style={{ border: "1px dashed var(--border-strong)" }}>
              <p className="text-[0.8125rem] font-semibold mb-2" style={{ color: "var(--text)" }}>Keep these somewhere safe. Each works once, and they are shown only now.</p>
              <ul className="grid grid-cols-2 gap-1.5 font-mono text-[0.8438rem]" style={{ color: "var(--text)" }}>{codes.map((c) => <li key={c}>{c}</li>)}</ul>
            </div>
          )}
          {error && <p role="alert" className="mt-2 text-[0.8125rem] font-semibold" style={{ color: "var(--danger-ink)" }}>{error}</p>}
        </>
      )}
    </Card>
  );
}

function DevicesCard({ onSignOutAll, onToast }: { onSignOutAll: () => void; onToast: (t: string) => void }) {
  const [list, setList] = useState<DeviceSession[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const load = useCallback(() => { get<DeviceSession[]>("/auth/sessions").then(setList).catch((e: unknown) => setError(errorText(e))); }, []);
  useEffect(load, [load]);
  const signOut = async (s: DeviceSession) => {
    setBusy(s.id);
    try {
      await del(`/auth/sessions/${s.id}`);
      setList((l) => l?.filter((x) => x.id !== s.id) ?? l);
      onToast(`${deviceOf(s.userAgent).label} is signed out`);
    } catch (e) {
      onToast(errorText(e));
    } finally {
      setBusy(null);
    }
  };
  return (
    <Card>
      <CardTitle title="Signed-in devices" subtitle="Where this admin account is signed in now." right={list && list.length > 1 ? <Button variant="outline" tone="danger" onClick={onSignOutAll}>Sign out everywhere</Button> : undefined} />
      {!list ? (
        <p className="text-[0.8438rem]" style={{ color: "var(--text-muted)" }}>{error || "Loading…"}</p>
      ) : (
        <ul className="flex flex-col">
          {list.map((s) => {
            const d = deviceOf(s.userAgent);
            const DeviceIcon = d.phone ? Smartphone : /Mac|Windows|Linux/.test(d.label) ? Laptop : Monitor;
            return (
              <li key={s.id} className="flex items-center gap-3 py-3" style={{ borderTop: "1px solid var(--border)" }}>
                <span className="flex h-9 w-9 items-center justify-center rounded-lg" style={{ background: "var(--muted)", color: "var(--text-soft)" }}><DeviceIcon size={17} aria-hidden="true" /></span>
                <span className="min-w-0 flex-1 text-[0.8125rem]">
                  <span className="flex items-center gap-2 font-semibold" style={{ color: "var(--text)" }}>{d.label}{s.current && <Badge tone="success">This device</Badge>}</span>
                  <span className="block" style={{ color: "var(--text-muted)" }}>{[s.ipAddress, `active ${fmtDateTime(s.lastActiveAt)}`].filter(Boolean).join(" · ")}</span>
                </span>
                {!s.current && <Button variant="soft" tone="neutral" busy={busy === s.id} onClick={() => void signOut(s)}>Sign out</Button>}
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
