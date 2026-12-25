"use client";
/* Platform settings: switches for the whole of Smartconferu, set by the Super Admin. Every switch starts OFF.
   - Switch account: a person may stay signed in to 2 accounts on one browser and switch between them. Off: one account per browser, as before.
     Turning it off signs out every second (parked) account at once; the account each person is working as stays signed in.
   - Email Server: chairs may send a conference's email through their own mail server (Conference Settings > Email Server). Off: the page is not
     in the chairs' menu or tour and every conference's email goes through the platform's sender; what chairs saved is kept for when it is on again. */
import { useState, type ReactNode } from "react";
import { Server, Settings2 } from "lucide-react";
import { loadPlatformSettings, savePlatformSettings, type AdminPlatformSettings } from "../services";
import { useData } from "../use-data";
import { Badge, Button, Card, errorText, Failed, fmtDateTime, Loading, Modal, PageTitle, Toast } from "./ui";

type SwitchKey = "multiAccountEnabled" | "emailServerEnabled";
const MUTED = { color: "var(--text-muted)" } as const;

function SwitchCard({ title, on, body, onTurnOn, onTurnOff, busy, icon }: { title: string; on: boolean; body: ReactNode; onTurnOn: () => void; onTurnOff: () => void; busy: boolean; icon?: ReactNode }) {
  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-5">
        <div className="min-w-[16.25rem] flex-1">
          <div className="mb-2 flex flex-wrap items-center gap-2.5">
            {icon}
            <h2 className="text-[1.0625rem] font-extrabold" style={{ color: "var(--text)" }}>{title}</h2>
            {on ? <Badge tone="success">On</Badge> : <Badge tone="neutral">Off</Badge>}
          </div>
          {body}
        </div>
        <div className="shrink-0">
          {on ? <Button tone="danger" variant="outline" onClick={onTurnOff}>Turn off</Button> : <Button busy={busy} onClick={onTurnOn}>Turn on</Button>}
        </div>
      </div>
    </Card>
  );
}

export function PlatformSettingsPage() {
  const { data, error, loading, reload, setData } = useData(loadPlatformSettings);
  const [toast, setToast] = useState<string | null>(null);
  const [confirmOff, setConfirmOff] = useState<SwitchKey | null>(null);
  const [busy, setBusy] = useState(false);
  if (loading && data === undefined) return <Loading />;
  if (error) return <Failed error={error} onRetry={reload} />;
  const settings: AdminPlatformSettings = data ?? { multiAccountEnabled: false, emailServerEnabled: false, updatedAt: null, updatedByName: null };

  const save = async (key: SwitchKey, value: boolean) => {
    setBusy(true);
    try {
      setData(await savePlatformSettings({ [key]: value }));
      setConfirmOff(null);
      setToast(
        key === "multiAccountEnabled"
          ? (value ? "Switch account is on. People can now stay signed in to 2 accounts." : "Switch account is off. Every second account was signed out.")
          : (value ? "Email Server is on. Chairs now see it in Conference Settings." : "Email Server is off. Every conference's email now goes through the platform's sender."),
      );
    } catch (e) {
      setToast(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageTitle title="Platform settings" icon={Settings2} description="Switches that apply to everyone on Smartconferu. Every switch starts off." />
      <div className="flex flex-col gap-6">
        <SwitchCard
          title="Switch account" on={settings.multiAccountEnabled} busy={busy}
          onTurnOn={() => void save("multiAccountEnabled", true)} onTurnOff={() => setConfirmOff("multiAccountEnabled")}
          body={(
            <>
              <p className="mb-2 text-[0.875rem] leading-[1.3125rem]" style={MUTED}>
                When on, a person can stay signed in to 2 accounts on one browser (for example a chair account and an author account) and switch between them from the
                account menu. After logging out of one, the login page offers &ldquo;Continue as&hellip;&rdquo; for the other.
              </p>
              <p className="text-[0.875rem] leading-[1.3125rem]" style={MUTED}>
                When off, a browser keeps one account, as before: no Switch, no Add another account, no &ldquo;Continue as&rdquo; list. Turning it off signs out every
                second account that is parked in a browser right now; the account each person is working as stays signed in.
              </p>
            </>
          )}
        />
        <SwitchCard
          title="Email Server" on={settings.emailServerEnabled} busy={busy} icon={<Server size="1.125rem" aria-hidden="true" style={{ color: "var(--primary)" }} />}
          onTurnOn={() => void save("emailServerEnabled", true)} onTurnOff={() => setConfirmOff("emailServerEnabled")}
          body={(
            <>
              <p className="mb-2 text-[0.875rem] leading-[1.3125rem]" style={MUTED}>
                When on, chairs get &ldquo;Email Server&rdquo; in Conference Settings (and in the guided tour) and can send their conference&apos;s emails through their own
                mail server, such as their university or company SMTP.
              </p>
              <p className="text-[0.875rem] leading-[1.3125rem]" style={MUTED}>
                When off, the page is hidden and every conference&apos;s email goes through the platform&apos;s sender, including conferences that had their own server
                switched on. What chairs have saved is kept, and works again when you turn this back on.
              </p>
            </>
          )}
        />
        {settings.updatedAt && (
          <p className="text-[0.75rem]" style={{ color: "var(--text-soft)" }}>
            Last changed {fmtDateTime(settings.updatedAt)}{settings.updatedByName ? ` by ${settings.updatedByName}` : ""}.
          </p>
        )}
      </div>
      {confirmOff === "multiAccountEnabled" && (
        <Modal
          title="Turn off Switch account?"
          subtitle="Everyone who has a second account signed in on a browser is signed out of that second account now."
          onClose={() => setConfirmOff(null)}
          footer={(
            <>
              <Button variant="outline" onClick={() => setConfirmOff(null)}>Keep it on</Button>
              <Button tone="danger" busy={busy} onClick={() => void save("multiAccountEnabled", false)}>Turn off and sign them out</Button>
            </>
          )}
        >
          <p className="text-[0.875rem] leading-[1.3125rem]" style={MUTED}>
            The account each person is working as stays signed in; only the other one ends. They can sign in to it again whenever they like.
          </p>
        </Modal>
      )}
      {confirmOff === "emailServerEnabled" && (
        <Modal
          title="Turn off Email Server?"
          subtitle="The Email Server page disappears for chairs, and every conference's email goes through the platform's sender from now on."
          onClose={() => setConfirmOff(null)}
          footer={(
            <>
              <Button variant="outline" onClick={() => setConfirmOff(null)}>Keep it on</Button>
              <Button tone="danger" busy={busy} onClick={() => void save("emailServerEnabled", false)}>Turn off</Button>
            </>
          )}
        >
          <p className="text-[0.875rem] leading-[1.3125rem]" style={MUTED}>
            Conferences that were sending through their own server switch to the platform&apos;s sender. Their saved settings are not deleted: turn this on again and they work as before.
          </p>
        </Modal>
      )}
      <Toast text={toast} onDone={() => setToast(null)} />
    </>
  );
}
