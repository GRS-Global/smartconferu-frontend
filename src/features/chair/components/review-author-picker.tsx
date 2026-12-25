"use client";

import { Check, Search, UserPlus } from "lucide-react";
import { useEffect, useState } from "react";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { isValidEmail } from "@/lib/email";
import { useDebounced } from "@/lib/use-debounced";
import { getChairService } from "@/services/chair";
import type { ReviewPerson, ReviewerSearch } from "@/types/chair";

/* "Who wrote this review?" on the chair's Add review page: the chair themselves, or someone who isn't on the paper yet. The chair searches by name or
   email (the reviewers of their conferences; anyone else with an account by the whole address) or types the details of someone new. */

/** Who the review is for: `added` when the chair typed them in as someone new. */
export interface ReviewAuthor extends ReviewPerson { added: boolean }

const FIELD = "w-full rounded-xl border-[1.5px] border-line bg-white px-3.5 py-2.5 text-sm outline-none placeholder:text-slate-400 focus:border-primary focus:ring-4 focus:ring-primary-soft";
const EMPTY: ReviewAuthor = { firstName: "", lastName: "", email: "", added: true };

/** The review can be sent for this person: a picked one, or a new one with a first name and a usable address. */
export const authorReady = (a: ReviewAuthor | null): a is ReviewAuthor => Boolean(a && a.firstName.trim() && isValidEmail(a.email));
export const authorName = (a: ReviewAuthor) => `${a.firstName} ${a.lastName}`.trim() || a.email;

export function ReviewAuthorPicker({ paperDbId, allowMe, other, author, disabled, onOther, onAuthor }: {
  paperDbId: string; /** The chair hasn't reviewed the paper themselves yet. */ allowMe: boolean; other: boolean; author: ReviewAuthor | null; disabled: boolean;
  onOther: (other: boolean) => void; onAuthor: (author: ReviewAuthor | null) => void;
}) {
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<{ q: string; data: ReviewerSearch | null; error: string } | null>(null);
  const adding = Boolean(author?.added);
  // While someone new is typed in, their address is looked up too: they may have an account already.
  const typed = adding ? (isValidEmail(author?.email) ? author!.email.trim() : "") : query.trim();
  const q = useDebounced(typed, 300);
  const active = other && (!author || adding);
  useEffect(() => {
    if (!active) return undefined;
    let live = true;
    void (async () => {
      try {
        const svc = await getChairService();
        if (!svc.searchReviewers) throw new Error("Reviews can't be added for someone else here.");
        const data = await svc.searchReviewers(paperDbId, q);
        if (live) setResult({ q, data, error: "" });
      } catch (e) { if (live) setResult({ q, data: null, error: e instanceof Error ? e.message : "Couldn't search." }); }
    })();
    return () => { live = false; };
  }, [active, paperDbId, q]);

  const current = result?.q === typed ? result : null;
  const people = current?.data?.people ?? [];
  const full = result?.data?.full ?? null;
  const known = adding && typed ? people.find((p) => p.email.toLowerCase() === typed.toLowerCase()) : undefined;
  const pick = (p: ReviewPerson) => onAuthor({ firstName: p.firstName.trim() || p.email, lastName: p.lastName, email: p.email, added: false });
  const addNew = () => {
    const t = query.trim();
    const words = t.split(/\s+/).filter(Boolean);
    onAuthor(t.includes("@") ? { ...EMPTY, email: t } : { ...EMPTY, firstName: words.length > 1 ? words.slice(0, -1).join(" ") : t, lastName: words.length > 1 ? words.at(-1)! : "" });
  };
  const set = (key: "firstName" | "lastName" | "email", v: string) => author && onAuthor({ ...author, [key]: v });

  return (
    <fieldset disabled={disabled} className="mb-4 min-w-0 rounded-xl border border-line bg-white px-5 py-4">
      <legend className="sr-only">Who wrote this review?</legend>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p aria-hidden="true" className="text-sm font-bold text-navy">Who wrote this review?</p>
        {allowMe && <SegmentedControl label="Who wrote this review?" options={[{ value: "me", label: "Me" }, { value: "other", label: "Another person" }]} value={other ? "other" : "me"} onChange={(v) => onOther(v === "other")} />}
      </div>

      {other && author && !adding && (
        <div className="mt-3 flex items-center gap-3 rounded-xl border border-line bg-canvas px-4 py-3">
          <Check size="1rem" aria-hidden="true" className="shrink-0 text-primary" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold text-ink">{authorName(author)}</span>
            <span className="block truncate text-xs text-ink-muted">{author.email}</span>
          </span>
          <button type="button" onClick={() => onAuthor(null)} className="tap cursor-pointer text-xs font-bold text-primary hover:underline">Change</button>
        </div>
      )}

      {other && !author && (
        <div className="mt-3">
          <div className="relative">
            <Search size="0.9375rem" aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-faint" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} autoComplete="off" placeholder="Search by name or email" aria-label="Search people by name or email" className={`${FIELD} pl-10`} />
          </div>
          {full && <p className="mt-2 text-xs font-medium text-warning-ink">{full}</p>}
          <div className="mt-2" aria-live="polite">
            {!current ? <p className="px-1 py-3 text-xs text-ink-faint">Searching…</p>
              : current.error ? <p role="alert" className="px-1 py-3 text-xs font-medium text-danger-ink">{current.error}</p>
              : people.length === 0 ? <p className="rounded-xl bg-canvas px-4 py-4 text-center text-xs text-ink-muted">{typed ? <>No one matches “{typed}”. To find someone outside your conferences, type their whole email address.</> : "This conference has no reviewers yet."}</p>
              : (
                <ul className="max-h-64 divide-y divide-muted overflow-y-auto rounded-xl border border-line">
                  {people.map((p) => (
                    <li key={p.email}>
                      <button type="button" disabled={Boolean(p.blocked)} onClick={() => pick(p)} className="flex w-full cursor-pointer flex-wrap items-center gap-x-3 gap-y-0.5 px-4 py-2.5 text-left transition-colors hover:bg-canvas disabled:cursor-not-allowed disabled:bg-canvas">
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold text-ink">{p.name}</span>
                          <span className="block truncate text-xs text-ink-muted">{p.email}{p.affiliation ? ` · ${p.affiliation}` : ""}</span>
                        </span>
                        {p.blocked ? <span className="max-w-full text-[0.6875rem] font-semibold text-danger-ink">This person {p.blocked}</span> : !p.onCommittee && <span className="text-[0.6875rem] text-ink-faint">Not a reviewer of this conference yet</span>}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
          </div>
          {!full && <button type="button" onClick={addNew} className="mt-3 inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold text-primary hover:underline"><UserPlus size="0.8125rem" aria-hidden="true" /> Add a new person</button>}
        </div>
      )}

      {other && author && adding && (
        <div className="mt-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="rev-first" className="mb-1.5 block text-[0.8125rem] font-semibold text-ink-soft">First name <span className="text-danger-ink">*</span></label>
              <input id="rev-first" value={author.firstName} maxLength={100} autoComplete="off" onChange={(e) => set("firstName", e.target.value)} className={FIELD} />
            </div>
            <div>
              <label htmlFor="rev-last" className="mb-1.5 block text-[0.8125rem] font-semibold text-ink-soft">Last name</label>
              <input id="rev-last" value={author.lastName} maxLength={100} autoComplete="off" onChange={(e) => set("lastName", e.target.value)} className={FIELD} />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="rev-email" className="mb-1.5 block text-[0.8125rem] font-semibold text-ink-soft">Email <span className="text-danger-ink">*</span></label>
              <input id="rev-email" type="email" value={author.email} maxLength={254} autoComplete="off" onChange={(e) => set("email", e.target.value)} placeholder="name@university.edu" className={FIELD} />
            </div>
          </div>
          <div aria-live="polite">
            {known && (known.blocked
              ? <p className="mt-2 text-xs font-medium text-danger-ink">{known.name} {known.blocked}.</p>
              : <p className="mt-2 text-xs text-ink-soft">This address belongs to <b>{known.name}</b>. <button type="button" onClick={() => pick(known)} className="cursor-pointer font-bold text-primary hover:underline">Use this person</button></p>)}
            {author.email.trim() && !isValidEmail(author.email) && <p className="mt-2 text-xs font-medium text-danger-ink">Enter a valid email address.</p>}
          </div>
          <button type="button" onClick={() => onAuthor(null)} className="mt-3 cursor-pointer text-xs font-bold text-primary hover:underline">Back to search</button>
        </div>
      )}
    </fieldset>
  );
}
