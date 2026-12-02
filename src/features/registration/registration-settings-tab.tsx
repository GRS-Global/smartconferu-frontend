"use client";

import { Check, ImagePlus } from "lucide-react";
import { useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, INPUT_CLASS } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { assetImageUrl } from "@/features/certificates/studio/images";
import { checkAssetFile, getAssetService, type AssetRecord } from "@/services/assets";
import { registrations } from "@/services/registrations";
import type { ReceiptDesign, ReceiptSignature, RegistrationSettings } from "@/types/registration";
import { ReceiptDesignsSection } from "./receipt-designs-section";
import { sampleReceipt } from "./receipt/receipt-fields";
import type { ReceiptConference } from "./use-registration";

/* Registration › Registration Settings: who issues the receipts (an organiser name and logo, or none), the receipt designs (made in the
   design studio, one in use for every receipt) and the switch that lets paid authors fill in the participation form. The logo is a
   picture of the conference's library (the one certificates use); a new one can be uploaded here. */

const CARD = { border: "1px solid var(--border)", boxShadow: "var(--shadow-card)" } as const;

export function RegistrationSettingsTab({ slug, dbId, settings, pictures, receiptConference, designs, signatures, onDesigns, onSaved, onPicture }: {
  slug: string;
  dbId: string;
  settings: RegistrationSettings;
  designs: ReceiptDesign[];
  signatures: ReceiptSignature[];
  onDesigns: (list: ReceiptDesign[]) => void;
  pictures: AssetRecord[];
  receiptConference: ReceiptConference;
  onSaved: (s: RegistrationSettings) => void;
  onPicture: (p: AssetRecord) => void;
}) {
  const uid = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const [organiserName, setOrganiserName] = useState(settings.organiserName ?? "");
  const [logoId, setLogoId] = useState<string | null>(settings.organiserLogoId);
  const [formOpen, setFormOpen] = useState(settings.participationFormOpen);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  const dirty = (organiserName.trim() || null) !== settings.organiserName || logoId !== settings.organiserLogoId || formOpen !== settings.participationFormOpen;
  const organiser = organiserName.trim() || logoId ? { name: organiserName.trim() || null, logoId } : null;
  const defaultSignature = signatures.find((x) => x.isDefault);
  const sample = sampleReceipt(receiptConference.info, organiser, receiptConference.currency ?? "USD", defaultSignature ? { id: defaultSignature.id, name: defaultSignature.name, designation: defaultSignature.designation, imageUrl: defaultSignature.imageUrl } : null);

  const upload = async (file: File) => {
    const problem = checkAssetFile(file);
    if (problem) { setError(problem); return; }
    setUploading(true);
    setError("");
    try {
      const picture = await (await getAssetService()).create(dbId, { file, name: file.name.replace(/\.[^.]+$/, "") });
      onPicture(picture);
      setLogoId(picture.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't upload the picture.");
    } finally {
      setUploading(false);
    }
  };

  const save = async () => {
    setBusy(true);
    setError("");
    try {
      onSaved(await registrations.saveSettings(slug, { organiserName: organiserName.trim() || null, organiserLogoId: logoId, participationFormOpen: formOpen }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save the settings.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-5xl space-y-6">
      <section style={CARD} className="rounded-2xl bg-white p-6">
        <h2 className="text-[15px] font-extrabold text-navy">Organiser</h2>
        <p className="mb-4 text-xs text-ink-muted">Printed at the top of every receipt. Leave both empty when the conference has no organiser.</p>
        <Field label="Organiser name" htmlFor={`${uid}-org`} className="mb-4 max-w-md">
          <input id={`${uid}-org`} value={organiserName} maxLength={200} onChange={(e) => setOrganiserName(e.target.value)} placeholder="e.g. G R Scholastic LLP" className={INPUT_CLASS} />
        </Field>
        <span className="mb-1.5 block text-xs font-bold text-ink-soft">Organiser logo</span>
        <div className="flex flex-wrap gap-3">
          <button type="button" aria-pressed={logoId === null} onClick={() => setLogoId(null)}
            className={`flex h-20 w-32 items-center justify-center rounded-xl border-2 text-xs font-semibold ${logoId === null ? "border-primary text-primary" : "border-line text-ink-muted hover:border-line-strong"}`}>No logo</button>
          {pictures.map((p) => (
            <button key={p.id} type="button" aria-pressed={logoId === p.id} title={p.name} onClick={() => setLogoId(p.id)}
              className={`relative flex h-20 w-32 items-center justify-center rounded-xl border-2 bg-white p-2 ${logoId === p.id ? "border-primary" : "border-line hover:border-line-strong"}`}>
              {/* eslint-disable-next-line @next/next/no-img-element -- a picture of the conference's library */}
              <img src={assetImageUrl(p.id)} alt={p.name} className="max-h-full max-w-full object-contain" />
              {logoId === p.id && <Check size={14} aria-hidden="true" className="absolute right-1.5 top-1.5 rounded-full bg-primary p-0.5 text-white" />}
            </button>
          ))}
          <button type="button" disabled={uploading} onClick={() => fileInput.current?.click()}
            className="flex h-20 w-32 flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-line text-xs font-semibold text-ink-muted hover:border-primary hover:text-primary disabled:opacity-60">
            <ImagePlus size={16} aria-hidden="true" />{uploading ? "Uploading…" : "Upload logo"}
          </button>
          <input ref={fileInput} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void upload(f); }} />
        </div>
        <p className="mt-2 text-[11px] text-ink-muted">PNG (transparent works), JPG or WebP, under 2 MB. Pictures are shared with Certificates.</p>
      </section>

      <ReceiptDesignsSection slug={slug} designs={designs} sample={sample} onDesigns={onDesigns} />

      <section style={CARD} className="flex items-center justify-between gap-6 rounded-2xl bg-white p-6">
        <div>
          <h2 id={`${uid}-form`} className="text-[15px] font-extrabold text-navy">Participation form</h2>
          <p className="text-xs text-ink-muted">When on, authors whose own fee is Paid or Waived can fill in the participation form on their paper page to confirm their seat.</p>
        </div>
        <Switch checked={formOpen} onChange={setFormOpen} labelledBy={`${uid}-form`} />
      </section>

      <div className="flex items-center justify-end gap-3">
        {error && <p role="alert" className="mr-auto text-sm font-semibold text-danger-ink">{error}</p>}
        <Button size="md" disabled={!dirty || busy} onClick={() => { void save(); }}>{busy ? "Saving…" : "Save settings"}</Button>
      </div>
    </div>
  );
}
