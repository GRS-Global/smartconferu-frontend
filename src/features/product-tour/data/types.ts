/** Product tour data. Every entry is taken from the real source (see docs/product-tour/inventory-*.md). Never add a feature that is not in the code. */

export type RoleId = "visitor" | "author" | "reviewer" | "chair" | "cfp_manager" | "super_admin";

/** live = works today; partial = works with limits (say which in statusNote); off = built but switched off by a flag; preview = design preview on sample data; soon = menu item announced, not built. */
export type ModuleStatus = "live" | "partial" | "off" | "preview" | "soon";

/** Only these icons exist in the tour (mapped in icons.tsx). */
export type IconName =
  | "user" | "shield" | "lock" | "mail" | "bell" | "settings" | "help" | "layout" | "calendar" | "globe"
  | "file" | "upload" | "search" | "check" | "users" | "clipboard" | "star" | "message" | "chart" | "award"
  | "sparkles" | "database" | "clock" | "send" | "key" | "building" | "map" | "flag" | "list" | "eye"
  | "refresh" | "credit" | "layers" | "activity" | "tag";

export type CategoryId = "account" | "conference" | "papers" | "review" | "comms" | "insight" | "admin" | "ai" | "platform" | "extras";

export interface TourModule {
  id: string;
  name: string;
  category: CategoryId;
  icon: IconName;
  /** One plain sentence (max ~140 chars). */
  summary: string;
  /** Why it exists (1-2 sentences). */
  purpose: string;
  roles: RoleId[];
  /** Real features, short phrases, using the app's own words. */
  features: string[];
  /** The step-by-step flow, 3-6 plain-English steps. */
  steps: string[];
  /** What happens after the main action (emails, notifications, status change). */
  after: string;
  /** ids of other modules this one connects to (must exist). */
  connects: string[];
  status: ModuleStatus;
  /** Required when status is not "live": what exactly is limited / off / missing. */
  statusNote?: string;
  /** Real app paths, e.g. /chair/<conference>/initial-check. */
  routes?: string[];
}
