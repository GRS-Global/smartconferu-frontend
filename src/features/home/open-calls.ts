import { api } from "@/lib/api-client";
import { DATA_SOURCE } from "@/lib/config";
import { formatDateRange } from "@/lib/dates";

/* The home page's book and bookshelf: Calls for Papers that are open right now (`GET /public/cfps`, no sign-in), soonest deadline first. */

interface DirectoryEntryDto {
  slug: string; acronym: string; title: string; about: string | null; mode: string | null; city: string | null; country: string | null;
  primaryArea: string | null; secondaryArea: string | null; startDate: string | null; endDate: string | null; submissionDeadline: string | null;
  cfpPage: string | null;
}

export interface OpenCall {
  slug: string;
  acronym: string;
  title: string;
  about: string;
  /** "12–14 Mar 2027", or "" when the dates aren't set. */
  dates: string;
  /** "Pune, India", else "Online" / "Hybrid" / "In person", else "". */
  where: string;
  city: string;
  /** "" for an online call: then `where` says so. */
  country: string;
  areas: string[];
  /** "17 Feb 2027", or "" when there is no deadline. */
  deadline: string;
  year: string;
  /** Where to read the call: its public page, else the submission page. */
  href: string;
  /** Whether `href` is the public Call for Papers page (else it is the submission page). */
  hasPage: boolean;
}

const MODES: Record<string, string> = { physical: "In person", in_person: "In person", virtual: "Online", online: "Online", hybrid: "Hybrid" };

function toOpenCall(c: DirectoryEntryDto): OpenCall {
  const place = [c.city, c.country].map((p) => p?.trim()).filter(Boolean).join(", ");
  const mode = c.mode ? (MODES[c.mode.toLowerCase()] ?? c.mode.charAt(0).toUpperCase() + c.mode.slice(1)) : "";
  const start = c.startDate?.slice(0, 10) ?? "";
  const end = c.endDate?.slice(0, 10) || start;
  const deadline = c.submissionDeadline?.slice(0, 10) ?? "";
  return {
    slug: c.slug,
    acronym: c.acronym,
    title: c.title,
    about: c.about?.trim() ?? "",
    dates: start ? formatDateRange(start, end) : "",
    where: place || mode,
    city: c.city?.trim() ?? "",
    country: c.country?.trim() ?? "",
    areas: [c.primaryArea, c.secondaryArea].map((a) => a?.trim() ?? "").filter(Boolean),
    deadline: deadline ? formatDateRange(deadline, deadline) : "",
    year: start.slice(0, 4),
    href: c.cfpPage ? `/cfp/${encodeURIComponent(c.cfpPage)}` : `/submit/${encodeURIComponent(c.slug)}`,
    hasPage: Boolean(c.cfpPage),
  };
}

/** Open calls, or [] when the site has no backend (mock / sample mode) or it can't be reached: the page then shows its "your conference" pages. */
export async function loadOpenCalls(signal?: AbortSignal): Promise<OpenCall[]> {
  if (DATA_SOURCE !== "api") return [];
  try {
    return (await api<DirectoryEntryDto[]>("/public/cfps", { auth: false, signal })).map(toOpenCall);
  } catch {
    return [];
  }
}
