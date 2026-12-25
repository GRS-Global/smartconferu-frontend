"use client";

import { Check, Copy, Download, Eye, LayoutTemplate, Pencil, Plus, Trash2, Type } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Field, INPUT_CLASS } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { registrations } from "@/services/registrations";
import type { ReceiptData, ReceiptDesign } from "@/types/registration";
import { RECEIPT_TEMPLATES, A5_SPEC } from "./receipt/receipt-templates";
import { downloadReceiptPdf } from "./receipt/receipt-pdf";
import { ScaledReceipt } from "./receipt/receipt-view";

/* Registration Settings › Receipt designs: the conference's payment-receipt designs (kept in the database), drawn with the conference's
   own details. One is in use: every receipt (preview, PDF, emailed link) is drawn with it. A chair uses another, customises one in the
   design studio, duplicates, renames or deletes it (not the one in use), or adds a new one from the templates. */

const CARD = { border: "1px solid var(--border)", boxShadow: "var(--shadow-card)" } as const;

export const receiptDesignHref = (slug: string, id: string) => `/chair/${encodeURIComponent(slug)}/registration/designs/${id}`;

export function ReceiptDesignsSection({ slug, designs, sample, onDesigns }: {
  slug: string;
  designs: ReceiptDesign[];
  /** A sample receipt with the conference's details, for the previews. */
  sample: ReceiptData;
  onDesigns: (list: ReceiptDesign[]) => void;
}) {
  const router = useRouter();
  const [gallery, setGallery] = useState(false);
  const [renaming, setRenaming] = useState<ReceiptDesign | null>(null);
  const [previewing, setPreviewing] = useState<ReceiptDesign | null>(null);
  const [deleting, setDeleting] = useState<ReceiptDesign | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");

  const run = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    setError("");
    try { await fn(); } catch (e) { setError(e instanceof Error ? e.message : "Something went wrong."); } finally { setBusy(null); }
  };
  const use = (d: ReceiptDesign) => run(`use:${d.id}`, async () => {
    const used = await registrations.useDesign(slug, d.id);
    onDesigns(designs.map((x) => (x.id === used.id ? used : { ...x, inUse: false })));
  });
  const duplicate = (d: ReceiptDesign) => run(`dup:${d.id}`, async () => {
    const copy = await registrations.addDesign(slug, { name: `${d.name} (copy)`, templateKey: d.templateKey, design: d.design });
    onDesigns([...designs, copy]);
  });

  const inUse = designs.find((d) => d.inUse);
  return (
    <section style={CARD} className="rounded-2xl bg-white p-6">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[0.9375rem] font-extrabold text-navy">Receipt designs</h2>
          <p className="text-xs text-ink-muted">
            Every receipt of the conference uses the design in use{inUse ? <>: <b className="text-ink">{inUse.name}</b></> : ""}. Customise a design in the design studio, like certificates. The previews use sample data.
          </p>
        </div>
        <Button size="sm" onClick={() => setGallery(true)}><Plus size="0.875rem" aria-hidden="true" />New design</Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {designs.map((d) => (
          <article key={d.id} className={`flex flex-col overflow-hidden rounded-2xl border-2 bg-white ${d.inUse ? "border-primary" : "border-line"}`}>
            <button type="button" onClick={() => setPreviewing(d)} title="Preview" className="block bg-canvas p-3">
              <div className="pointer-events-none overflow-hidden rounded-lg border border-line bg-white shadow-sm">
                <ScaledReceipt receipt={sample} doc={d.design} width={300} fit />
              </div>
            </button>
            <div className="flex flex-1 flex-col gap-2 p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="truncate text-sm font-bold text-navy" title={d.name}>{d.name}</div>
                  <div className="text-[0.6875rem] text-ink-muted">From {RECEIPT_TEMPLATES.find((t) => t.key === d.templateKey)?.name ?? "a template"} · edited {new Date(d.updatedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}{d.updatedByName ? ` by ${d.updatedByName}` : ""}</div>
                </div>
                {d.inUse && <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-primary-soft px-2 py-0.5 text-[0.6875rem] font-bold text-primary"><Check size="0.75rem" aria-hidden="true" />In use</span>}
              </div>
              <div className="mt-auto flex flex-wrap items-center gap-1.5">
                {!d.inUse && <Button size="sm" disabled={busy !== null} onClick={() => { void use(d); }}>{busy === `use:${d.id}` ? "Switching…" : "Use this"}</Button>}
                <Button size="sm" variant="outline" onClick={() => setPreviewing(d)}><Eye size="0.8125rem" aria-hidden="true" />Preview</Button>
                <Button size="sm" variant="outline" onClick={() => router.push(receiptDesignHref(slug, d.id))}><Pencil size="0.8125rem" aria-hidden="true" />Customize</Button>
                <IconAction label="Duplicate" icon={Copy} disabled={busy !== null} onClick={() => { void duplicate(d); }} />
                <IconAction label="Rename" icon={Type} disabled={busy !== null} onClick={() => setRenaming(d)} />
                {!d.inUse && <IconAction label="Delete" icon={Trash2} danger disabled={busy !== null} onClick={() => setDeleting(d)} />}
              </div>
            </div>
          </article>
        ))}
      </div>
      {error && <p role="alert" className="mt-3 text-sm font-semibold text-danger-ink">{error}</p>}

      {gallery && (
        <TemplateGallery sample={sample} onClose={() => setGallery(false)}
          onPick={async (key, name, use) => {
            const t = RECEIPT_TEMPLATES.find((x) => x.key === key)!;
            const created = await registrations.addDesign(slug, { name, templateKey: key, design: t.build(A5_SPEC, "landscape"), use });
            onDesigns([...designs.map((x) => (use ? { ...x, inUse: false } : x)), created]);
            setGallery(false);
            router.push(receiptDesignHref(slug, created.id));
          }} />
      )}
      {previewing && (
        <PreviewDialog design={previewing} sample={sample} onClose={() => setPreviewing(null)}
          onCustomize={() => router.push(receiptDesignHref(slug, previewing.id))}
          onUse={previewing.inUse ? undefined : async () => { await use(previewing); setPreviewing(null); }} />
      )}
      {renaming && (
        <RenameDialog design={renaming} onClose={() => setRenaming(null)}
          onRename={async (name) => {
            const saved = await registrations.saveDesign(slug, renaming.id, { name });
            onDesigns(designs.map((x) => (x.id === saved.id ? saved : x)));
            setRenaming(null);
          }} />
      )}
      {deleting && (
        <ConfirmDialog title="Delete this design?" message={`“${deleting.name}” will be deleted. Receipts are not affected: they use the design in use.`} confirmLabel="Delete"
          onClose={() => setDeleting(null)}
          onConfirm={() => {
            const gone = deleting;
            setDeleting(null);
            void run(`del:${gone.id}`, async () => {
              await registrations.removeDesign(slug, gone.id);
              onDesigns(designs.filter((x) => x.id !== gone.id));
            });
          }} />
      )}
    </section>
  );
}

function IconAction({ label, icon: Icon, onClick, disabled, danger }: { label: string; icon: typeof Copy; onClick: () => void; disabled?: boolean; danger?: boolean }) {
  return (
    <button type="button" aria-label={label} title={label} disabled={disabled} onClick={onClick}
      className={`flex h-9 w-9 items-center justify-center rounded-xl border border-line bg-white transition-colors disabled:opacity-50 ${danger ? "text-danger-ink hover:bg-danger-soft" : "text-ink-soft hover:bg-canvas hover:text-navy"}`}>
      <Icon size="0.875rem" aria-hidden="true" />
    </button>
  );
}

/** The 10 templates, drawn with the conference's sample receipt; picking one makes a new design and opens it in the studio. */
function TemplateGallery({ sample, onClose, onPick }: { sample: ReceiptData; onClose: () => void; onPick: (key: string, name: string, use: boolean) => Promise<void> }) {
  const uid = useId();
  const [chosen, setChosen] = useState(RECEIPT_TEMPLATES[0].key);
  const [name, setName] = useState(RECEIPT_TEMPLATES[0].name);
  const [useNow, setUseNow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pick = (key: string) => { setChosen(key); setName(RECEIPT_TEMPLATES.find((t) => t.key === key)!.name); };
  const create = async () => {
    if (!name.trim()) { setError("Name the design."); return; }
    setBusy(true);
    setError("");
    try { await onPick(chosen, name.trim(), useNow); } catch (e) { setError(e instanceof Error ? e.message : "Couldn't make the design."); setBusy(false); }
  };
  return (
    <Modal title="New receipt design" subtitle="Pick a template to start from. You can change everything in the design studio." icon={LayoutTemplate} onClose={onClose} closeOnBackdrop={false} maxWidth="max-w-5xl"
      actions={(
        <>
          <label className="mr-auto flex cursor-pointer items-center gap-2 text-xs font-semibold text-ink-soft"><input type="checkbox" checked={useNow} onChange={(e) => setUseNow(e.target.checked)} className="cursor-pointer" />Use it for every receipt now</label>
          <Button variant="outline" size="sm" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button size="sm" onClick={() => { void create(); }} disabled={busy}>{busy ? "Making…" : "Create and customize"}</Button>
        </>
      )}>
      <div className="space-y-4">
        <div role="radiogroup" aria-label="Template" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {RECEIPT_TEMPLATES.map((t) => {
            const on = t.key === chosen;
            return (
              <button key={t.key} type="button" role="radio" aria-checked={on} onClick={() => pick(t.key)}
                className={`rounded-2xl border-2 p-2.5 text-left transition-colors ${on ? "border-primary bg-primary-soft" : "border-line hover:border-line-strong"}`}>
                <div className="pointer-events-none overflow-hidden rounded-lg border border-line bg-white"><ScaledReceipt receipt={sample} doc={t.build(A5_SPEC, "landscape")} width={290} fit /></div>
                <div className="mt-2 flex items-center justify-between text-sm font-bold text-navy">{t.name}{on && <Check size="0.9375rem" aria-hidden="true" className="text-primary" />}</div>
                <div className="text-[0.6875rem] leading-snug text-ink-muted">{t.blurb}</div>
              </button>
            );
          })}
        </div>
        <Field label="Design name" htmlFor={`${uid}-name`} required className="max-w-sm">
          <input id={`${uid}-name`} value={name} maxLength={120} onChange={(e) => setName(e.target.value)} className={INPUT_CLASS} />
        </Field>
        {error && <p role="alert" className="text-sm font-semibold text-danger-ink">{error}</p>}
      </div>
    </Modal>
  );
}

/** A design shown large with sample data: download it as a PDF, put it in use, or open it in the studio. */
function PreviewDialog({ design, sample, onClose, onCustomize, onUse }: { design: ReceiptDesign; sample: ReceiptData; onClose: () => void; onCustomize: () => void; onUse?: () => Promise<void> }) {
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const run = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    setError("");
    try { await fn(); } catch (e) { setError(e instanceof Error ? e.message : "Something went wrong."); } finally { setBusy(""); }
  };
  return (
    <Modal title={design.name} subtitle={design.inUse ? "In use for every receipt · sample data" : "Sample data"} icon={Eye} onClose={onClose} maxWidth="max-w-4xl"
      actions={(
        <>
          <Button variant="outline" size="sm" disabled={busy !== ""} onClick={() => { void run("pdf", () => downloadReceiptPdf({ ...sample, design: { id: design.id, name: design.name, templateKey: design.templateKey, design: design.design } })); }}><Download size="0.875rem" aria-hidden="true" />{busy === "pdf" ? "Making the PDF…" : "Download PDF"}</Button>
          <Button variant="outline" size="sm" onClick={onCustomize}><Pencil size="0.875rem" aria-hidden="true" />Customize</Button>
          {onUse && <Button size="sm" disabled={busy !== ""} onClick={() => { void run("use", onUse); }}>{busy === "use" ? "Switching…" : "Use this design"}</Button>}
        </>
      )}>
      <div className="flex overflow-x-auto rounded-xl border border-line bg-canvas p-4">
        <div className="mx-auto shrink-0 overflow-hidden rounded-md bg-white shadow-md"><ScaledReceipt receipt={sample} doc={design.design} width={800} /></div>
      </div>
      {error && <p role="alert" className="mt-2 text-sm font-semibold text-danger-ink">{error}</p>}
    </Modal>
  );
}

function RenameDialog({ design, onClose, onRename }: { design: ReceiptDesign; onClose: () => void; onRename: (name: string) => Promise<void> }) {
  const uid = useId();
  const [name, setName] = useState(design.name);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const save = async () => {
    if (!name.trim()) { setError("Name the design."); return; }
    setBusy(true);
    try { await onRename(name.trim()); } catch (e) { setError(e instanceof Error ? e.message : "Couldn't rename it."); setBusy(false); }
  };
  return (
    <Modal title="Rename design" icon={Type} onClose={onClose} maxWidth="max-w-sm"
      actions={<><Button variant="outline" size="sm" onClick={onClose} disabled={busy}>Cancel</Button><Button size="sm" onClick={() => { void save(); }} disabled={busy}>{busy ? "Saving…" : "Save"}</Button></>}>
      <Field label="Design name" htmlFor={`${uid}-n`} required error={error}>
        <input id={`${uid}-n`} value={name} maxLength={120} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") void save(); }} className={INPUT_CLASS} autoFocus />
      </Field>
    </Modal>
  );
}
