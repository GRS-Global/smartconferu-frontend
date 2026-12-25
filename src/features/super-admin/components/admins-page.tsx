"use client";
/* Admins: who can open the admin console. Every admin sees the same data; only a main admin (today's admins) can add
   admins, resend or cancel an invitation, and take an admin's access away. An admin is added by email: an existing user
   is made admin (and keeps using the user app), anyone else gets a new admin-only account. Nothing changes for the person
   until they open the emailed link: a new person chooses their password there, which also confirms their email. */
import { useState } from "react";
import { Mail, RotateCcw, ShieldCheck, UserCog, UserMinus, UserPlus, X } from "lucide-react";
import { publicFileUrl } from "@/lib/api-client";
import { useAdmin } from "../session";
import { cancelAdminInvite, inviteAdmin, loadAdminTeam, removeAdmin, resendAdminInvite, type AdminTeam, type AdminTeamMember } from "../services";
import { useData } from "../use-data";
import { Avatar, Badge, Button, Card, CardTitle, errorText, Failed, fmtDate, Loading, Modal, PageTitle, seenLabel, TextField, Toast } from "./ui";

export function AdminsPage() {
  const { me } = useAdmin();
  const { data, error, loading, reload, setData } = useData(loadAdminTeam);
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<AdminTeamMember | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  if (loading && !data) return <Loading />;
  if (error || !data) return <Failed error={error} onRetry={reload} />;
  const { canManage, admins, invites } = data;

  const run = async (key: string, work: () => Promise<AdminTeam>, done: string) => {
    setBusy(key);
    try {
      setData(await work());
      setToast(done);
    } catch (e) {
      setToast(errorText(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <PageTitle
        title="Admins"
        icon={UserCog}
        description="Who can open the admin console. Every admin sees the same data; only a main admin can add admins or take access away."
        actions={
          canManage ? (
            <Button onClick={() => setAdding(true)}>
              <UserPlus size="0.9375rem" aria-hidden="true" />
              Add admin
            </Button>
          ) : undefined
        }
      />

      {!canManage && (
        <div className="mb-5 rounded-xl px-4 py-3 text-[0.8438rem]" style={{ background: "var(--muted)", color: "var(--text-soft)" }}>
          Only a main admin can add admins or take access away. Ask one of the main admins below if someone needs access.
        </div>
      )}

      <Card className="!p-0 mb-6">
        <div className="px-5 pt-5 pb-3">
          <CardTitle title={`${admins.length} admin${admins.length === 1 ? "" : "s"}`} subtitle="Each sign-in to the console asks for a code we email them." />
        </div>
        <table className="sa-table sa-fit">
          <colgroup>
            <col style={{ width: "34%" }} />
            <col style={{ width: "22%" }} />
            <col style={{ width: "16%" }} />
            <col style={{ width: "17%" }} />
            <col style={{ width: "11%" }} />
          </colgroup>
          <thead>
            <tr>
              <th className="!pl-5">Admin</th>
              <th>Access</th>
              <th>Last seen</th>
              <th>Added</th>
              <th aria-label="Actions" />
            </tr>
          </thead>
          <tbody>
            {admins.map((a) => (
              <tr key={a.id} style={a.status === "disabled" ? { opacity: 0.7 } : undefined}>
                <td className="!pl-5">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar name={a.name} photoUrl={publicFileUrl(a.photoPath)} />
                    <div className="min-w-0">
                      <p className="font-semibold flex items-center gap-1.5 truncate" style={{ color: "var(--text)" }}>
                        <span className="truncate">{a.name}</span>
                        {a.id === me.id && <Badge tone="primary">You</Badge>}
                      </p>
                      <p className="text-[0.7813rem] truncate" style={{ color: "var(--text-muted)" }} title={a.email ?? undefined}>
                        {a.email ?? "No email"}
                      </p>
                    </div>
                  </div>
                </td>
                <td>
                  {a.mainAdmin ? <Badge tone="primary" solid>Main admin</Badge> : <Badge tone="neutral">Admin</Badge>}
                  <p className="text-[0.75rem] mt-1" style={{ color: "var(--text-muted)" }}>
                    {[a.alsoUser ? "Also uses the user app" : "Console only", a.status === "disabled" ? "Suspended" : null].filter(Boolean).join(" · ")}
                  </p>
                </td>
                <td className="text-[0.8125rem]" style={{ color: a.lastSignInAt ? "var(--text-soft)" : "var(--text-faint)" }}>
                  {seenLabel(a.lastSignInAt)}
                </td>
                <td className="text-[0.8125rem]">
                  {a.adminSince ? (
                    <>
                      <span style={{ color: "var(--text)" }}>{fmtDate(a.adminSince)}</span>
                      {a.addedBy && <span className="block text-[0.75rem] truncate" style={{ color: "var(--text-muted)" }}>by {a.addedBy}</span>}
                    </>
                  ) : (
                    <span style={{ color: "var(--text-muted)" }}>From the start</span>
                  )}
                </td>
                <td className="!pr-5 text-right">
                  {canManage && !a.mainAdmin && a.id !== me.id && (
                    <Button tone="neutral" variant="outline" className="!px-3 !py-1.5 !text-[0.7813rem] hover:!text-[var(--danger)] hover:!border-[var(--danger)]" onClick={() => setRemoving(a)} title={`Take ${a.name}'s admin access away`}>
                      <UserMinus size="0.875rem" aria-hidden="true" />
                      Remove
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Card className="!p-0">
        <div className="px-5 pt-5 pb-3">
          <CardTitle title="Invitations waiting" subtitle="They become admins when they open the emailed link. Links expire after 7 days." />
        </div>
        {invites.length === 0 ? (
          <p className="px-5 pb-5 text-[0.8438rem]" style={{ color: "var(--text-muted)" }}>
            No invitations waiting.
          </p>
        ) : (
          <table className="sa-table sa-fit">
            <colgroup>
              <col style={{ width: "34%" }} />
              <col style={{ width: "22%" }} />
              <col style={{ width: "22%" }} />
              <col style={{ width: "22%" }} />
            </colgroup>
            <thead>
              <tr>
                <th className="!pl-5">Invited</th>
                <th>Account</th>
                <th>Sent</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {invites.map((i) => (
                <tr key={i.id}>
                  <td className="!pl-5">
                    <p className="font-semibold truncate" style={{ color: "var(--text)" }}>{i.name}</p>
                    <p className="text-[0.7813rem] truncate" style={{ color: "var(--text-muted)" }} title={i.email}>{i.email}</p>
                  </td>
                  <td>
                    <Badge tone={i.existingUser ? "accent" : "neutral"}>{i.existingUser ? "Existing user" : "New account"}</Badge>
                  </td>
                  <td className="text-[0.8125rem]">
                    <span style={{ color: "var(--text)" }}>{fmtDate(i.sentAt)}</span>
                    <span className="block text-[0.75rem] truncate" style={{ color: i.expired ? "var(--danger-ink)" : "var(--text-muted)" }}>
                      {i.expired ? "Link expired" : `${i.invitedBy ? `By ${i.invitedBy} · ` : ""}expires ${fmtDate(i.expiresAt)}`}
                    </span>
                  </td>
                  <td className="!pr-5 text-right">
                    {canManage && (
                      <div className="inline-flex flex-wrap justify-end gap-2">
                        <Button variant="soft" className="!px-3 !py-1.5 !text-[0.7813rem]" busy={busy === `r-${i.id}`} onClick={() => void run(`r-${i.id}`, () => resendAdminInvite(i.id), `Invitation sent again to ${i.email}`)}>
                          <RotateCcw size="0.875rem" aria-hidden="true" />
                          Resend
                        </Button>
                        <Button tone="neutral" variant="outline" className="!px-3 !py-1.5 !text-[0.7813rem]" busy={busy === `c-${i.id}`} onClick={() => void run(`c-${i.id}`, () => cancelAdminInvite(i.id), `Invitation to ${i.email} cancelled`)}>
                          <X size="0.875rem" aria-hidden="true" />
                          Cancel
                        </Button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      {adding && (
        <AddAdminDialog
          onClose={() => setAdding(false)}
          onDone={(team, email) => {
            setData(team);
            setAdding(false);
            setToast(`Invitation sent to ${email}`);
          }}
        />
      )}
      {removing && (
        <Modal
          title={`Remove ${removing.name} as admin?`}
          onClose={() => setRemoving(null)}
          footer={
            <div className="flex justify-end gap-2">
              <Button tone="neutral" variant="soft" onClick={() => setRemoving(null)}>
                Keep
              </Button>
              <Button
                tone="danger"
                busy={busy === "remove"}
                onClick={() =>
                  void run("remove", () => removeAdmin(removing.id), `${removing.name} is no longer an admin`).then(() => setRemoving(null))
                }
              >
                <UserMinus size="0.9375rem" aria-hidden="true" />
                Remove admin access
              </Button>
            </div>
          }
        >
          <p className="text-[0.8438rem]" style={{ color: "var(--text-soft)" }}>
            They can no longer open the admin console, and they are signed out everywhere. We email them to say so.{" "}
            {removing.alsoUser ? "Their Smartconferu account stays, with their conferences and papers." : "Their account stays, without admin access."}
          </p>
        </Modal>
      )}
      <Toast text={toast} onDone={() => setToast(null)} />
    </>
  );
}

function AddAdminDialog({ onClose, onDone }: { onClose: () => void; onDone: (team: AdminTeam, email: string) => void }) {
  const [email, setEmail] = useState("");
  const [first, setFirst] = useState("");
  const [last, setLast] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const send = async () => {
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError("Enter a valid email address.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      onDone(await inviteAdmin({ email: email.trim(), firstName: first.trim() || undefined, lastName: last.trim() || undefined }), email.trim());
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      title="Add an admin"
      subtitle="They get an email with a link. They become an admin when they open it."
      onClose={onClose}
      footer={
        <div className="flex justify-end gap-2">
          <Button tone="neutral" variant="soft" onClick={onClose}>
            Cancel
          </Button>
          <Button busy={busy} onClick={() => void send()}>
            <Mail size="0.9375rem" aria-hidden="true" />
            Send invitation
          </Button>
        </div>
      }
    >
      <div className="grid gap-3">
        <TextField label="Email" type="email" value={email} onChange={(v) => { setEmail(v); setError(""); }} placeholder="name@example.org" required />
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField label="First name" value={first} onChange={setFirst} />
          <TextField label="Last name" value={last} onChange={setLast} />
        </div>
      </div>
      <ul className="mt-4 grid gap-2 text-[0.8125rem]" style={{ color: "var(--text-soft)" }}>
        <li className="flex gap-2">
          <ShieldCheck size="1rem" className="shrink-0 mt-px" style={{ color: "var(--primary)" }} aria-hidden="true" />
          <span>
            <b>Already on Smartconferu?</b> Their account is made admin and keeps its name, conferences and papers. They sign in to the console with their usual password.
          </span>
        </li>
        <li className="flex gap-2">
          <UserPlus size="1rem" className="shrink-0 mt-px" style={{ color: "var(--primary)" }} aria-hidden="true" />
          <span>
            <b>New to Smartconferu?</b> Enter their name. They choose their password from the link, and that also confirms their email.
          </span>
        </li>
        <li className="flex gap-2">
          <UserCog size="1rem" className="shrink-0 mt-px" style={{ color: "var(--text-faint)" }} aria-hidden="true" />
          <span>Admins you add see the same data as you, but can&apos;t add or remove admins.</span>
        </li>
      </ul>
      {error && (
        <p role="alert" className="mt-3 text-[0.8125rem] font-semibold" style={{ color: "var(--danger-ink)" }}>
          {error}
        </p>
      )}
    </Modal>
  );
}
