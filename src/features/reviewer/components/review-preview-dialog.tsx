"use client";

import { FileCheck, KeyRound, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import type { ReviewValues } from "@/types/reviewer";
import { isFieldAnswered, type ReviewSection } from "../form-schema";
import { ReviewText } from "./review-text-view";

const CONFIDENTIAL = ["f-score", "f-to-chair"];

/** The last look before a review is sent: every answer as the chair will read it. Nothing is sent until the second button is pressed. */
export function ReviewPreviewDialog({ open, form, values, description, submitLabel, onSubmit, onClose }: { open: boolean; form: ReviewSection[]; values: ReviewValues; description: string; submitLabel: string; onSubmit: () => void; onClose: () => void }) {
  return (
    <Dialog open={open} onClose={onClose} title="Check your review" description={description} size="xl">
      <div className="max-h-[60vh] space-y-5 overflow-y-auto pr-1">
        {form.filter((s) => s.fields.length).map((s) => (
          <section key={s.id}>
            <h3 className="mb-2 text-sm font-bold text-navy">{s.name}</h3>
            <dl className="divide-y divide-muted rounded-xl border border-line px-4">
              {s.fields.map((f) => {
                const v = values[f.id];
                const none = !isFieldAnswered(v) || (f.type === "score" && !Number(v));
                const long = f.type === "long_text" && !none;
                return (
                  <div key={f.id} className={long ? "py-3" : "flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2.5"}>
                    <dt className="flex items-center gap-2 text-xs font-semibold text-ink-muted">{f.label}{CONFIDENTIAL.includes(f.id) && <span className="inline-flex items-center gap-1 rounded bg-muted px-1.5 py-0.5 text-[0.6875rem] font-bold"><KeyRound size="0.5625rem" aria-hidden="true" /> Confidential</span>}</dt>
                    <dd className={long ? "mt-1 text-sm leading-relaxed text-ink" : "text-sm font-bold text-navy"}>
                      {none ? <span className="font-normal text-ink-faint">Not answered</span> : f.type === "long_text" ? <ReviewText value={String(v)} /> : f.type === "score" ? `${Number(v)} / ${f.max ?? 5}` : String(v)}
                    </dd>
                  </div>
                );
              })}
            </dl>
          </section>
        ))}
      </div>
      <div className="mt-5 flex flex-wrap justify-end gap-2 border-t border-line pt-4">
        <Button variant="outline" onClick={onClose}><Pencil size="0.875rem" aria-hidden="true" /> Go back and edit</Button>
        <Button onClick={onSubmit}><FileCheck size="0.9375rem" aria-hidden="true" /> {submitLabel}</Button>
      </div>
    </Dialog>
  );
}
