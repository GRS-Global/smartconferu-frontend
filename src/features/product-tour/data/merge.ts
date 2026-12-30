import type { CategoryId, TourModule } from "./types";

/** The same thing was described in two or three places (found separately in the code). These groups fold them into ONE module: the first id keeps its text, the others add their features, roles, links and routes. */
interface Group { into: string; absorb: string[]; name?: string; summary?: string; category?: CategoryId }

export const MERGES: Group[] = [
  { into: "certificates", absorb: ["certificates-and-flyer"], name: "Certificates", summary: "Design, send and verify certificates. Built, but switched off for now." },
  { into: "speaker-flyer-and-feedback", absorb: ["speaker-flyer", "author-feedback"], name: "Speaker Flyer and Feedback", summary: "Chair Speaker Flyer, author My flyer and author Feedback. All switched off; the flyer has no backend yet." },
  { into: "publishing-and-receipts", absorb: ["account-extras"], name: "Account extras: Publish with Us, Preprints, Slides, Receipts", summary: "Account extras for publishing and payment receipts, plus the CFP watchlist and proposals. Switched off." },
  { into: "coming-soon-menu-items", absorb: ["programme-and-payment", "smart-cfp-achievements"], name: "Announced, not built yet", summary: "My Achievements, the chair Program, Payment, Communications and the Committee workspace are announced as Soon." },
  { into: "system-notice", absorb: ["super-admin-system-notice"], name: "System update notice" },
  { into: "platform-settings", absorb: ["super-admin-platform-settings"], name: "Platform settings" },
  { into: "super-admin-console", absorb: ["super-admin-dashboard"], name: "Super Admin console and Dashboard" },
  { into: "email-engine", absorb: ["email-queue"], name: "Email engine and queue", category: "platform" },
  { into: "smart-assist-review", absorb: ["ai-smart-assist-review"] },
  { into: "setup-checklist-tour", absorb: ["guided-tours"], name: "Setup checklist and guided tour" },
  { into: "license-extension", absorb: ["super-admin-license-extensions"], name: "Licence and extension requests", category: "conference" },
  { into: "notification-preferences", absorb: ["sms-whatsapp-alerts"], name: "Notification preferences and SMS alerts" },
  { into: "paper-ai-tools", absorb: ["ai-paper-summary", "ai-ask-about-paper"] },
];

/** Category fixes for modules that were filed under the wrong area. */
const RECATEGORISE: Record<string, CategoryId> = { "activity-logs": "conference", "background-jobs": "platform", "realtime-live-updates": "platform", "file-storage": "platform" };

/** old id -> id it was merged into (so links that still use the old id resolve). */
export const MERGED_INTO: Record<string, string> = Object.fromEntries(MERGES.flatMap((g) => g.absorb.map((a) => [a, g.into])));

const uniq = <T,>(xs: T[], key: (x: T) => string = (x) => String(x)) => { const s = new Set<string>(); return xs.filter((x) => { const k = key(x).toLowerCase(); return s.has(k) ? false : (s.add(k), true); }); };

/** Drops repeated ids, then folds the groups above. Order follows the first occurrence. */
export function buildModules(all: TourModule[]): TourModule[] {
  const seen = new Set<string>();
  const list = all.filter((m) => (seen.has(m.id) ? false : (seen.add(m.id), true)));
  const byId = new Map(list.map((m) => [m.id, m]));
  const gone = new Set<string>();
  for (const g of MERGES) {
    const base = byId.get(g.into);
    if (!base) continue;
    const others = g.absorb.map((id) => byId.get(id)).filter((m): m is TourModule => Boolean(m));
    for (const o of others) gone.add(o.id);
    byId.set(base.id, {
      ...base,
      name: g.name ?? base.name,
      summary: g.summary ?? base.summary,
      category: g.category ?? base.category,
      roles: uniq([...base.roles, ...others.flatMap((o) => o.roles)]),
      features: uniq([...base.features, ...others.flatMap((o) => o.features)]),
      connects: uniq([...base.connects, ...others.flatMap((o) => o.connects)]).filter((c) => c !== base.id && !g.absorb.includes(c)),
      routes: uniq([...(base.routes ?? []), ...others.flatMap((o) => o.routes ?? [])]),
    });
  }
  return list.filter((m) => !gone.has(m.id)).map((m) => { const x = byId.get(m.id)!; return RECATEGORISE[m.id] ? { ...x, category: RECATEGORISE[m.id] } : x; });
}
