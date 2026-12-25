"use client";
/* System update notice, two switches for the whole of Smartconferu (signed in or not):
   - The "System is updating" screen: switched on just before an update (a merge to master, a manual redeploy, of the backend or the website). Every
     open screen, and every screen opened later, shows the chai screen until an admin turns it off here, or the time chosen runs out; then every
     screen offers "We're back" and a refresh (never by itself). This console doesn't get the screen, only a strip, so the admin can turn it off.
   - The notice: a message at the top of every screen (this console too), to warn people before an update. It stays until an admin turns it off,
     or until the time chosen under "Hide it by itself". People can hide it for themselves; it comes back when the message is changed.
   Both reach every open screen at once. Without the switch, the app still shows the updating screen by itself if the server can't be reached. */
import { useState } from "react";
import { Info, Megaphone, OctagonAlert, TriangleAlert } from "lucide-react";
import {
  hideSystemNotice,
  loadSystemNotice,
  showSystemNotice,
  startUpdatingScreen,
  stopUpdatingScreen,
  UPDATING_SCREEN_MINUTES,
  type AdminSystemNotice,
  type AdminSystemStatus,
  type AdminUpdatingScreen,
  type SystemNoticeTone,
} from "../services";
import { useData } from "../use-data";
import { Badge, Button, Card, CardTitle, errorText, Failed, fmtDateTime, Loading, PageTitle, Toast } from "./ui";

const MAX = 300;
const SAMPLE = "☕ We'll update the system today at 6:00 PM (about 5 minutes). Please save your work before then.";

type HideAfter = "never" | "1h" | "3h" | "midnight";
const HIDE_OPTIONS: [HideAfter, string][] = [
  ["never", "Never: I'll turn it off myself"],
  ["1h", "After 1 hour"],
  ["3h", "After 3 hours"],
  ["midnight", "Tonight at midnight"],
];
function hideAtOf(choice: HideAfter): string | null {
  const now = new Date();
  if (choice === "1h") return new Date(now.getTime() + 3_600_000).toISOString();
  if (choice === "3h") return new Date(now.getTime() + 3 * 3_600_000).toISOString();
  if (choice === "midnight") {
    const m = new Date(now);
    m.setHours(24, 0, 0, 0);
    return m.toISOString();
  }
  return null;
}

const TONES: { id: SystemNoticeTone; label: string; swatch: string; bg: string; border: string; fg: string }[] = [
  { id: "info", label: "Information", swatch: "#7C3AED", bg: "#F5F3FF", border: "#DDD6FE", fg: "#4C1D95" },
  { id: "warning", label: "Warning", swatch: "#D97706", bg: "#FEF3C7", border: "#FDE68A", fg: "#78350F" },
  { id: "urgent", label: "Urgent", swatch: "#DC2626", bg: "#FEE2E2", border: "#FCA5A5", fg: "#7F1D1D" },
];
const TONE_ICON = { info: Info, warning: TriangleAlert, urgent: OctagonAlert } as const;

type Minutes = (typeof UPDATING_SCREEN_MINUTES)[number];
const MINUTE_LABELS: Record<Minutes, string> = { 15: "15 minutes", 30: "30 minutes", 60: "1 hour" };
const time = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

export function SystemNoticePage() {
  const { data, error, loading, reload, setData } = useData(loadSystemNotice);
  const [toast, setToast] = useState<string | null>(null);
  if (loading && data === undefined) return <Loading />;
  if (error) return <Failed error={error} onRetry={reload} />;
  const status: AdminSystemStatus = data ?? { notice: null, updating: null };
  return (
    <>
      <PageTitle
        title="System update notice"
        icon={Megaphone}
        description="Tell everyone who is using the system about an update: before it, with a message, and during it, with the updating screen."
      />
      <div className="flex flex-col gap-6">
        <UpdatingScreenCard updating={status.updating} onSaved={setData} setToast={setToast} />
        {/* Keyed by the saved message, so the form starts again from what is saved after each change. */}
        <Form key={status.notice?.updatedAt ?? "none"} saved={status.notice} onSaved={setData} setToast={setToast} />
      </div>
      <Toast text={toast} onDone={() => setToast(null)} />
    </>
  );
}

function UpdatingScreenCard({ updating, onSaved, setToast }: { updating: AdminUpdatingScreen | null; onSaved: (s: AdminSystemStatus) => void; setToast: (t: string) => void }) {
  const [minutes, setMinutes] = useState<Minutes>(30);
  const [busy, setBusy] = useState<"on" | "off" | null>(null);
  const on = Boolean(updating);

  const start = async () => {
    setBusy("on");
    try {
      onSaved(await startUpdatingScreen(minutes));
      setToast(on ? `It now turns off by itself in ${MINUTE_LABELS[minutes]}.` : "Everyone now sees the updating screen.");
    } catch (e) {
      setToast(errorText(e));
    } finally {
      setBusy(null);
    }
  };
  const stop = async () => {
    setBusy("off");
    try {
      onSaved(await stopUpdatingScreen());
      setToast("Turned off. Everyone gets “We're back” and can refresh.");
    } catch (e) {
      setToast(errorText(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Card>
      <div className="flex flex-wrap gap-6">
        {/* eslint-disable-next-line @next/next/no-img-element -- the same animated GIF the screen shows; the optimiser adds nothing */}
        <img src="/system-update/chai-update.gif" alt="" width={240} height={157} className="h-auto w-[15rem] shrink-0 rounded-xl object-cover" />
        <div className="min-w-[16.25rem] flex-1">
          <div className="mb-2 flex flex-wrap items-center gap-2.5">
            <h2 className="text-[1.0625rem] font-extrabold" style={{ color: "var(--text)" }}>
              &ldquo;System is updating&rdquo; screen
            </h2>
            {on ? <Badge tone="danger">Showing to everyone</Badge> : <Badge tone="neutral">Off</Badge>}
          </div>
          {on && updating ? (
            <p className="mb-4 text-[0.875rem] leading-[1.3125rem]" style={{ color: "var(--text)" }}>
              On since {time(updating.since)}. It turns off by itself at <strong>{time(updating.until)}</strong> if you don&apos;t turn it off before.
              Turn it off as soon as the update is done: everyone then gets &ldquo;We&apos;re back&rdquo; and a Refresh button.
            </p>
          ) : (
            <p className="mb-4 text-[0.875rem] leading-[1.3125rem]" style={{ color: "var(--text-muted)" }}>
              Switch it on just before you merge to master or redeploy (the backend or the website). Every open screen shows the chai screen at once,
              and people can&apos;t use the system until you turn it off. Nothing on their page is lost and nothing refreshes by itself.
            </p>
          )}
          <div className="flex flex-wrap items-end gap-3">
            <label className="block min-w-[12.5rem]">
              <span className="mb-1.5 block text-[0.8125rem] font-semibold" style={{ color: "var(--text)" }}>
                {on ? "Keep it on for" : "Turn off by itself after"}
              </span>
              <select className="sa-input" value={minutes} onChange={(e) => setMinutes(Number(e.target.value) as Minutes)}>
                {UPDATING_SCREEN_MINUTES.map((m) => <option key={m} value={m}>{MINUTE_LABELS[m]}</option>)}
              </select>
            </label>
            {on ? (
              <>
                <Button onClick={() => void stop()} busy={busy === "off"} disabled={busy !== null}>
                  Update done: turn it off
                </Button>
                <Button tone="neutral" variant="outline" onClick={() => void start()} busy={busy === "on"} disabled={busy !== null}>
                  Change the time
                </Button>
              </>
            ) : (
              <Button tone="danger" onClick={() => void start()} busy={busy === "on"} disabled={busy !== null}>
                Show the updating screen to everyone
              </Button>
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}

function Form({ saved, onSaved, setToast }: { saved: AdminSystemNotice | null; onSaved: (s: AdminSystemStatus) => void; setToast: (t: string) => void }) {
  const [message, setMessage] = useState(saved?.message ?? SAMPLE);
  const [tone, setTone] = useState<SystemNoticeTone>(saved?.tone ?? "warning");
  const [hideAfter, setHideAfter] = useState<HideAfter>("never");
  const [busy, setBusy] = useState<"show" | "hide" | null>(null);
  const on = saved?.active ?? false;
  const t = TONES.find((x) => x.id === tone) ?? TONES[0];
  const ToneIcon = TONE_ICON[tone] ?? Info;
  const text = message.trim();
  const unchanged = on && saved?.message === text && saved.tone === tone && hideAfter === "never" && !saved.hideAt;

  const show = async () => {
    setBusy("show");
    try {
      onSaved(await showSystemNotice({ message: text, tone, hideAt: hideAtOf(hideAfter) }));
      setToast(on ? "Message updated on every screen." : "Now showing to everyone.");
    } catch (e) {
      setToast(errorText(e));
    } finally {
      setBusy(null);
    }
  };
  const hide = async () => {
    setBusy("hide");
    try {
      onSaved(await hideSystemNotice());
      setToast("Turned off for everyone.");
    } catch (e) {
      setToast(errorText(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <Card className="lg:col-span-3">
        <div className="mb-4 flex flex-wrap items-center gap-2.5">
          <h2 className="text-[1.0625rem] font-extrabold" style={{ color: "var(--text)" }}>
            Message at the top of every screen
          </h2>
          {on ? <Badge tone="success">Showing to everyone</Badge> : <Badge tone="neutral">Not showing</Badge>}
        </div>
        <label className="mb-5 block">
          <span className="mb-1.5 block text-[0.8125rem] font-semibold" style={{ color: "var(--text)" }}>
            Message people will see
          </span>
          <textarea className="sa-input resize-none" rows={3} maxLength={MAX} value={message} onChange={(e) => setMessage(e.target.value)} />
          <span className="mt-1 block text-right text-[0.75rem]" style={{ color: "var(--text-muted)" }}>
            {message.length} / {MAX}
          </span>
        </label>

        <fieldset className="mb-5">
          <legend className="mb-1.5 text-[0.8125rem] font-semibold" style={{ color: "var(--text)" }}>
            How it looks
          </legend>
          <div className="flex flex-wrap gap-3">
            {TONES.map((x) => (
              <button
                key={x.id}
                type="button"
                aria-pressed={tone === x.id}
                onClick={() => setTone(x.id)}
                className="flex min-h-12 min-w-[8.75rem] flex-1 cursor-pointer items-center gap-2.5 rounded-xl bg-white px-4 text-[0.8438rem] font-semibold"
                style={{ color: "var(--text)", border: tone === x.id ? "2px solid var(--primary)" : "1px solid var(--border-strong)" }}
              >
                <span className="h-3.5 w-3.5 rounded" style={{ background: x.swatch }} aria-hidden="true" />
                {x.label}
              </button>
            ))}
          </div>
        </fieldset>

        <label className="mb-6 block">
          <span className="mb-1.5 block text-[0.8125rem] font-semibold" style={{ color: "var(--text)" }}>
            Hide it by itself
          </span>
          <select className="sa-input" value={hideAfter} onChange={(e) => setHideAfter(e.target.value as HideAfter)}>
            {HIDE_OPTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          {on && saved?.hideAt && hideAfter === "never" && (
            <span className="mt-1 block text-[0.75rem]" style={{ color: "var(--text-muted)" }}>
              Right now it hides by itself on {fmtDateTime(saved.hideAt)}. Showing it again with &ldquo;Never&rdquo; keeps it until you turn it off.
            </span>
          )}
        </label>

        <div className="flex flex-wrap gap-3">
          <Button onClick={() => void show()} busy={busy === "show"} disabled={!text || busy !== null || unchanged}>
            {on ? "Update message" : "Show to everyone now"}
          </Button>
          {on && (
            <Button tone="neutral" variant="outline" onClick={() => void hide()} busy={busy === "hide"} disabled={busy !== null}>
              Turn off
            </Button>
          )}
        </div>
        {saved && (
          <p className="mt-4 text-[0.7813rem]" style={{ color: "var(--text-muted)" }}>
            Last changed {fmtDateTime(saved.updatedAt)}{saved.updatedByName ? ` by ${saved.updatedByName}` : ""}.
          </p>
        )}
      </Card>

      <Card className="lg:col-span-2">
        <CardTitle title="Preview" />
        <div className="overflow-hidden rounded-xl" style={{ border: "1px solid var(--border)" }}>
          <div className="flex items-start gap-2.5 px-3.5 py-3 text-[0.8125rem] font-semibold leading-[1.1875rem]" style={{ background: t.bg, color: t.fg, borderBottom: `1px solid ${t.border}` }}>
            <ToneIcon size={18} className="mt-px shrink-0" aria-hidden="true" />
            <span className="break-words">{text || "Your message"}</span>
          </div>
          <div className="h-20" style={{ background: "var(--muted)" }} />
        </div>
        <p className="mt-3 text-[0.8125rem] leading-[1.1875rem]" style={{ color: "var(--text-muted)" }}>
          Shows at the top of every screen, for everyone, straight away. People can hide it for themselves; it comes back if you change the message.
        </p>
      </Card>
    </div>
  );
}
