import { DATA_SOURCE } from "@/lib/config";
import type { AppNotification } from "@/types/notification";
// The own backend is the data source: loaded with the page, not as a separate request when first used (it sits on every page's first data read).
import { apiNotificationService } from "./api/notifications";

/** An unread notification as the bell counts it. */
export interface UnreadRow { id: string; kind: string; slug: string | null }

/** The newest rows the page loads (the prototype's own limit). */
export const NOTIFICATIONS_LIMIT = 100;

/** The contract the Notifications page and the header bell depend on. Failures throw: AuthRequiredError (no session),
 *  ServiceConfigError (Supabase not configured) or ServiceError (a request failed, with a message ready to show). */
/** A range of days (YYYY-MM-DD, either end empty = no limit) the Notifications page can narrow its list to. */
export interface DayRange { from: string; to: string }

export interface NotificationService {
  /** The signed-in user's latest notifications, newest first. */
  list(): Promise<AppNotification[]>;
  /** The emails the platform sent to the signed-in user (the Emails tab), newest first, as items of kind "email". They are
   *  read-only copies: read / unread for them is kept by the page, for the visit. */
  listEmails(): Promise<AppNotification[]>;
  /** One page (100) of the notifications, newest first, with where the next page starts (null = no more). Own backend only; the page then opens with the newest 100 and reads older ones on request. */
  listPage?(cursor: string | null, range?: DayRange): Promise<{ items: AppNotification[]; next: string | null }>;
  /** One page (100) of the emails, newest first, `next` = where the next page starts (null = no more). Own backend only. */
  listEmailsPage?(offset: number, range?: DayRange): Promise<{ items: AppNotification[]; next: number | null }>;
  /** How many of the signed-in user's notifications are unread (all of them, not only the latest 100). */
  unreadCount(): Promise<number>;
  /** The user's unread notifications, each reduced to what the header bell needs to count them inside one conference: its id, its kind and its
   *  conference's slug (null when it has none). Own backend: counted by the server by conference and kind (placeholders stand in for the rows). */
  unreadList(): Promise<UnreadRow[]>;
  /** Marks one of the user's own notifications read. Resolves only when the update went through. */
  markRead(id: string): Promise<void>;
  /** Marks one of the user's own notifications unread again (the prototype's read / unread toggle). */
  markUnread(id: string): Promise<void>;
  /** Marks every unread notification of the signed-in user read, whatever is on screen. */
  markAllRead(): Promise<void>;
}

/** The service for the configured data source. `mock` is only used when NEXT_PUBLIC_DATA_SOURCE=mock (no network);
 *  there is no fallback from one source to the other. */
export async function getNotificationService(): Promise<NotificationService> {
  if (DATA_SOURCE === "mock") return (await import("@/mocks/notifications")).mockNotificationService;
  if (DATA_SOURCE === "api") return apiNotificationService;
  return (await import("./supabase/notifications")).supabaseNotificationService;
}
