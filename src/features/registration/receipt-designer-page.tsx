"use client";

import { Building2, CheckCircle2, PenLine } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import type { StudioDoc } from "@/features/certificates/studio/model";
import type { StudioProfile } from "@/features/certificates/studio/profile";
import { StudioEditor } from "@/features/certificates/studio/studio-editor";
import { ConferenceShell } from "@/features/workspace/components/conference-shell";
import { workspaceGate } from "@/features/workspace/components/workspace-gate";
import type { AssetRecord } from "@/services/assets";
import { registrations } from "@/services/registrations";
import type { ReceiptSignature, RegistrationSettings } from "@/types/registration";
import { RECEIPT_CONDITIONS, RECEIPT_FIELDS, RECEIPT_SLOTS, receiptValues, sampleReceipt } from "./receipt/receipt-fields";
import { downloadReceiptPdf } from "./receipt/receipt-pdf";
import { RECEIPT_TEMPLATES } from "./receipt/receipt-templates";
import { OrganiserTab, SignatureTab } from "./receipt-studio-tabs";
import { useRegistration } from "./use-registration";

/* A payment-receipt design in the design studio (the one certificates use): the receipt fields and picture slots, the receipt templates,
   sample data with the conference's own details, saved as the chair edits. Its own tabs: Signature (add, preview, make default, place)
   and Organiser (name and logo). Back goes to Registration Settings. */

const UNAVAILABLE = [
  { label: "Products, quantities and tax lines", why: "a receipt is for a conference registration fee" },
  { label: "Session or slot", why: "needs the programme, which is not in the database yet" },
];

/** A rename waits for a pause in typing (one timer per design). */
const renameTimers = new Map<string, ReturnType<typeof setTimeout>>();

export function ReceiptDesignerPage({ slug, designId }: { slug: string; designId: string }) {
  const { state, retry } = useRegistration(slug);
  const design = state.status === "ready" ? state.designs.find((d) => d.id === designId) : undefined;
  const gate = workspaceGate(state.status === "ready" && !design ? { status: "missing" } : state, retry, {
    title: "Receipt design", loadingLabel: "Loading the design studio",
    missingTitle: "We couldn't find that receipt design.", missingText: "It doesn't exist, or it was deleted. Go back to Registration Settings to pick another.",
    errorTitle: "Couldn't load the receipt design.",
  });
  if (gate || state.status !== "ready" || !design) return gate;
  return (
    <ConferenceShell role="chair" conference={state.conference} roles={state.roles} others={state.others} active="registration" screening={state.screening} foldMenu>
      <Designer key={design.id} slug={slug} dbId={state.dbId} design={design} receiptConference={state.receiptConference}
        initialSettings={state.settings} initialSignatures={state.signatures} initialPictures={state.pictures} />
    </ConferenceShell>
  );
}

type Ready = Extract<ReturnType<typeof useRegistration>["state"], { status: "ready" }>;

function Designer({ slug, dbId, design, receiptConference, initialSettings, initialSignatures, initialPictures }: {
  slug: string;
  dbId: string;
  design: Ready["designs"][number];
  receiptConference: Ready["receiptConference"];
  initialSettings: RegistrationSettings;
  initialSignatures: ReceiptSignature[];
  initialPictures: AssetRecord[];
}) {
  const router = useRouter();
  const [settings, setSettings] = useState(initialSettings);
  const [signatures, setSignatures] = useState(initialSignatures);
  const [pictures, setPictures] = useState(initialPictures);
  const [saveError, setSaveError] = useState("");
  // Receipts print the design in use only: the studio says whether this is it, and can put it in use.
  const [inUse, setInUse] = useState(design.inUse);
  const [using, setUsing] = useState(false);
  const putInUse = useCallback(async () => {
    setUsing(true);
    try { await registrations.useDesign(slug, design.id); setInUse(true); setSaveError(""); }
    catch (e) { setSaveError(e instanceof Error ? e.message : "Couldn't put the design in use."); }
    finally { setUsing(false); }
  }, [slug, design.id]);
  const back = useCallback(() => router.push(`/chair/${encodeURIComponent(slug)}/registration?tab=receipts`), [router, slug]);

  // The sample receipt: the conference's details, its organiser and the signature receipts print (the default one).
  const sample = useMemo(() => {
    const sig = signatures.find((s) => s.isDefault);
    return sampleReceipt(
      receiptConference.info,
      settings.organiserName || settings.organiserLogoId ? { name: settings.organiserName, logoId: settings.organiserLogoId } : null,
      receiptConference.currency ?? "USD",
      sig ? { id: sig.id, name: sig.name, designation: sig.designation, imageUrl: sig.imageUrl } : null,
      true,
      settings.taxRegistrationNo,
    );
  }, [receiptConference, settings.organiserName, settings.organiserLogoId, settings.taxRegistrationNo, signatures]);

  const profile = useMemo<StudioProfile>(() => {
    const save = (patch: Parameters<typeof registrations.saveDesign>[2]): Promise<boolean> =>
      registrations.saveDesign(slug, design.id, patch)
        .then(() => { setSaveError(""); return true; })
        .catch((e: unknown) => { setSaveError(e instanceof Error ? e.message : "Couldn't save the design."); return false; });
    return {
      noun: "Receipt",
      name: design.name,
      onRename: (name: string) => {
        clearTimeout(renameTimers.get(design.id));
        renameTimers.set(design.id, setTimeout(() => { if (name.trim()) void save({ name: name.trim() }); }, 600));
      },
      onSave: (doc: StudioDoc) => save({ design: doc }),
      backLabel: "Registration Settings",
      onBack: back,
      values: receiptValues(sample),
      fields: RECEIPT_FIELDS,
      unavailable: UNAVAILABLE,
      slots: RECEIPT_SLOTS,
      conditions: RECEIPT_CONDITIONS,
      templates: RECEIPT_TEMPLATES,
      templateKey: design.templateKey,
      onTemplate: (key: string) => { void save({ templateKey: key }); },
      conferenceDbId: dbId,
      download: (doc: StudioDoc) => downloadReceiptPdf({ ...sample, design: { id: design.id, name: design.name, templateKey: design.templateKey, design: doc } }),
      error: saveError,
      toolbarExtra: inUse
        ? <span className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2.5 py-1 text-[0.7188rem] font-bold text-success-ink" title="Every receipt of the conference is drawn with this design"><CheckCircle2 size="0.8125rem" aria-hidden="true" />In use for every receipt</span>
        : (
          <span style={{ border: "1px solid var(--warning-border)" }} className="inline-flex items-center gap-2 rounded-full bg-warning-soft py-0.5 pl-2.5 pr-0.5 text-[0.7188rem] font-semibold text-warning-ink">
            Not in use: receipts use another design
            <button type="button" disabled={using} onClick={() => { void putInUse(); }} className="rounded-full bg-primary px-2.5 py-1 text-[0.6875rem] font-bold text-white hover:bg-primary-hover disabled:opacity-60">{using ? "Switching…" : "Use this design"}</button>
          </span>
        ),
      tabs: [
        { key: "signature", label: "Signature", icon: PenLine, render: (api) => <SignatureTab slug={slug} api={api} signatures={signatures} onSignatures={setSignatures} /> },
        { key: "organiser", label: "Organiser", icon: Building2, render: (api) => <OrganiserTab slug={slug} dbId={dbId} api={api} settings={settings} pictures={pictures} onSettings={setSettings} onPicture={(p) => setPictures((list) => [...list, p])} /> },
      ],
    };
  }, [slug, dbId, design, back, sample, saveError, signatures, settings, pictures, inUse, using, putInUse]);

  return <StudioEditor profile={profile} doc={design.design} />;
}
