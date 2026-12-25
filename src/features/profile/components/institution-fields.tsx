"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { searchInstitutionsOnServer, useMasterDataVersion } from "@/lib/master-data";
import { Combobox, type ComboOption } from "@/components/ui/combobox";
import { findDepartment, normalizeInstitution, institutionDepartments, normalizeDepartment, searchInstitutions, findInstitution } from "@/lib/institutions";
import type { InstitutionValue } from "../affiliations";

interface InstitutionPickerProps {
  id: string;
  ariaLabel?: string;
  value: InstitutionValue;
  onChange: (v: InstitutionValue) => void;
  placeholder?: string;
  invalid?: boolean;
  describedBy?: string;
  inputClassName?: string;
}

/** Search the approved institution list; a name that isn't in it is used as typed and saved as "pending". */
export function InstitutionPicker({ id, ariaLabel, value, onChange, placeholder = "Search your institute, e.g. IIT", invalid, describedBy, inputClassName }: InstitutionPickerProps) {
  useMasterDataVersion("institutions"); // render again when the Super Admin's lists arrive from the backend
  const typed = value.name.trim();
  useEffect(() => { const t = setTimeout(() => { void searchInstitutionsOnServer(typed); }, 250); return () => clearTimeout(t); }, [typed]);
  // Typed by a short form ("GTU"): the list shows the full name, with the short form that matched next to the country.
  const q = normalizeInstitution(typed);
  const options: ComboOption<InstitutionValue>[] = searchInstitutions(typed).map((i) => {
    const hit = q && normalizeInstitution(i.name) !== q ? i.aliases.find((a) => normalizeInstitution(a).includes(q)) : undefined;
    return { key: i.id, label: i.name, detail: [hit, i.country].filter(Boolean).join(" · "), value: { name: i.name, institutionId: i.id, pending: false } };
  });
  const unknown = typed !== "" && !findInstitution(typed);
  return (
    <div>
      <Combobox
        id={id}
        ariaLabel={ariaLabel}
        text={value.name}
        onTextChange={(name) => onChange({ name, institutionId: null, pending: false })}
        options={options}
        onSelect={(o) => onChange(o.value)}
        placeholder={placeholder}
        invalid={invalid}
        describedBy={describedBy}
        inputClassName={inputClassName}
        emptyHint="Not in our list — it will be used as typed and checked by our team."
      />
      {unknown && options.length === 0 && <p className="mt-1 text-[0.6875rem] text-ink-muted">Not in our list — it will be used as typed and checked by our team.</p>}
    </div>
  );
}

interface DepartmentsPickerProps {
  id: string;
  ariaLabel?: string;
  institution: InstitutionValue;
  value: string[];
  onChange: (v: string[]) => void;
  placeholder?: string;
  /** Classes of the box around the tags (looks like the form's other boxes). */
  boxClassName?: string;
}

/** The institute's departments are one level of the list: when the institute changes, keep only the ones it also lists. */
export function keepDepartmentsOf(institution: InstitutionValue, departments: string[]): string[] {
  const inst = institution.institutionId ? institution : (() => { const f = findInstitution(institution.name); return f ? { ...institution, institutionId: f.id } : institution; })();
  return departments.flatMap((d) => {
    const listed = inst.institutionId ? findDepartment(inst.institutionId, d) : null;
    return listed ? [listed] : [];
  });
}

/** Several departments as tags: the institute's listed departments to tick (shown on click, narrowed by typing),
 *  and any other one typed and added with Enter (used as typed, checked by our team). */
export function DepartmentsPicker({ id, ariaLabel = "Departments", institution, value, onChange, placeholder = "Department (optional)", boxClassName }: DepartmentsPickerProps) {
  useMasterDataVersion("institutions"); // render again when the Super Admin's lists arrive from the backend
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const listId = useId();
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const inst = institution.institutionId ? institution : (() => { const f = findInstitution(institution.name); return f ? { ...institution, institutionId: f.id } : institution; })();
  const listed = institutionDepartments(inst.institutionId);
  const typed = text.trim();
  const q = normalizeDepartment(typed);
  const chosen = new Set(value.map(normalizeDepartment));
  const options = listed.filter((d) => !q || normalizeDepartment(d).includes(q) || d.toLowerCase().includes(typed.toLowerCase()));
  const exact = typed ? listed.find((d) => normalizeDepartment(d) === q) : undefined;
  const canAddTyped = Boolean(typed) && !exact && !chosen.has(q);
  const shown = open && (options.length > 0 || canAddTyped);
  const activeIndex = Math.min(active, Math.max(options.length - 1, 0));
  const unlisted = value.filter((d) => !listed.some((l) => normalizeDepartment(l) === normalizeDepartment(d)));

  const toggle = (d: string) => {
    onChange(chosen.has(normalizeDepartment(d)) ? value.filter((x) => normalizeDepartment(x) !== normalizeDepartment(d)) : [...value, d]);
    setText("");
    inputRef.current?.focus();
  };
  const addTyped = () => {
    if (!typed) return;
    if (exact) {
      if (!chosen.has(normalizeDepartment(exact))) onChange([...value, exact]);
    } else if (!chosen.has(q)) onChange([...value, typed]);
    setText("");
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); setActive((i) => (i + 1) % Math.max(options.length, 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setOpen(true); setActive((i) => (i - 1 + options.length) % Math.max(options.length, 1)); }
    else if (e.key === "Enter") {
      e.preventDefault();
      // The highlighted listed department, else the typed name as it is.
      if (shown && options[activeIndex]) toggle(options[activeIndex]);
      else addTyped();
    } else if (e.key === "Backspace" && !text && value.length) onChange(value.slice(0, -1));
    else if (e.key === "Escape" && open) { e.preventDefault(); e.stopPropagation(); setOpen(false); }
  };

  return (
    <div>
      <div className="relative">
        <div
          className={cn("flex min-h-[2.875rem] w-full cursor-text flex-wrap items-center gap-1.5 rounded-lg border-[1.5px] border-line bg-white px-2.5 py-1.5 text-sm focus-within:border-primary", boxClassName)}
          onClick={() => { inputRef.current?.focus(); setOpen(true); }}
        >
          {value.map((d) => (
            <span key={d} className="inline-flex max-w-full min-w-0 items-center gap-1 rounded-full bg-primary-soft py-1 pl-2.5 pr-1.5 text-[0.7813rem] font-medium text-primary">
              <span className="truncate" title={d}>{d}</span>
              <button type="button" aria-label={`Remove ${d}`} className="shrink-0 rounded-full p-0.5 hover:bg-white/60" onMouseDown={(e) => e.preventDefault()} onClick={(e) => { e.stopPropagation(); onChange(value.filter((x) => x !== d)); }}>
                <X size="0.75rem" aria-hidden="true" />
              </button>
            </span>
          ))}
          <input
            ref={inputRef}
            id={id}
            aria-label={ariaLabel}
            role="combobox"
            aria-expanded={shown}
            aria-controls={shown ? listId : undefined}
            aria-activedescendant={shown && options[activeIndex] ? `${listId}-${activeIndex}` : undefined}
            aria-autocomplete="list"
            autoComplete="off"
            value={text}
            placeholder={value.length ? "Add another…" : placeholder}
            onChange={(e) => { setText(e.target.value); setOpen(true); setActive(0); }}
            onFocus={() => { if (closeTimer.current) clearTimeout(closeTimer.current); setOpen(true); }}
            onBlur={() => { closeTimer.current = setTimeout(() => { setOpen(false); addTyped(); }, 120); }}
            onKeyDown={onKeyDown}
            className="min-w-[8.75rem] flex-1 bg-transparent px-1 py-1 text-sm text-ink outline-none placeholder:text-slate-400"
          />
        </div>
        {shown && (
          <ul id={listId} role="listbox" aria-multiselectable="true" className="absolute left-0 right-0 top-full z-30 mt-1 max-h-60 overflow-y-auto rounded-xl border border-line bg-white p-1 shadow-pop">
            {options.length > 0 && !typed && <li role="presentation" className="px-3 pb-1 pt-1.5 text-[0.6875rem] font-bold uppercase tracking-[0.04em] text-ink-muted">{inst.name ? `${inst.name}’s departments` : "Departments"}</li>}
            {options.map((d, i) => {
              const on = chosen.has(normalizeDepartment(d));
              return (
                <li
                  key={d}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={on}
                  onMouseDown={(e) => { e.preventDefault(); toggle(d); }}
                  onMouseEnter={() => setActive(i)}
                  className={cn("flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-[0.8125rem]", i === activeIndex ? "bg-primary-soft text-primary" : "text-ink-soft")}
                >
                  <span className={cn("flex h-4 w-4 shrink-0 items-center justify-center rounded border-[1.5px]", on ? "border-primary bg-primary text-white" : "border-line bg-white")} aria-hidden="true">
                    {on && <Check size="0.6875rem" strokeWidth={3} />}
                  </span>
                  <span className="min-w-0 flex-1 truncate font-semibold">{d}</span>
                </li>
              );
            })}
            {canAddTyped && (
              <li role="presentation" onMouseDown={(e) => { e.preventDefault(); addTyped(); }} className="cursor-pointer rounded-lg px-3 py-2 text-[0.8125rem] text-ink-soft hover:bg-primary-soft hover:text-primary">
                Add “{typed}” <span className="text-[0.6875rem] text-ink-muted">— press Enter</span>
              </li>
            )}
          </ul>
        )}
      </div>
      {unlisted.length > 0 && inst.institutionId && (
        <p className="mt-1 text-[0.6875rem] text-ink-muted">
          {unlisted.length === 1 ? `“${unlisted[0]}” is not one of this institute’s listed departments` : `${unlisted.length} are not on this institute’s list`} — used as typed and checked by our team.
        </p>
      )}
    </div>
  );
}
