import { Globe2 } from "lucide-react";
import * as Flags from "country-flag-icons/react/3x2";

type FlagComponent = (props: { title?: string; className?: string; style?: React.CSSProperties }) => React.ReactElement;
const FLAGS = Flags as unknown as Record<string, FlagComponent | undefined>;

/** Bundled SVG flag for an ISO alpha-2 code; a globe when there is none. `outline` draws a hairline round it, so a mostly white flag (Japan) shows on white. */
export function CountryFlag({ code, size = 14, outline = false }: { code: string; size?: number; outline?: boolean }) {
  const Flag = FLAGS[code.toUpperCase()];
  if (!Flag) return <Globe2 size={size} className="inline-block shrink-0 align-middle text-ink-faint" aria-hidden="true" />;
  return <Flag title="" className="inline-block shrink-0 rounded-[2px] align-middle" style={{ width: size * 1.33, height: size, boxShadow: outline ? "0 0 0 1px rgba(15,23,42,0.14)" : undefined }} />;
}
