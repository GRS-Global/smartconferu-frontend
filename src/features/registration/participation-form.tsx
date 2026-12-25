"use client";

import { ArrowUpRight, ClipboardList } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { CountrySelect } from "@/components/ui/country-select";
import { Field, INPUT_CLASS } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { registrations } from "@/services/registrations";
import type { AttendanceMode } from "@/types/chair";
import type { ParticipationState } from "@/types/registration";

/* The participation form a paid author fills in to confirm their seat (once the chair opened it): 1 conference details (Physical or
   Digital, the conference year set by the organisers, the date), 2 the paper (id and title, fixed), 3 personal details, 4 a photograph,
   5 travel details (Physical: travelling from) or receipt details (Digital) with the name to print on the receipt. It can be changed
   later. No session choice yet: the conference has no programme. */

const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_PHOTO = 25 * 1024 * 1024;

/** Every day from the conference's start to its end (YYYY-MM-DD); empty when the dates aren't set. */
function conferenceDays(start: string | null, end: string | null): string[] {
  if (!start) return [];
  const days: string[] = [];
  const d = new Date(`${start}T00:00:00Z`);
  const last = new Date(`${end ?? start}T00:00:00Z`);
  while (d <= last && days.length < 60) {
    days.push(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return days;
}
const dayLabel = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

function Section({ n, title, description, children }: { n: number; title: string; description: string; children: ReactNode }) {
  return (
    <section className="space-y-4">
      <div>
        <h3 className="flex items-center gap-2 text-[0.9375rem] font-extrabold text-navy"><span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#0F766E] text-xs font-bold text-white">{n}</span>{title}</h3>
        <p className="mt-0.5 text-xs text-ink-muted">{description}</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}

export function ParticipationFormDialog({ submissionId, acronym, state, onSaved, onClose }: {
  submissionId: string;
  acronym: string;
  state: ParticipationState;
  onSaved: (s: ParticipationState) => void;
  onClose: () => void;
}) {
  const uid = useId();
  const id = (k: string) => `${uid}-${k}`;
  const f = state.form;
  const days = conferenceDays(state.startDate, state.endDate);
  const [mode, setMode] = useState<AttendanceMode>(f?.mode ?? "physical");
  const [date, setDate] = useState(f?.conferenceDate ?? days[0] ?? "");
  const [fullName, setFullName] = useState(f?.fullName ?? state.prefill.fullName);
  const [email, setEmail] = useState(f?.email ?? state.prefill.email);
  const [organization, setOrganization] = useState(f?.organization ?? state.prefill.organization ?? "");
  const [designation, setDesignation] = useState(f?.designation ?? "");
  const [country, setCountry] = useState(f?.country ?? state.prefill.country ?? "");
  const [contact, setContact] = useState(f?.contactNumber ?? "");
  const [receiptName, setReceiptName] = useState(f?.receiptName ?? state.prefill.receiptName ?? state.prefill.fullName);
  const [travelling, setTravelling] = useState(f?.travellingFrom ?? "");
  const [photo, setPhoto] = useState<File | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");

  const check = (): Record<string, string> => {
    const e: Record<string, string> = {};
    if (!date) e.date = "Choose the conference date.";
    if (!fullName.trim()) e.fullName = "Enter your full name.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) e.email = "Enter a valid email address.";
    if (!organization.trim()) e.organization = "Enter your organization.";
    if (!designation.trim()) e.designation = "Enter your designation.";
    if (!country) e.country = "Choose your country.";
    if (contact.replace(/\D/g, "").length < 6) e.contact = "Enter your contact number with the country code.";
    if (!photo && !f) e.photo = "Upload your photograph.";
    if (photo && !PHOTO_TYPES.includes(photo.type)) e.photo = "The photograph must be a JPG, PNG or WebP picture.";
    else if (photo && photo.size > MAX_PHOTO) e.photo = "That photograph is too large: at most 25 MB.";
    if (!receiptName.trim()) e.receiptName = "Enter the name to print on the receipt.";
    if (mode === "physical" && !travelling.trim()) e.travelling = "Enter where you are travelling from.";
    return e;
  };

  const submit = async () => {
    const e = check();
    setErrors(e);
    if (Object.keys(e).length > 0) return;
    setBusy(true);
    setFailure("");
    try {
      onSaved(await registrations.saveParticipation(submissionId, {
        mode, conferenceDate: date, fullName: fullName.trim(), email: email.trim(), organization: organization.trim(), designation: designation.trim(),
        country, contactNumber: contact.trim(), receiptName: receiptName.trim(), travellingFrom: travelling.trim(), photo,
      }));
    } catch (err) {
      setFailure(err instanceof Error ? err.message : "Couldn't send the form.");
      setBusy(false);
    }
  };

  return (
    <Modal
      title="Participation Form"
      subtitle={`${state.paperId} · ${acronym}`}
      icon={ClipboardList}
      onClose={onClose}
      closeOnBackdrop={false}
      maxWidth="max-w-2xl"
      actions={(
        <>
          <Button variant="outline" size="sm" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button size="sm" onClick={() => { void submit(); }} disabled={busy}>{busy ? "Sending…" : f ? "Save changes" : "Confirm Participation"}<ArrowUpRight size="0.875rem" aria-hidden="true" /></Button>
        </>
      )}
    >
      <div className="space-y-7">
        <p className="rounded-xl border border-[#99F6E4] bg-[#F0FDFA] px-4 py-2.5 text-xs text-ink-soft">Please keep your <b>Paper ID</b>, paper title, and a <b>photograph</b> ready before you begin. <span className="text-danger-ink">*</span> indicates a required field.</p>

        <Section n={1} title="Conference Details" description={`How and when will you attend ${acronym}?`}>
          <Field label="Mode of Participation" htmlFor={id("mode")} required>
            <select id={id("mode")} value={mode} onChange={(e) => setMode(e.target.value as AttendanceMode)} className={`${INPUT_CLASS} cursor-pointer`}>
              <option value="physical">Physical</option>
              <option value="virtual">Digital</option>
            </select>
          </Field>
          <Field label="Conference Year" htmlFor={id("year")} hint="Set by the organisers">
            <input id={id("year")} value={state.conferenceYear ?? ""} readOnly disabled className={INPUT_CLASS} />
          </Field>
          <Field label="Conference Date" htmlFor={id("date")} required error={errors.date}>
            {days.length > 0
              ? <select id={id("date")} value={date} onChange={(e) => setDate(e.target.value)} aria-invalid={Boolean(errors.date)} className={`${INPUT_CLASS} cursor-pointer`}>{days.map((d) => <option key={d} value={d}>{dayLabel(d)}</option>)}</select>
              : <input id={id("date")} type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-invalid={Boolean(errors.date)} className={INPUT_CLASS} />}
          </Field>
        </Section>

        <Section n={2} title="Paper Details" description="Your accepted paper.">
          <Field label="Paper ID" htmlFor={id("paper")}>
            <input id={id("paper")} value={state.paperId} readOnly disabled className={INPUT_CLASS} />
          </Field>
          <Field label="Paper Title" htmlFor={id("title")}>
            <input id={id("title")} value={state.paperTitle} readOnly disabled className={INPUT_CLASS} />
          </Field>
        </Section>

        <Section n={3} title="Personal Details" description="These details appear on your conference badge, confirmation email and communications.">
          <Field label="Full Name" htmlFor={id("name")} required error={errors.fullName}>
            <input id={id("name")} value={fullName} maxLength={200} onChange={(e) => setFullName(e.target.value)} placeholder="As on your ID" aria-invalid={Boolean(errors.fullName)} className={INPUT_CLASS} />
          </Field>
          <Field label="Email Address" htmlFor={id("email")} required error={errors.email}>
            <input id={id("email")} type="email" value={email} maxLength={320} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" aria-invalid={Boolean(errors.email)} className={INPUT_CLASS} />
          </Field>
          <Field label="Organization" htmlFor={id("org")} required error={errors.organization}>
            <input id={id("org")} value={organization} maxLength={300} onChange={(e) => setOrganization(e.target.value)} placeholder="University or company" aria-invalid={Boolean(errors.organization)} className={INPUT_CLASS} />
          </Field>
          <Field label="Designation" htmlFor={id("des")} required error={errors.designation}>
            <input id={id("des")} value={designation} maxLength={200} onChange={(e) => setDesignation(e.target.value)} placeholder="e.g. Associate Professor" aria-invalid={Boolean(errors.designation)} className={INPUT_CLASS} />
          </Field>
          <Field label="Country" htmlFor={id("country")} required error={errors.country}>
            <CountrySelect id={id("country")} value={country} onChange={setCountry} invalid={Boolean(errors.country)} />
          </Field>
          <Field label="Contact Number" htmlFor={id("phone")} required error={errors.contact} hint="Include country code">
            <input id={id("phone")} type="tel" value={contact} maxLength={40} onChange={(e) => setContact(e.target.value)} placeholder="+91 98765 43210" aria-invalid={Boolean(errors.contact)} className={INPUT_CLASS} />
          </Field>
        </Section>

        <Section n={4} title="Photograph" description="Upload the photograph for your conference record.">
          <Field label="Photograph" htmlFor={id("photo")} required error={errors.photo} hint={f && !photo ? `Keeping ${f.photoName}. Choose a file to replace it.` : "Professional photo for the conference programme. JPG, PNG or WEBP, up to 25 MB."} className="sm:col-span-2">
            <input id={id("photo")} type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)}
              className="block w-full rounded-lg border-[1.5px] border-dashed border-line bg-white px-3 py-3 text-sm text-ink-soft file:mr-3 file:cursor-pointer file:rounded-full file:border-0 file:bg-navy file:px-4 file:py-1.5 file:text-xs file:font-bold file:text-white" />
          </Field>
        </Section>

        <Section n={5} title={mode === "physical" ? "Travel details" : "Receipt details"} description={mode === "physical" ? "Where you are travelling from, and the name to print on your receipt." : "The name to print on your receipt."}>
          <Field label="Name to Print on Receipt" htmlFor={id("receipt")} required error={errors.receiptName}>
            <input id={id("receipt")} value={receiptName} maxLength={200} onChange={(e) => setReceiptName(e.target.value)} placeholder="Name as it should appear on the payment receipt" aria-invalid={Boolean(errors.receiptName)} className={INPUT_CLASS} />
          </Field>
          {mode === "physical" && (
            <Field label="Travelling From" htmlFor={id("from")} required error={errors.travelling}>
              <input id={id("from")} value={travelling} maxLength={200} onChange={(e) => setTravelling(e.target.value)} placeholder="City, Country" aria-invalid={Boolean(errors.travelling)} className={INPUT_CLASS} />
            </Field>
          )}
        </Section>

        {failure && <p role="alert" className="text-sm font-semibold text-danger-ink">{failure}</p>}
      </div>
    </Modal>
  );
}
