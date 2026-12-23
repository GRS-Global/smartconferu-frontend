import type { ReactNode } from "react";
import { CountryFlag } from "@/components/ui/country-flag";
import { countryCodeOf } from "@/lib/country-codes";

/** A country's name with its flag in front, for running text. No flag for a name that isn't in the list ("Other", or typed by hand). */
export function CountryName({ country, upper = false, flagSize = 12 }: { country: string; upper?: boolean; flagSize?: number }) {
  const code = countryCodeOf(country.trim());
  // The no-break space keeps the flag on the same line as the start of the name.
  return <>{code && <><span className="mr-[0.15em]"><CountryFlag code={code} size={flagSize} outline /></span>{"\u00a0"}</>}{upper ? country.toUpperCase() : country}</>;
}

/** "Pune, [flag] India": the parts of a place, ending with its country and flag. A city with the country's own name (Singapore) is shown once. */
export function PlaceName({ parts = [], country, empty = "", separator = ", ", upper = false, flagSize }: {
  parts?: (string | null | undefined)[];
  country?: string | null;
  empty?: ReactNode;
  separator?: string;
  upper?: boolean;
  flagSize?: number;
}) {
  const before = parts.filter((p): p is string => Boolean(p) && p !== country).join(separator);
  if (!before && !country) return <>{empty}</>;
  return <>{upper ? before.toUpperCase() : before}{before && country ? separator : ""}{country && <CountryName country={country} upper={upper} flagSize={flagSize} />}</>;
}
