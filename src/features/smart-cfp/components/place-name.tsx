import type { ReactNode } from "react";
import { CountryFlag } from "@/components/ui/country-flag";
import { countryCodeOf } from "@/lib/country-codes";

/** Smart CFP only: a country's name with its flag AFTER it ("United Arab Emirates 🇦🇪"). */
export function CountryName({ country, upper = false, flagSize = 12 }: { country: string; upper?: boolean; flagSize?: number }) {
  const code = countryCodeOf(country.trim());
  return <>{upper ? country.toUpperCase() : country}{code && <>{"\u00a0"}<span className="ml-[0.15em] inline-block align-middle"><CountryFlag code={code} size={flagSize} outline /></span></>}</>;
}

/** Smart CFP only: city, then country, then the country's flag ("Dubai, United Arab Emirates 🇦🇪"). */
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
