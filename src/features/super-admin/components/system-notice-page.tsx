"use client";
/* System update notice: a message at the top of every screen of Smartconferu (signed in or not, this console too), to warn people before an
   update. It shows only when an admin turns it on here, and every open screen gets it at once; it stays until an admin turns it off, or until the
   time chosen under "Hide it by itself". People can hide it for themselves; it comes back when the message is changed.
   The "System is updating" screen during the restart itself needs nothing here: every screen shows it by itself when the server restarts. */
import { useState } from "react";
import { Info, Megaphone, TriangleAlert } from "lucide-react";
import { hideSystemNotice, loadSystemNotice, showSystemNotice, type AdminSystemNotice, type SystemNoticeTone } from "../services";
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
];

export function SystemNoticePage() {
  const { data, error, loading, reload, setData } = useData(loadSystemNotice);
  const [toast, setToast] = useState<string | null>(null);
  if (loading && data === undefined) return <Loading />;
  if (error) return <Failed error={error} onRetry={reload} />;
  return (
    <>
      {/* Keyed by the saved message, so the form starts again from what is saved after each change. */}
      <Form key={data?.updatedAt ?? "none"} saved={data ?? null} onSaved={(n) => setData(n)} setToast={setToast} />
      <Toast text={toast} onDone={() => setToast(null)} />
    </>
  );
}

function Form({ saved, onSaved, setToast }: { saved: AdminSystemNotice | null; onSaved: (n: AdminSystemNotice | null) => void; setToast: (t: string) => void }) {
  const [message, setMessage] = useState(saved?.message ?? SAMPLE);
  const [tone, setTone] = useState<SystemNoticeTone>(saved?.tone ?? "warning");
  const [hideAfter, setHideAfter] = useState<HideAfter>("never");
  const [busy, setBusy] = useState<"show" | "hide" | null>(null);
  const on = saved?.active ?? false;
  const t = TONES.find((x) => x.id === tone)!;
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
    <>
      <PageTitle
        title="System update notice"
        icon={Megaphone}
        description="Warn everyone who is using the system before you put out an update."
        actions={on ? <Badge tone="success">Showing to everyone</Badge> : <Badge tone="neutral">Not showing</Badge>}
      />

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <label className="mb-5 block">
            <span className="mb-1.5 block text-[13px] font-semibold" style={{ color: "var(--text)" }}>
              Message people will see
            </span>
            <textarea className="sa-input resize-none" rows={3} maxLength={MAX} value={message} onChange={(e) => setMessage(e.target.value)} />
            <span className="mt-1 block text-right text-[12px]" style={{ color: "var(--text-muted)" }}>
              {message.length} / {MAX}
            </span>
          </label>

          <fieldset className="mb-5">
            <legend className="mb-1.5 text-[13px] font-semibold" style={{ color: "var(--text)" }}>
              How it looks
            </legend>
            <div className="flex flex-wrap gap-3">
              {TONES.map((x) => (
                <button
                  key={x.id}
                  type="button"
                  aria-pressed={tone === x.id}
                  onClick={() => setTone(x.id)}
                  className="flex min-h-12 min-w-[160px] flex-1 cursor-pointer items-center gap-2.5 rounded-xl bg-white px-4 text-[13.5px] font-semibold"
                  style={{ color: "var(--text)", border: tone === x.id ? "2px solid var(--primary)" : "1px solid var(--border-strong)" }}
                >
                  <span className="h-3.5 w-3.5 rounded" style={{ background: x.swatch }} aria-hidden="true" />
                  {x.label}
                </button>
              ))}
            </div>
          </fieldset>

          <label className="mb-6 block">
            <span className="mb-1.5 block text-[13px] font-semibold" style={{ color: "var(--text)" }}>
              Hide it by itself
            </span>
            <select className="sa-input" value={hideAfter} onChange={(e) => setHideAfter(e.target.value as HideAfter)}>
              {HIDE_OPTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            {on && saved?.hideAt && hideAfter === "never" && (
              <span className="mt-1 block text-[12px]" style={{ color: "var(--text-muted)" }}>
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
            <p className="mt-4 text-[12.5px]" style={{ color: "var(--text-muted)" }}>
              Last changed {fmtDateTime(saved.updatedAt)}{saved.updatedByName ? ` by ${saved.updatedByName}` : ""}.
            </p>
          )}
        </Card>

        <div className="flex flex-col gap-6 lg:col-span-2">
          <Card>
            <CardTitle title="Preview" />
            <div className="overflow-hidden rounded-xl" style={{ border: "1px solid var(--border)" }}>
              <div className="flex items-start gap-2.5 px-3.5 py-3 text-[13px] font-semibold leading-[19px]" style={{ background: t.bg, color: t.fg, borderBottom: `1px solid ${t.border}` }}>
                {tone === "warning" ? <TriangleAlert size={18} className="mt-px shrink-0" aria-hidden="true" /> : <Info size={18} className="mt-px shrink-0" aria-hidden="true" />}
                <span className="break-words">{text || "Your message"}</span>
              </div>
              <div className="h-20" style={{ background: "var(--muted)" }} />
            </div>
            <p className="mt-3 text-[13px] leading-[19px]" style={{ color: "var(--text-muted)" }}>
              Shows at the top of every screen, for everyone, straight away. People can hide it for themselves; it comes back if you change the message.
            </p>
          </Card>

          <div className="rounded-2xl p-6" style={{ background: "var(--primary-soft)", border: "1px solid var(--primary-soft-border)", color: "#4C1D95" }}>
            <h3 className="mb-2 text-[16px] font-extrabold">During the update itself</h3>
            <p className="text-[14px] leading-[21px]">
              Nothing to do here. When the server restarts, every open screen shows the chai screen by itself and carries on when the server is back.
              That happens for every update, also a manual redeploy.
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
