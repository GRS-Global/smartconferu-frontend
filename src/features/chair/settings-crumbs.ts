import type { Crumb } from "@/components/layout/page-header";

/** The first crumbs of every Conference Settings page: the conference (its dashboard) and Conference Settings (its first page), both links. */
export const settingsCrumbs = (conferenceSlug: string, acronym: string): Crumb[] => {
  const e = encodeURIComponent(conferenceSlug);
  return [{ label: acronym, href: `/chair/${e}/dashboard` }, { label: "Conference Settings", href: `/chair/${e}/settings` }];
};
