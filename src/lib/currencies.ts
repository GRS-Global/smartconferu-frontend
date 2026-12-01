/* Every country's currency, for the currency pickers (payments). Built from the free `country-state-city` data (each country names its
   ISO 4217 currency), loaded only when a picker opens: the data is big. Names come from the browser (Intl.DisplayNames). What is
   stored is always the 3-letter code. */

export interface CurrencyOption {
  /** ISO 4217 code, e.g. "INR". */
  code: string;
  /** "Indian Rupee" */
  name: string;
  /** The countries that use it ("India", "Bhutan"…), for the search. */
  countries: string[];
  /** ISO alpha-2 code of the flag shown with it (its home country). */
  flag: string;
}

/** Currencies that belong to more than one country, and the flag that stands for them. */
const HOME_FLAG: Record<string, string> = { USD: "US", EUR: "EU", GBP: "GB", AUD: "AU", NZD: "NZ", XOF: "SN", XAF: "CM", XCD: "AG", INR: "IN", CHF: "CH", ZAR: "ZA", DKK: "DK", NOK: "NO" };

let cached: Promise<CurrencyOption[]> | null = null;

export function loadCurrencies(): Promise<CurrencyOption[]> {
  return (cached ??= import("country-state-city").then(({ Country }) => {
    let names: Intl.DisplayNames | null = null;
    try { names = new Intl.DisplayNames(["en"], { type: "currency" }); } catch { /* an old browser: the code is shown alone */ }
    const byCode = new Map<string, { countries: Array<{ name: string; iso: string }> }>();
    for (const c of Country.getAllCountries()) {
      // A few countries list two currencies ("USD,EUR"); each one counts.
      for (const raw of (c.currency ?? "").split(",")) {
        const code = raw.trim().toUpperCase();
        if (!/^[A-Z]{3}$/.test(code)) continue;
        const entry = byCode.get(code) ?? { countries: [] };
        entry.countries.push({ name: c.name, iso: c.isoCode });
        byCode.set(code, entry);
      }
    }
    return [...byCode.entries()]
      .map(([code, { countries }]) => {
        const named = names?.of(code);
        const home = HOME_FLAG[code] ?? countries.find((c) => code.startsWith(c.iso))?.iso ?? countries[0].iso;
        return { code, name: named && named !== code ? named : code, countries: countries.map((c) => c.name).sort((a, b) => a.localeCompare(b)), flag: home };
      })
      // A code the browser can't name isn't a real currency (the data lists "AAD" for Antarctica); without the names (an old
      // browser) every code stays.
      .filter((o) => !names || o.name !== o.code)
      .sort((a, b) => a.code.localeCompare(b.code));
  }).catch((e: unknown) => { cached = null; throw e; }));
}

/** The most used currencies of our conferences, listed first. */
export const COMMON_CURRENCIES = ["USD", "EUR", "INR", "GBP", "THB", "AUD", "SGD", "MYR", "AED", "JPY"];
