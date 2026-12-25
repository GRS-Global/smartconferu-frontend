import { ProfileAvatar, initialsOf } from "@/features/profile/components/profile-avatar";
import type { PoolReviewer } from "@/types/chair";

/** One committee member in a pick list: photo (or initials), name, email and affiliation. */
/** What the paper limit says about a reviewer for the papers being assigned: `full` = cannot take any (not tickable); `note` is shown under the name. */
export type PickLimit = { full: boolean; note: string; /** Room for only some of the selected papers: the rest would be refused. */ partial?: number } | null;

/** The "Maximum papers per reviewer" check for a bulk assignment: `load` papers now, `max` allowed, `count` papers about to be given. */
export function limitOf(load: number, max: number | null, count: number): PickLimit {
  if (max === null) return null;
  if (load >= max) return { full: true, note: `At the limit: ${load} of ${max} papers` };
  if (load + count > max) return { full: false, partial: max - load, note: `⚠ Only ${max - load} more paper${max - load === 1 ? "" : "s"} allowed (${load} of ${max} now). ${count - (max - load)} of the ${count} selected won't be assigned.` };
  return { full: false, note: `${load} of ${max} papers now` };
}

export function ReviewerPickLabel({ rev, limit = null }: { rev: PoolReviewer; limit?: PickLimit }) {
  const [first = "", last = ""] = rev.name.split(/\s+/);
  return (
    <span className="flex min-w-0 flex-1 items-start gap-2.5">
      <ProfileAvatar photoUrl={rev.photoUrl ?? ""} initials={initialsOf(first, last, rev.email)} size={36} />
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-1.5">
          <span className="text-[0.8125rem] font-semibold text-ink [overflow-wrap:anywhere]">{rev.name}</span>
          {rev.status === "invited" && <span style={{ background: "var(--warning-soft)", color: "#B45309" }} className="rounded px-1.5 text-[0.625rem] font-bold">Invited</span>}
        </span>
        <span title={rev.email} className="block truncate text-[0.6875rem] leading-snug text-ink-muted">{rev.email || "No email"}</span>
        {limit && <span style={limit.full ? { color: "var(--danger-ink)" } : limit.partial !== undefined ? { color: "#B45309", background: "var(--warning-soft)" } : { color: "var(--ink-muted)" }}  className={`mt-0.5 block text-[0.6875rem] font-semibold leading-snug ${limit.partial !== undefined ? "rounded px-1.5 py-0.5" : ""}`}>{limit.note}</span>}
        <span title={rev.affiliation || undefined} style={{ color: rev.affiliation ? "var(--ink-muted)" : "var(--ink-faint)" }} className="line-clamp-2 block text-[0.6875rem] leading-snug [overflow-wrap:anywhere]">{rev.affiliation || "Affiliation not set"}</span>
      </span>
    </span>
  );
}

/** The committee members whose name, email or affiliation contain the typed words (all of them when the box is empty). */
export function filterReviewers(list: PoolReviewer[], text: string): PoolReviewer[] {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return list;
  return list.filter((r) => { const hay = `${r.name} ${r.email} ${r.affiliation ?? ""}`.toLowerCase(); return words.every((w) => hay.includes(w)); });
}

export function ReviewerSearchBox({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder="Search reviewers by name, email or affiliation" aria-label="Search reviewers" className="mb-2 w-full rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none placeholder:text-slate-400 focus:border-primary" />;
}
