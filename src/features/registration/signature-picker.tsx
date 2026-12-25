"use client";

import { Check, ImagePlus, PenLine, Plus, Trash2 } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, INPUT_CLASS } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { SignaturePadDialog } from "@/features/certificates/studio/signature-pad";
import { registrations } from "@/services/registrations";
import type { ReceiptSignature } from "@/types/registration";

/* The authorized signature of a payment receipt: the conference's own receipt signatures (not the certificates'), listed compactly to
   pick from (the default is picked for a new payment), and "Add new", which opens its own small window: upload a picture or draw it on
   the same pad as certificates, with the signatory's name and designation. A signature added once is kept for the next payments. */

const TYPES = ["image/png", "image/jpeg", "image/webp"];
const MAX = 1024 * 1024;

export function SignaturePicker({ slug, signatures, value, onChange, onSignatures }: {
  slug: string;
  signatures: ReceiptSignature[];
  /** The chosen signature's id; "" = the default one. */
  value: string;
  onChange: (id: string) => void;
  onSignatures: (list: ReceiptSignature[]) => void;
}) {
  const [adding, setAdding] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const chosen = value || signatures.find((s) => s.isDefault)?.id || "";
  // Picking the conference's signature means "follow it" (stored as none), any other is this payment's own.
  const pick = (id: string) => onChange(signatures.find((s) => s.id === id)?.isDefault ? "" : id);

  const remove = async (id: string) => {
    setBusy(true);
    setError("");
    try {
      await registrations.removeSignature(slug, id);
      // The server makes the oldest of the others the default when the default goes.
      const left = signatures.filter((s) => s.id !== id);
      const wasDefault = signatures.find((s) => s.id === id)?.isDefault;
      onSignatures(wasDefault && left.length > 0 ? left.map((s, i) => ({ ...s, isDefault: i === 0 })) : left);
      if (value === id) onChange("");
      setConfirmRemove(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't remove the signature.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="text-[0.6875rem] font-extrabold uppercase tracking-wider text-ink-faint">Authorized signature</h3>
        {signatures.length > 0 && (
          <button type="button" onClick={() => setAdding(true)} className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline"><Plus size="0.8125rem" aria-hidden="true" />Add new</button>
        )}
      </div>

      {signatures.length === 0 ? (
        <div className="flex flex-col items-center rounded-xl border border-dashed border-line-strong bg-canvas px-4 py-6 text-center">
          <span aria-hidden="true" className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-primary-soft text-primary"><PenLine size="1.0625rem" /></span>
          <p className="text-sm font-bold text-navy">No signature yet</p>
          <p className="mb-3 mt-0.5 text-[0.7188rem] leading-relaxed text-ink-muted">Add it once: it is kept for the next payments.</p>
          <Button size="sm" onClick={() => setAdding(true)}><Plus size="0.875rem" aria-hidden="true" />Add signature</Button>
        </div>
      ) : (
        <div role="radiogroup" aria-label="Authorized signature" className="max-h-[18.75rem] space-y-2 overflow-y-auto pr-0.5">
          {signatures.map((s) => {
            const on = s.id === chosen;
            if (confirmRemove === s.id) {
              return (
                <div key={s.id} className="rounded-xl border border-danger/40 bg-danger-soft p-3">
                  <p className="text-xs font-semibold text-ink">Remove {s.name}&apos;s signature? Payments that use it will print the default one.</p>
                  <div className="mt-2 flex justify-end gap-2">
                    <button type="button" disabled={busy} onClick={() => setConfirmRemove(null)} className="rounded-md border border-line bg-white px-2.5 py-1 text-[0.6875rem] font-bold text-ink-soft">Keep</button>
                    <button type="button" disabled={busy} onClick={() => { void remove(s.id); }} className="rounded-md bg-danger px-2.5 py-1 text-[0.6875rem] font-bold text-white">{busy ? "Removing…" : "Remove"}</button>
                  </div>
                </div>
              );
            }
            return (
              <div key={s.id} className={`group relative flex items-center gap-3 rounded-xl border-[1.5px] p-2 pr-8 transition-colors ${on ? "border-primary bg-primary-soft" : "border-line bg-white hover:border-line-strong"}`}>
                <button type="button" role="radio" aria-checked={on} onClick={() => pick(s.id)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                  <span className="flex h-11 w-20 shrink-0 items-center justify-center rounded-lg border border-line bg-white">
                    {/* eslint-disable-next-line @next/next/no-img-element -- a receipt signature, read by its id */}
                    <img src={s.imageUrl} alt="" className="max-h-9 max-w-[4.5rem] object-contain" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-[0.8125rem] font-bold text-navy">{s.name}</span>
                    <span className="block truncate text-[0.6875rem] text-ink-muted">{[s.designation, s.isDefault ? "Conference signature" : ""].filter(Boolean).join(" · ") || "—"}</span>
                  </span>
                </button>
                {on
                  ? <Check size="1rem" aria-hidden="true" className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full bg-primary p-0.5 text-white" />
                  : <button type="button" aria-label={`Remove the signature of ${s.name}`} title="Remove" onClick={() => setConfirmRemove(s.id)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-ink-faint opacity-0 transition-opacity hover:bg-danger-soft hover:text-danger-ink focus:opacity-100 group-hover:opacity-100"><Trash2 size="0.8125rem" aria-hidden="true" /></button>}
              </div>
            );
          })}
        </div>
      )}
      {error && <p role="alert" className="mt-2 text-xs font-semibold text-danger-ink">{error}</p>}

      {adding && (
        <NewSignatureDialog slug={slug} onClose={() => setAdding(false)}
          onAdded={(created) => { onSignatures([...signatures, created]); onChange(created.id); setAdding(false); }} />
      )}
    </div>
  );
}

/** A new receipt signature in its own window: upload a picture or draw it, then the signatory's name and designation. */
export function NewSignatureDialog({ slug, onClose, onAdded }: { slug: string; onClose: () => void; onAdded: (s: ReceiptSignature) => void }) {
  const uid = useId();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [name, setName] = useState("");
  const [designation, setDesignation] = useState("");
  const [drawing, setDrawing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // The chosen picture's preview: made when it is picked, released when replaced or when the window closes.
  const previewUrl = useRef("");
  useEffect(() => () => { if (previewUrl.current) URL.revokeObjectURL(previewUrl.current); }, []);
  const pick = (f: File | null) => {
    setError("");
    if (!f) return;
    if (!TYPES.includes(f.type)) { setError("Use a PNG (transparent works best), JPG or WebP picture."); return; }
    if (f.size > MAX) { setError("That picture is larger than 1 MB. Please use a smaller one."); return; }
    if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
    previewUrl.current = URL.createObjectURL(f);
    setPreview(previewUrl.current);
    setFile(f);
  };

  const save = async () => {
    if (!file) { setError("Upload or draw the signature."); return; }
    if (!name.trim()) { setError("Enter the signatory’s name."); return; }
    setBusy(true);
    setError("");
    try {
      onAdded(await registrations.addSignature(slug, { name: name.trim(), designation: designation.trim(), file }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't add the signature.");
      setBusy(false);
    }
  };

  const OPTION = "flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-line bg-white px-3 py-2 text-xs font-bold text-ink-soft transition-colors hover:border-primary hover:text-primary";
  return (
    <Modal
      title="New signature"
      subtitle="Printed on payment receipts and kept for the next payments."
      icon={PenLine}
      onClose={onClose}
      closeOnBackdrop={false}
      maxWidth="max-w-md"
      actions={(
        <>
          <Button variant="outline" size="sm" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button size="sm" onClick={() => { void save(); }} disabled={busy}>{busy ? "Saving…" : "Save and use"}</Button>
        </>
      )}
    >
      <div className="space-y-4">
        <div>
          <div className="flex h-28 items-center justify-center rounded-xl border border-dashed border-line-strong bg-canvas">
            {preview
              // eslint-disable-next-line @next/next/no-img-element -- the chosen or drawn signature, before it is saved
              ? <img src={preview} alt="The new signature" className="max-h-24 max-w-[90%] object-contain" />
              : <span className="text-xs text-ink-faint">Upload or draw the signature</span>}
          </div>
          <div className="mt-2 flex gap-2">
            <label htmlFor={`${uid}-file`} className={`${OPTION} cursor-pointer`}><ImagePlus size="0.875rem" aria-hidden="true" />{preview ? "Upload another" : "Upload picture"}</label>
            <button type="button" onClick={() => setDrawing(true)} className={OPTION}><PenLine size="0.875rem" aria-hidden="true" />{preview ? "Draw again" : "Draw signature"}</button>
          </div>
          <input id={`${uid}-file`} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => { pick(e.target.files?.[0] ?? null); e.target.value = ""; }} />
          <p className="mt-1.5 text-[0.6875rem] text-ink-muted">PNG (transparent works best), JPG or WebP, up to 1 MB.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Signatory name" htmlFor={`${uid}-name`} required>
            <input id={`${uid}-name`} value={name} maxLength={200} onChange={(e) => setName(e.target.value)} placeholder="e.g. Dr. R. Sharma" className={INPUT_CLASS} />
          </Field>
          <Field label="Designation" htmlFor={`${uid}-des`}>
            <input id={`${uid}-des`} value={designation} maxLength={200} onChange={(e) => setDesignation(e.target.value)} placeholder="e.g. Secretary" className={INPUT_CLASS} />
          </Field>
        </div>
        {error && <p role="alert" className="text-xs font-semibold text-danger-ink">{error}</p>}
      </div>
      {drawing && <SignaturePadDialog onClose={() => setDrawing(false)} onUse={(drawn) => { setDrawing(false); pick(drawn); }} />}
    </Modal>
  );
}
