"use client";

import { Check, ImagePlus, Loader2 } from "lucide-react";
import { useId, useRef, useState } from "react";
import { INPUT_CLASS } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { assetImageUrl } from "@/features/certificates/studio/images";
import { checkAssetFile, getAssetService, type AssetRecord } from "@/services/assets";
import { registrations } from "@/services/registrations";
import type { ReceiptDesign, ReceiptSignature, RegistrationSettings } from "@/types/registration";
import { ReceiptDesignsSection } from "./receipt-designs-section";
import { sampleReceipt } from "./receipt/receipt-fields";
import { ScaledReceipt } from "./receipt/receipt-view";
import type { ReceiptConference } from "./use-registration";

/* Registration › Payment Receipts: who issues the receipts (the organiser's name, logo and tax registration number), the switch that
   lets paid authors fill in the participation form, a live preview of a receipt with the design in use (with or without tax: a receipt
   without tax shows no tax section), and the receipt designs. Every change is saved at once (no Save button to forget), so the previews,
   the receipts and the emailed links all show it straight away. The logo is a picture of the conference's library (the one certificates
   use); a new one can be uploaded here. */

const CARD = { border: "1px solid var(--border)", boxShadow: "var(--shadow-card)" } as const;
type Patch = Partial<Omit<RegistrationSettings, "updatedAt" | "activeDesignId">>;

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
  const [taxNo, setTaxNo] = useState(settings.taxRegistrationNo ?? "");
  const [status, setStatus] = useState<"idle" | "saving" | "saved">("idle");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [withTax, setWithTax] = useState(true);
  // The settings as last saved (a quick second change builds on the first, not on the props of an older render). Only this tab changes them.
  const latest = useRef(settings);

  const save = async (patch: Patch) => {
    const next = { ...latest.current, ...patch };
    latest.current = next;
    setStatus("saving");
    setError("");
    try {
      const saved = await registrations.saveSettings(slug, {
        organiserName: next.organiserName, organiserLogoId: next.organiserLogoId, participationFormOpen: next.participationFormOpen, taxRegistrationNo: next.taxRegistrationNo,
      });
      latest.current = saved;
      onSaved(saved);
      setStatus("saved");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save the change.");
      setStatus("idle");
    }
  };
  const saveText = (key: "organiserName" | "taxRegistrationNo", value: string) => {
    const v = value.trim() || null;
    if (v !== latest.current[key]) void save({ [key]: v });
  };

  const upload = async (file: File) => {
    const problem = checkAssetFile(file);
    if (problem) { setError(problem); return; }
    setUploading(true);
    setError("");
    try {
      const picture = await (await getAssetService()).create(dbId, { file, name: file.name.replace(/\.[^.]+$/, "") });
      onPicture(picture);
      await save({ organiserLogoId: picture.id });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't upload the picture.");
    } finally {
      setUploading(false);
    }
  };

  const logoId = settings.organiserLogoId;
  const organiser = settings.organiserName || logoId ? { name: settings.organiserName, logoId } : null;
  const defaultSignature = signatures.find((x) => x.isDefault);
  const sample = sampleReceipt(receiptConference.info, organiser, receiptConference.currency ?? "USD", defaultSignature ? { id: defaultSignature.id, name: defaultSignature.name, designation: defaultSignature.designation, imageUrl: defaultSignature.imageUrl } : null, withTax, settings.taxRegistrationNo);
  const inUse = designs.find((d) => d.inUse) ?? designs[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start gap-6">
        <div className="flex min-w-0 flex-[999_1_32.5rem] flex-col gap-5">
          <section style={CARD} aria-labelledby={`${uid}-org`} className="rounded-2xl bg-white p-6">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <h2 id={`${uid}-org`} className="text-base font-extrabold text-navy">Issued by</h2>
              <span aria-live="polite" className="text-xs font-bold">
                {status === "saving" && <span className="inline-flex items-center gap-1 text-ink-muted"><Loader2 size="0.8125rem" className="animate-spin" aria-hidden="true" />Saving…</span>}
                {status === "saved" && <span className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2.5 py-1 text-success-ink"><Check size="0.8125rem" aria-hidden="true" />Saved</span>}
              </span>
            </div>
            <p className="mb-4 mt-0.5 text-xs text-ink-muted">The organiser&apos;s name and logo at the top of every receipt. Changes are saved as soon as you make them.</p>
            <div className="mb-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor={`${uid}-name`} className="mb-1 block text-xs font-bold text-ink-soft">Organiser name</label>
                <input id={`${uid}-name`} value={organiserName} maxLength={200} onChange={(e) => setOrganiserName(e.target.value)} onBlur={() => saveText("organiserName", organiserName)} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} placeholder="e.g. G R Scholastic LLP" className={INPUT_CLASS} />
              </div>
              <div>
                <label htmlFor={`${uid}-tax`} className="mb-1 block text-xs font-bold text-ink-soft">Tax registration no. <span className="font-medium text-ink-faint">(optional)</span></label>
                <input id={`${uid}-tax`} value={taxNo} maxLength={60} onChange={(e) => setTaxNo(e.target.value)} onBlur={() => saveText("taxRegistrationNo", taxNo)} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} placeholder="e.g. GSTIN or VAT no." className={INPUT_CLASS} />
                <p className="mt-1 text-[0.7188rem] text-ink-faint">Printed only on receipts that include tax.</p>
              </div>
            </div>
            <span className="mb-1.5 block text-xs font-bold text-ink-soft">Organiser logo</span>
            <div className="flex flex-wrap gap-3">
              <button type="button" aria-pressed={logoId === null} disabled={status === "saving"} onClick={() => { if (logoId !== null) void save({ organiserLogoId: null }); }}
                className={`flex h-20 w-32 items-center justify-center rounded-xl border-2 text-xs font-semibold ${logoId === null ? "border-primary bg-primary-soft text-primary" : "border-line text-ink-muted hover:border-line-strong"}`}>No logo</button>
              {pictures.map((p) => (
                <button key={p.id} type="button" aria-pressed={logoId === p.id} title={p.name} disabled={status === "saving"} onClick={() => { if (logoId !== p.id) void save({ organiserLogoId: p.id }); }}
                  className={`relative flex h-20 w-32 items-center justify-center rounded-xl border-2 bg-white p-2 ${logoId === p.id ? "border-primary" : "border-line hover:border-line-strong"}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- a picture of the conference's library */}
                  <img src={assetImageUrl(p.id)} alt={p.name} className="max-h-full max-w-full object-contain" />
                  {logoId === p.id && <Check size="0.875rem" aria-hidden="true" className="absolute right-1.5 top-1.5 rounded-full bg-primary p-0.5 text-white" />}
                </button>
              ))}
              <button type="button" disabled={uploading} onClick={() => fileInput.current?.click()}
                className="flex h-20 w-32 flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-line text-xs font-semibold text-ink-muted hover:border-primary hover:text-primary disabled:opacity-60">
                <ImagePlus size="1rem" aria-hidden="true" />{uploading ? "Uploading…" : "Upload logo"}
              </button>
              <input ref={fileInput} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void upload(f); }} />
            </div>
            <p className="mt-2 text-[0.6875rem] text-ink-muted">PNG (transparent works), JPG or WebP, under 2 MB. Pictures are shared with Certificates. A design shows the logo where it has the Organiser logo picture (design studio › Organiser).</p>
            {error && <p role="alert" className="mt-3 text-sm font-semibold text-danger-ink">{error}</p>}
          </section>

          <section style={CARD} className="flex flex-wrap items-center justify-between gap-6 rounded-2xl bg-white p-6">
            <div className="min-w-[15rem] flex-1">
              <h2 id={`${uid}-form`} className="text-base font-extrabold text-navy">Participation form</h2>
              <p className="text-xs text-ink-muted">When on, authors whose fee is Paid or Waived fill it in on their paper page: whether they attend in person or online, the day, their details and the name for their receipt.</p>
            </div>
            <Switch checked={settings.participationFormOpen} disabled={status === "saving"} onChange={(on) => { void save({ participationFormOpen: on }); }} labelledBy={`${uid}-form`} />
          </section>
        </div>

        <aside aria-label="Receipt preview" className="min-w-0 flex-[1_1_23.75rem]">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[0.6875rem] font-extrabold tracking-[0.08em] text-ink-faint">LIVE PREVIEW · SAMPLE RECEIPT</span>
            <span role="radiogroup" aria-label="Sample receipt" className="flex gap-0.5 rounded-lg bg-muted p-0.5">
              {([[true, "With tax"], [false, "No tax"]] as const).map(([on, label]) => (
                <button key={label} type="button" role="radio" aria-checked={withTax === on} onClick={() => setWithTax(on)}
                  className={`rounded-md px-2.5 py-1 text-xs font-extrabold ${withTax === on ? "bg-white text-primary shadow-sm" : "text-ink-muted hover:text-ink"}`}>{label}</button>
              ))}
            </span>
          </div>
          <div className="overflow-hidden rounded-xl border border-line bg-white shadow-[0_14px_32px_rgba(15,23,42,0.10)]">
            {inUse && <ScaledReceipt receipt={sample} doc={inUse.design} width={420} fit />}
          </div>
          <p className="mt-2 text-xs text-ink-faint">{inUse ? <>The design in use: <b className="text-ink-soft">{inUse.name}</b>. Changes here show at once.</> : "No design yet."}</p>
        </aside>
      </div>

      <ReceiptDesignsSection slug={slug} designs={designs} sample={sample} onDesigns={onDesigns} />
    </div>
  );
}
