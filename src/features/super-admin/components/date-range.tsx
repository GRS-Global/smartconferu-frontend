"use client";
/* A "from – to" pair of date boxes for the filter bars of the Super Admin lists (either end can stay empty). Days are YYYY-MM-DD; the server reads them as UTC days. */
import { X } from "lucide-react";

export function DateRange({ label, from, to, onChange }: { label: string; from: string; to: string; onChange: (from: string, to: string) => void }) {
  const on = Boolean(from || to);
  return (
    <div className="flex min-w-0 items-center gap-1.5 max-lg:flex-wrap" role="group" aria-label={label}>
      <span className="text-[0.7813rem] font-semibold" style={{ color: "var(--text-muted)" }}>{label}</span>
      <input type="date" className="sa-input !w-auto" value={from} max={to || undefined} onChange={(e) => onChange(e.target.value, to)} aria-label={`${label} from`} />
      <span aria-hidden="true" style={{ color: "var(--text-faint)" }}>–</span>
      <input type="date" className="sa-input !w-auto" value={to} min={from || undefined} onChange={(e) => onChange(from, e.target.value)} aria-label={`${label} to`} />
      {on && (
        <button type="button" className="sa-icon-btn cursor-pointer" aria-label={`Clear ${label.toLowerCase()} dates`} title="Clear dates" onClick={() => onChange("", "")}>
          <X size="0.875rem" />
        </button>
      )}
    </div>
  );
}
