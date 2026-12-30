"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { BadgeCheck } from "lucide-react";
import type { SmartCall } from "../sample-data";
import "./claim.css";
import { CLAIM_ROLES, claimOf, isVerified, submitClaim, useClaims } from "../claims-store";

/* Who is behind a call, on its page: "Verified organizer" when the organizer published it or a claim was accepted; otherwise "Unverified
   organizer" with a way to claim it. A claim waits for the Super Admin (pending), then reads accepted (the call becomes verified) or not
   approved (with the reason, and a way to claim again). DESIGN PREVIEW: see claims-store.ts. */

export function OrganizerBadge({ call, chip }: { call: SmartCall; /** The chip look of the page this sits in. */ chip: string }) {
  const claims = useClaims();
  const [open, setOpen] = useState(false);
  const mine = claimOf(claims, call.slug);
  const verified = isVerified(call, claims);

  if (verified) return <span className={chip} title={mine?.status === "accepted" ? "Your claim was approved: you are the verified organizer of this call." : "The organizer of this call is verified."}>
    <BadgeCheck size="0.875rem" aria-hidden="true" style={{ display: "inline", verticalAlign: "-2px" }} /> Verified organizer</span>;

  return (
    <>
      <span className={chip} title="Nobody has proved they run this call yet." style={{ opacity: 0.85 }}>Unverified organizer</span>
      {mine?.status === "pending"
        ? <span className={chip} title="We are checking your claim. The answer shows here.">⏳ Claim under review</span>
        : <button type="button" className={`${chip} clm-chip`} onClick={() => setOpen(true)}>{mine?.status === "rejected" ? "Claim not approved · see why" : "Claim this call"}</button>}
      {open && <ClaimDialog call={call} onClose={() => setOpen(false)} />}
    </>
  );
}

function ClaimDialog({ call, onClose }: { call: SmartCall; onClose: () => void }) {
  const claims = useClaims();
  const last = claimOf(claims, call.slug);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<string>(CLAIM_ROLES[0]);
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  const [done, setDone] = useState(false);

  const send = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setErr("Please enter your name.");
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setErr("Please enter a valid email address.");
    submitClaim({ slug: call.slug, acronym: call.acronym, title: call.title, name: name.trim(), email: email.trim(), role, note: note.trim() });
    setDone(true);
  };

  return createPortal(
    <div className="clm-ov" onClick={onClose}>
      <div className="clm" role="dialog" aria-modal="true" aria-label="Claim this call" onClick={(e) => e.stopPropagation()}>
        <h2 className="clm-h">Claim this call</h2>
        {done ? (
          <>
            <p className="clm-p"><b>Request sent.</b> We will check it and the answer will show on this page. Until then the call stays unverified.</p>
            <div className="clm-a"><button type="button" className="clm-b" onClick={onClose}>Close</button></div>
          </>
        ) : (
          <form onSubmit={send} noValidate>
            <p className="clm-p"><b>{call.acronym}</b>: if you run this call, tell us who you are. Once we approve, it shows as a verified call and you manage it.</p>
            {last?.status === "rejected" && <p className="clm-no"><b>Your last request was not approved.</b>{last.reason ? ` Reason: ${last.reason}` : ""} You can send a new one.</p>}
            <label className="clm-l">Your name<input value={name} onChange={(e) => setName(e.target.value)} autoFocus /></label>
            <label className="clm-l">Your email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
            <label className="clm-l">Your role<select value={role} onChange={(e) => setRole(e.target.value)}>{CLAIM_ROLES.map((r) => <option key={r}>{r}</option>)}</select></label>
            <label className="clm-l">Anything that helps us check (optional)<textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="For example a link to the conference website or a committee page" /></label>
            {err && <p role="alert" className="clm-err">{err}</p>}
            <small className="clm-s">Design preview: the request goes to the Super Admin page opened in this browser.</small>
            <div className="clm-a"><button type="button" className="clm-g" onClick={onClose}>Cancel</button><button type="submit" className="clm-b">Send claim request</button></div>
          </form>
        )}
      </div>
    </div>,
    document.body,
  );
}
