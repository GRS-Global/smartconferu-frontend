"use client";

import { Check, ImagePlus, Plus, Star } from "lucide-react";
import { useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { INPUT_CLASS } from "@/components/ui/field";
import type { StudioTabApi } from "@/features/certificates/studio/profile";
import { assetImageUrl } from "@/features/certificates/studio/images";
import { checkAssetFile, getAssetService, type AssetRecord } from "@/services/assets";
import { registrations } from "@/services/registrations";
import type { ReceiptSignature, RegistrationSettings } from "@/types/registration";
import { NewSignatureDialog } from "./signature-picker";

/* The receipt studio's own tabs (shown in the design studio's tool rail):
   - Signature: the conference's receipt signatures. Add one (upload or draw), pick the one receipts print (the conference's default:
     saved at once, so the studio, the previews and the PDFs agree) and put the signature on the page. A payment whose chair picked
     another signature in its payment window prints that one instead.
   - Organiser: the organiser's name and logo printed on every receipt (the same as Registration Settings › Organiser). */

const H = "text-[0.6563rem] font-bold tracking-wider text-ink-faint";

export function SignatureTab({ slug, api, signatures, onSignatures }: {
  slug: string;
  api: StudioTabApi;
  signatures: ReceiptSignature[];
  onSignatures: (list: ReceiptSignature[]) => void;
}) {
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const placed = api.hasPicture("slot:signature");
  const makeDefault = async (id: string) => {
    setBusy(true);
    setError("");
    try { onSignatures(await registrations.defaultSignature(slug, id)); } catch (e) { setError(e instanceof Error ? e.message : "Couldn't change the default."); } finally { setBusy(false); }
  };

  return (
    <>
      <section className="space-y-2">
        <h2 className={H}>ON THE PAGE</h2>
        <p className="text-[0.7188rem] leading-relaxed text-ink-soft">The signature is a picture slot: each receipt prints the signature chosen for its payment (or the default one). Move and resize it like any picture.</p>
        <Button size="sm" variant={placed ? "outline" : "primary"} className="w-full" onClick={() => { void api.addPicture("slot:signature", "Signature"); }}>
          <Plus size="0.875rem" aria-hidden="true" />{placed ? "Add another signature slot" : "Put the signature on the page"}
        </Button>
      </section>

      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className={H}>SIGNATURE ON RECEIPTS</h2>
          <button type="button" onClick={() => setAdding(true)} className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline"><Plus size="0.8125rem" aria-hidden="true" />New</button>
        </div>
        {signatures.length === 0 ? (
          <div className="rounded-xl border border-dashed border-line-strong bg-canvas p-4 text-center">
            <p className="text-xs font-semibold text-navy">No signature yet</p>
            <p className="mb-2.5 mt-0.5 text-[0.6875rem] text-ink-muted">Upload or draw one. It is kept for every payment.</p>
            <Button size="sm" onClick={() => setAdding(true)}><Plus size="0.8125rem" aria-hidden="true" />Add signature</Button>
          </div>
        ) : (
          <div className="space-y-2">
            {signatures.map((s) => {
              const shown = s.isDefault;
              return (
                <div key={s.id} className={`rounded-xl border-[1.5px] p-2 ${shown ? "border-primary bg-primary-soft" : "border-line bg-white"}`}>
                  <button type="button" disabled={busy || shown} onClick={() => { void makeDefault(s.id); }} aria-pressed={shown} title={shown ? "Receipts print this signature" : "Print this signature on receipts"} className="flex w-full items-center gap-2.5 text-left disabled:cursor-default">
                    <span className="flex h-10 w-16 shrink-0 items-center justify-center rounded-md border border-line bg-white">
                      {/* eslint-disable-next-line @next/next/no-img-element -- a receipt signature, read by its id */}
                      <img src={s.imageUrl} alt="" className="max-h-8 max-w-[3.5rem] object-contain" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-bold text-navy">{s.name}</span>
                      <span className="block truncate text-[0.6563rem] text-ink-muted">{s.designation || "—"}</span>
                    </span>
                    {shown && <Check size="0.875rem" aria-hidden="true" className="shrink-0 text-primary" />}
                  </button>
                  <div className="mt-1.5 border-t border-line pt-1.5 text-[0.6563rem]">
                    {shown
                      ? <span className="inline-flex items-center gap-1 font-bold text-success-ink"><Star size="0.6875rem" aria-hidden="true" />Printed on receipts</span>
                      : <span className="text-ink-faint">{busy ? "Switching…" : "Click to print this one"}</span>}
                  </div>
                </div>
              );
            })}
          </div>
        )}
        <p className="text-[0.6875rem] leading-relaxed text-ink-faint">Saved at once for the whole conference. To give one payment a different signature, pick it in that payment&apos;s window. These are the receipts&apos; signatures, not the certificates&apos;.</p>
        {error && <p role="alert" className="text-xs font-semibold text-danger-ink">{error}</p>}
      </section>

      {adding && (
        <NewSignatureDialog slug={slug} onClose={() => setAdding(false)}
          onAdded={(created) => { setAdding(false); onSignatures([...signatures, created]); void makeDefault(created.id); }} />
      )}
    </>
  );
}

export function OrganiserTab({ slug, dbId, api, settings, pictures, onSettings, onPicture }: {
  slug: string;
  dbId: string;
  api: StudioTabApi;
  settings: RegistrationSettings;
  pictures: AssetRecord[];
  onSettings: (s: RegistrationSettings) => void;
  onPicture: (p: AssetRecord) => void;
}) {
  const uid = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(settings.organiserName ?? "");
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  const save = async (patch: { organiserName?: string | null; organiserLogoId?: string | null }) => {
    setBusy(true);
    setError("");
    setSaved(false);
    try {
      onSettings(await registrations.saveSettings(slug, {
        organiserName: patch.organiserName !== undefined ? patch.organiserName : settings.organiserName,
        organiserLogoId: patch.organiserLogoId !== undefined ? patch.organiserLogoId : settings.organiserLogoId,
        participationFormOpen: settings.participationFormOpen,
        taxRegistrationNo: settings.taxRegistrationNo,
      }));
      setSaved(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save the organiser.");
    } finally {
      setBusy(false);
    }
  };
  const upload = async (file: File) => {
    const problem = checkAssetFile(file);
    if (problem) { setError(problem); return; }
    setBusy(true);
    setError("");
    try {
      const picture = await (await getAssetService()).create(dbId, { file, name: file.name.replace(/\.[^.]+$/, "") });
      onPicture(picture);
      await save({ organiserLogoId: picture.id });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't upload the logo.");
      setBusy(false);
    }
  };
  const nameChanged = (name.trim() || null) !== settings.organiserName;

  return (
    <>
      <section className="space-y-2">
        <h2 className={H}>ORGANISER NAME</h2>
        <input id={`${uid}-n`} aria-label="Organiser name" value={name} maxLength={200} onChange={(e) => { setName(e.target.value); setSaved(false); }} placeholder="e.g. G R Scholastic LLP" className={INPUT_CLASS} />
        <div className="flex items-center justify-between gap-2">
          <span className="text-[0.6875rem] text-ink-faint">{saved && !nameChanged ? "Saved for every receipt." : "Printed where the design uses {{organiserName}}."}</span>
          <Button size="sm" disabled={busy || !nameChanged} onClick={() => { void save({ organiserName: name.trim() || null }); }}>{busy ? "Saving…" : "Save"}</Button>
        </div>
      </section>

      <section className="space-y-2">
        <h2 className={H}>ORGANISER LOGO</h2>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" aria-pressed={!settings.organiserLogoId} disabled={busy} onClick={() => { void save({ organiserLogoId: null }); }}
            className={`flex h-16 items-center justify-center rounded-lg border-2 text-[0.6875rem] font-semibold ${!settings.organiserLogoId ? "border-primary text-primary" : "border-line text-ink-muted"}`}>No logo</button>
          {pictures.map((p) => (
            <button key={p.id} type="button" aria-pressed={settings.organiserLogoId === p.id} title={p.name} disabled={busy} onClick={() => { void save({ organiserLogoId: p.id }); }}
              className={`flex h-16 items-center justify-center rounded-lg border-2 bg-white p-1.5 ${settings.organiserLogoId === p.id ? "border-primary" : "border-line hover:border-line-strong"}`}>
              {/* eslint-disable-next-line @next/next/no-img-element -- a picture of the conference's library */}
              <img src={assetImageUrl(p.id)} alt={p.name} className="max-h-full max-w-full object-contain" />
            </button>
          ))}
          <button type="button" disabled={busy} onClick={() => fileInput.current?.click()} className="flex h-16 flex-col items-center justify-center gap-0.5 rounded-lg border-2 border-dashed border-line text-[0.6875rem] font-semibold text-ink-muted hover:border-primary hover:text-primary">
            <ImagePlus size="0.9375rem" aria-hidden="true" />Upload
          </button>
        </div>
        <input ref={fileInput} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void upload(f); }} />
        <Button size="sm" variant="outline" className="w-full" onClick={() => { void api.addPicture("slot:organiserLogo", "Organiser logo"); }}><Plus size="0.875rem" aria-hidden="true" />Put the logo on the page</Button>
      </section>
      {error && <p role="alert" className="text-xs font-semibold text-danger-ink">{error}</p>}
    </>
  );
}
