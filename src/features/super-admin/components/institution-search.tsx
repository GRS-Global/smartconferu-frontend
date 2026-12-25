"use client";

import { Check, Loader2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { findInstitutions, type Institution } from "../services";
import { useDebounced } from "../use-paged-list";

/** Picks one institution from the list by searching it (the server answers with the 20 best matches): the list can hold thousands, so it is never read whole.
 *  `value` is the chosen one; typing shows matches below the box. */
export function InstitutionSearchSelect({ value, onChange, excludeId, placeholder = "Search by name or short form" }: {
  value: { id: string; name: string } | null;
  onChange: (next: { id: string; name: string } | null) => void;
  excludeId?: string;
  placeholder?: string;
}) {
  const [typed, setTyped] = useState("");
  const q = useDebounced(typed.trim(), 250);
  const [found, setFound] = useState<{ q: string; rows: Institution[]; failed: boolean } | null>(null);
  useEffect(() => {
    if (q.length < 2) return;
    let live = true;
    findInstitutions(q).then(
      (rows) => { if (live) setFound({ q, rows, failed: false }); },
      () => { if (live) setFound({ q, rows: [], failed: true }); },
    );
    return () => { live = false; };
  }, [q]);

  if (value) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-[0.8438rem] font-semibold" style={{ background: "var(--muted)", color: "var(--text)" }}>
        <span className="flex min-w-0 items-center gap-2"><Check size="0.9375rem" aria-hidden="true" style={{ color: "var(--success)" }} /><span className="truncate">{value.name}</span></span>
        <button type="button" onClick={() => onChange(null)} aria-label="Choose another institution" className="inline-flex shrink-0 cursor-pointer items-center gap-1 text-[0.7813rem] font-semibold" style={{ color: "var(--primary)" }}>
          <X size="0.8125rem" aria-hidden="true" />Change
        </button>
      </div>
    );
  }
  const waiting = typed.trim().length >= 2 && (q !== typed.trim() || found?.q !== q);
  const rows = found && found.q === q && q.length >= 2 ? found.rows.filter((i) => i.id !== excludeId) : [];
  return (
    <div>
      <input className="sa-input" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={placeholder} aria-label="Search institutions" />
      <div className="mt-2 max-h-56 overflow-y-auto rounded-xl" style={{ border: typed.trim().length >= 2 ? "1px solid var(--border)" : undefined }} aria-live="polite">
        {typed.trim().length < 2 ? null : waiting ? (
          <p className="flex items-center gap-2 px-3.5 py-3 text-[0.8125rem]" style={{ color: "var(--text-muted)" }}><Loader2 size="0.875rem" className="animate-spin" aria-hidden="true" />Searching…</p>
        ) : found?.failed ? (
          <p className="px-3.5 py-3 text-[0.8125rem]" style={{ color: "var(--danger)" }}>Couldn&apos;t search. Try again.</p>
        ) : rows.length === 0 ? (
          <p className="px-3.5 py-3 text-[0.8125rem]" style={{ color: "var(--text-muted)" }}>No active institution matches “{typed.trim()}”.</p>
        ) : (
          rows.map((i) => (
            <button key={i.id} type="button" onClick={() => onChange({ id: i.id, name: i.name })} className="block w-full cursor-pointer px-3.5 py-2.5 text-left text-[0.8438rem] hover:bg-[var(--muted)]" style={{ borderBottom: "1px solid var(--border)" }}>
              <span className="font-semibold" style={{ color: "var(--text)" }}>{i.name}</span>
              {(i.city || i.country) && <span className="ml-2 text-[0.75rem]" style={{ color: "var(--text-muted)" }}>{[i.city, i.country].filter(Boolean).join(", ")}</span>}
            </button>
          ))
        )}
      </div>
    </div>
  );
}
