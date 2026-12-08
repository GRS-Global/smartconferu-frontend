import type { AnalyticsData, ReviewAnalytics, RoundDef } from "@/features/analytics/data";
import { apiAnalyticsService } from "./api/analytics";

/** The chair's Analytics page figures. They always come from the own backend (GET conferences/:id/analytics, "Chair analytics" in ../API.md), whatever the
 *  data source: there is no browser-side calculation any more. */
export interface AnalyticsService {
  load(conferenceSlug: string): Promise<AnalyticsData>;
  /** The Review tab (GET conferences/:id/analytics/reviews): loaded when the tab opens, not with the page. */
  loadReviews(conferenceSlug: string): Promise<ReviewAnalytics>;
  /** Saves the chair's submission rounds (PUT conferences/:id/analytics/rounds): the whole list, empty removes them. Rejects with the reason (overlap, bad date). */
  saveRounds(conferenceSlug: string, rounds: RoundDef[]): Promise<void>;
}

export const getAnalyticsService = (): AnalyticsService => apiAnalyticsService;
