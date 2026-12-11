import { api } from "@/lib/api-client";
import type { AnalyticsService } from "../analytics";
import type { AnalyticsData, ReviewAnalytics } from "@/features/analytics/data";

/* The Analytics figures through the own backend (Backend/src/modules/analytics). The answer already has the shape the page reads; days are UTC days. */
export const apiAnalyticsService: AnalyticsService = {
  load: (slug) => api<AnalyticsData>(`/conferences/${slug}/analytics`),
  loadReviews: (slug) => api<ReviewAnalytics>(`/conferences/${slug}/analytics/reviews`),
  saveRounds: async (slug, rounds) => {
    await api(`/conferences/${slug}/analytics/rounds`, { method: "PUT", body: { rounds } });
  },
};
