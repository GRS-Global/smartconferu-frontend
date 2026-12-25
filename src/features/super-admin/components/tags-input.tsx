"use client";
/* A box of tags: each name is a chip with ×. Type a name and press Enter or a comma to add it; pasting
   "GTU, G.T.U, GTU Ahmedabad" adds three; Backspace in the empty box takes the last one back.
   `locked` tags are shown but can't be removed (e.g. the spellings members typed).
   `suggestions` (e.g. from the AI) are shown underneath as "+ name": a click adds one, "Add all" adds every one. */
import { useState, type ReactNode } from "react";
import { Plus, X } from "lucide-react";

const key = (s: string) => s.trim().toLowerCase();

export function TagsInput({
  label,
  value,
  onChange,
  locked = [],
  placeholder = "Add a name, then press Enter",
  hint,
  suggestions = [],
  suggestionsLabel = "Suggested",
}: {
  label: string;
  value: string[];
  onChange: (v: string[]) => void;
  locked?: string[];
  placeholder?: string;
  hint?: ReactNode;
  suggestions?: string[];
  suggestionsLabel?: string;
}) {
  const [draft, setDraft] = useState("");
  const taken = new Set([...locked, ...value].map(key));
  const offered = suggestions.filter((s, i) => s.trim() && !taken.has(key(s)) && suggestions.findIndex((x) => key(x) === key(s)) === i);

  const add = (text: string) => {
    const next = [...value];
    const seen = new Set([...locked, ...value].map(key));
    for (const part of text.split(/[,\n]/)) {
      const v = part.trim();
      if (v && !seen.has(key(v))) {
        seen.add(key(v));
        next.push(v);
      }
    }
    if (next.length !== value.length) onChange(next);
  };
  const commit = () => {
    add(draft);
    setDraft("");
  };

  return (
    <div className="mb-4">
      <span className="mb-1.5 block text-[0.8125rem] font-semibold" style={{ color: "var(--text)" }}>
        {label}
      </span>
      <div className="flex min-w-0 flex-wrap gap-1.5 rounded-lg bg-white p-2" style={{ border: "1px solid var(--border)" }}>
        {locked.map((n) => (
          <span key={`l-${n}`} className="max-w-full truncate rounded-full px-2.5 py-1 text-[0.7813rem]" style={{ background: "var(--muted)", color: "var(--text)" }} title={`${n} — a spelling members typed, always kept`}>
            {n}
          </span>
        ))}
        {value.map((n) => (
          <span key={`v-${n}`} className="inline-flex max-w-full min-w-0 items-center gap-1 rounded-full py-1 pl-2.5 pr-1.5 text-[0.7813rem]" style={{ background: "var(--primary-soft)", color: "var(--primary)" }}>
            <span className="truncate" title={n}>
              {n}
            </span>
            <button type="button" aria-label={`Remove ${n}`} className="shrink-0 cursor-pointer rounded-full p-0.5 hover:bg-white/60" onClick={() => onChange(value.filter((x) => x !== n))}>
              <X size="0.75rem" />
            </button>
          </span>
        ))}
        <input
          className="min-w-[10rem] flex-1 px-1 py-1 text-[0.8125rem] outline-none"
          value={draft}
          onChange={(e) => {
            const v = e.target.value;
            // A comma typed or pasted closes the name(s) before it.
            if (v.includes(",")) {
              const parts = v.split(",");
              add(parts.slice(0, -1).join(","));
              setDraft(parts[parts.length - 1]);
            } else setDraft(v);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              commit();
            } else if (e.key === "Backspace" && !draft && value.length) {
              onChange(value.slice(0, -1));
            }
          }}
          onBlur={commit}
          placeholder={value.length || locked.length ? "Add another…" : placeholder}
          aria-label={`Add to ${label}`}
        />
      </div>
      {hint && (
        <span className="mt-1 block text-[0.75rem]" style={{ color: "var(--text-muted)" }}>
          {hint}
        </span>
      )}
      {offered.length > 0 && (
        <div className="mt-2.5 rounded-lg p-2.5" style={{ background: "#FAFAFF", border: "1px dashed var(--border)" }}>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <span className="text-[0.75rem] font-semibold" style={{ color: "var(--text-muted)" }}>
              {suggestionsLabel}
            </span>
            <button type="button" className="cursor-pointer text-[0.75rem] font-semibold hover:underline" style={{ color: "var(--primary)" }} onClick={() => onChange([...value, ...offered])}>
              Add all
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {offered.map((s) => (
              <button
                key={s}
                type="button"
                title={`Add “${s}”`}
                onClick={() => onChange([...value, s])}
                className="inline-flex max-w-full min-w-0 cursor-pointer items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[0.7813rem] hover:bg-[var(--primary-soft)]"
                style={{ border: "1px dashed var(--primary)", color: "var(--primary)" }}
              >
                <Plus size="0.75rem" className="shrink-0" aria-hidden="true" />
                <span className="truncate">{s}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
