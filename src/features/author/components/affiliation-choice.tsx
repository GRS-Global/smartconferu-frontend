"use client";

import { Building2 } from "lucide-react";
import { useState } from "react";
import { Dialog } from "@/components/ui/dialog";
import type { AuthorChoice } from "@/types/author-submission";

const PRIMARY = "inline-flex h-11 items-center justify-center rounded-xl bg-primary px-6 text-sm font-bold text-white transition-colors hover:bg-primary-hover";
const GHOST = "inline-flex h-11 items-center justify-center rounded-xl border border-line-strong bg-white px-5 text-sm font-semibold text-ink-soft transition-colors hover:bg-canvas";

export interface AffiliationChoiceRequest { key: number; who: string; options: AuthorChoice[] }

const placeOf = (o: AuthorChoice) => [o.city, o.country].filter(Boolean).join(", ");

/** The choices of one request; it starts again (the account's primary one selected) for every new request, because the parent gives it a new key. */
function Options({ request, onPick, onSkip }: { request: AffiliationChoiceRequest; onPick: (r: AffiliationChoiceRequest, option: AuthorChoice) => void; onSkip: () => void }) {
  const [index, setIndex] = useState(0);
  return (
    <>
      <div role="radiogroup" aria-label="Affiliations" className="space-y-2.5">
        {request.options.map((o, i) => {
          const on = index === i;
          return (
            <button key={`${o.institution}-${i}`} type="button" role="radio" aria-checked={on} onClick={() => setIndex(i)} className={`flex w-full items-start gap-3 rounded-xl border px-4 py-3 text-left transition-colors ${on ? "border-primary bg-primary-soft" : "border-line bg-white hover:bg-canvas"}`}>
              <span aria-hidden="true" className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 ${on ? "border-primary" : "border-line-strong"}`}>{on && <span className="h-2 w-2 rounded-full bg-primary" />}</span>
              <span className="min-w-0">
                <span className="flex flex-wrap items-center gap-2 text-sm font-bold text-navy">{o.institution}{o.primary && <span className="rounded-full bg-white px-2 py-0.5 text-[0.6563rem] font-bold text-primary">Primary</span>}</span>
                {(o.department || placeOf(o)) && <span className="mt-0.5 block text-xs text-ink-muted">{[o.department, placeOf(o)].filter(Boolean).join(" · ")}</span>}
              </span>
            </button>
          );
        })}
      </div>
      <div className="mt-5 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
        <button type="button" onClick={onSkip} className={GHOST}>Skip, I&apos;ll type it</button>
        <button type="button" onClick={() => onPick(request, request.options[index])} className={PRIMARY}>Use this affiliation</button>
      </div>
    </>
  );
}

/** An author who has more than one current affiliation on their account (you, or a co-author whose address is an account): which one goes on this paper?
 *  The account's primary one is pre-selected. Skipping leaves the author's fields as they are, to be typed by hand. */
export function AffiliationChoiceDialog({ request, onPick, onSkip }: { request: AffiliationChoiceRequest | null; onPick: (r: AffiliationChoiceRequest, option: AuthorChoice) => void; onSkip: () => void }) {
  const description = request ? `${request.who === "you" ? "You have" : `${request.who} has`} more than one affiliation on ${request.who === "you" ? "your" : "their"} account. Choose the one to use on this paper.` : "";
  return (
    <Dialog open={request !== null} onClose={onSkip} size="md" icon={Building2} title="Which affiliation for this paper?" description={description}>
      {request && <Options key={`${request.key}-${request.who}`} request={request} onPick={onPick} onSkip={onSkip} />}
    </Dialog>
  );
}
