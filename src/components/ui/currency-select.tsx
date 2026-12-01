"use client";

import { useEffect, useMemo, useState } from "react";
import { INPUT_CLASS } from "@/components/ui/field";
import { SearchableSelect, type SelectItem } from "@/components/ui/searchable-select";
import { COMMON_CURRENCIES, loadCurrencies, type CurrencyOption } from "@/lib/currencies";

/* A searchable list of every country's currency (the country picker's look): its code with a flag, the most used ones first; typing a
   code, a currency name or a country ("India") finds it. The value is the 3-letter code. */

interface CurrencySelectProps {
  value: string;
  onChange: (code: string) => void;
  id?: string;
  invalid?: boolean;
  describedBy?: string;
  disabled?: boolean;
  /** Classes of the wrapper (its width when it sits beside another box). */
  wrapperClassName?: string;
  /** Extra classes of the closed button (e.g. square corners where it joins an amount box). */
  triggerClassName?: string;
}

export function CurrencySelect({ value, onChange, id, invalid, describedBy, disabled, wrapperClassName, triggerClassName }: CurrencySelectProps) {
  const [options, setOptions] = useState<CurrencyOption[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let cancelled = false;
    loadCurrencies().then((o) => { if (!cancelled) setOptions(o); }).catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, []);

  const items = useMemo<SelectItem[]>(() => {
    if (!options) return [];
    const rank = (code: string) => { const i = COMMON_CURRENCIES.indexOf(code); return i < 0 ? COMMON_CURRENCIES.length : i; };
    return [...options]
      .sort((a, b) => rank(a.code) - rank(b.code) || a.code.localeCompare(b.code))
      .map((o) => ({
        key: o.code,
        // Only the code is shown; the name and the countries are for the search.
        label: o.code,
        flag: o.flag,
        search: `${o.code} ${o.name} ${o.countries.join(" ")}`.toLowerCase(),
      }));
  }, [options]);

  // Without the list (it couldn't load) the code can still be typed.
  if (failed) {
    return <div className={wrapperClassName}><input id={id} value={value} maxLength={3} disabled={disabled} aria-invalid={invalid} aria-describedby={describedBy} onChange={(e) => onChange(e.target.value.toUpperCase())} placeholder="USD" className={`${INPUT_CLASS} uppercase ${triggerClassName ?? ""}`} /></div>;
  }
  const chosen = items.find((i) => i.key === value);
  return (
    <SearchableSelect
      id={id} ariaLabel="Currency" ariaInvalid={invalid} ariaDescribedBy={describedBy} disabled={disabled || !options}
      items={items} selectedKey={value} onPick={(i) => onChange(i.key)}
      matches={(i, q) => (i.search ?? i.label.toLowerCase()).includes(q)}
      triggerContent={chosen?.label ?? (value || (options ? "Currency" : "…"))}
      triggerFlag={chosen?.flag} muted={!value}
      searchPlaceholder="Search currency or country..."
      triggerClassName={`${INPUT_CLASS} gap-2 data-[invalid=true]:border-danger ${triggerClassName ?? ""}`}
      popoverClassName="left-0 mt-1.5 w-56"
      className={wrapperClassName}
      listClassName="max-h-64"
    />
  );
}
