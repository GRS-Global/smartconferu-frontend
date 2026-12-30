import { MODULES_A } from "./modules-a";
import { MODULES_B } from "./modules-b";
import { MODULES_C } from "./modules-c";
import { MODULES_D } from "./modules-d";
import { MERGED_INTO, buildModules } from "./merge";
import type { CategoryId, ModuleStatus, RoleId, TourModule } from "./types";

export { ARCHITECTURE } from "./modules-d";
export type { CategoryId, ModuleStatus, RoleId, TourModule } from "./types";

export const CATEGORIES: { id: CategoryId; label: string; blurb: string; color: string }[] = [
  { id: "account", label: "Account & profile", blurb: "Sign-up, sign-in, security, profile.", color: "#0E7C7B" },
  { id: "conference", label: "Conference setup", blurb: "Create, configure and publish a conference.", color: "#E8A33D" },
  { id: "papers", label: "Papers", blurb: "Submit, screen and manage papers.", color: "#E0553A" },
  { id: "review", label: "Peer review", blurb: "Assign, review and decide.", color: "#6B5BD6" },
  { id: "comms", label: "Communication", blurb: "Emails and notifications.", color: "#2F80ED" },
  { id: "insight", label: "Analytics & registration", blurb: "Figures, registration and receipts.", color: "#1F8A5B" },
  { id: "ai", label: "AI helpers", blurb: "Smart Fill, Smart Assist and more.", color: "#C2418B" },
  { id: "platform", label: "Platform services", blurb: "Email sending, background jobs, live updates, file storage.", color: "#3B6FA0" },
  { id: "admin", label: "Super Admin", blurb: "Platform-wide control.", color: "#5A6372" },
  { id: "extras", label: "Extras & switched off", blurb: "Built but off, or announced.", color: "#A07A2C" },
];

export const STATUS_LABEL: Record<ModuleStatus, string> = { live: "Live", partial: "Partly available", off: "Built, switched off", preview: "Design preview", soon: "Coming soon" };
export const STATUS_CHIP: Record<ModuleStatus, string> = { live: "ok", partial: "amber", off: "grey", preview: "teal", soon: "grey" };

export const ROLE_LABEL: Record<RoleId, string> = { visitor: "Visitor", author: "Author", reviewer: "Reviewer", chair: "Chair", cfp_manager: "CFP manager", super_admin: "Super Admin" };

export const MODULES: TourModule[] = buildModules([...MODULES_B, ...MODULES_C, ...MODULES_A, ...MODULES_D]);
export const MODULE_BY_ID: Record<string, TourModule> = Object.fromEntries(MODULES.map((m) => [m.id, m]));

/** Both directions: what a module points to and what points to it. Ids that do not exist are dropped. */
const ALIAS: Record<string, string> = { ...MERGED_INTO, "chair-create-conference": "create-conference", "chair-activity-logs": "activity-logs", "chair-cfp": "call-for-papers", "chair-conference-details": "conference-details", "chair-initial-check": "initial-check", "chair-registration": "registration", "author-submit-paper": "submit-paper", "author-dashboard": "my-submissions", "reviewer-write-review": "review-form", "team-and-roles": "conference-team", "conference-settings": "settings-submissions" };
const links: Record<string, Set<string>> = {};
for (const m of MODULES) links[m.id] ??= new Set();
for (const m of MODULES) for (const raw of m.connects) { const c = MODULE_BY_ID[raw] ? raw : ALIAS[raw]; if (c && c !== m.id && MODULE_BY_ID[c]) { links[m.id].add(c); links[c].add(m.id); } }
export const linksOf = (id: string): TourModule[] => [...(links[id] ?? [])].map((c) => MODULE_BY_ID[c]).filter(Boolean);
