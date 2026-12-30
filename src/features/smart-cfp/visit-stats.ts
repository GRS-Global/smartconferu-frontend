import { daysLeft, type SmartCall } from "./sample-data";

/* The visitor numbers of a call. DESIGN PREVIEW: made up from the call's slug (the same on every visit); the real ones come from the
   backend visit counter (see GAP-REPORT.md "SMART CFP VISITOR COUNTS PLAN"). Shared by My calls and the "views" chip on a call's public page. */

function rng(seed: string) {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) { h = Math.imul(h ^ seed.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
}


export interface Stats { views: number[]; unique: number[]; submit: number; website: number; saved: number }

/** 90 days of made-up visits (the last entry is today); busier in the weeks before the deadline. */
export function statsFor(call: SmartCall): Stats {
  const r = rng(call.slug);
  const base = 18 + Math.floor(r() * 40);
  const views: number[] = [], unique: number[] = [];
  for (let i = 89; i >= 0; i--) {
    const near = Math.max(0, 1 - Math.abs(daysLeft(call.deadline) + i) / 60); // closer to the deadline = more visits
    const v = Math.round(base * (0.45 + near * 1.1 + r() * 0.6));
    views.push(v); unique.push(Math.round(v * (0.62 + r() * 0.12)));
  }
  const total = views.reduce((a, b) => a + b, 0);
  return { views, unique, submit: Math.round(total * (0.06 + r() * 0.04)), website: Math.round(total * (0.14 + r() * 0.06)), saved: Math.round(total * (0.05 + r() * 0.03)) };
}

/** A call shows its view count to everyone only above this many views (a fresh call with few views would look unpopular). */
export const PUBLIC_VIEWS_MIN = 100;

/** Total views over the 90 days kept. */
export const totalViews = (call: SmartCall) => statsFor(call).views.reduce((a, b) => a + b, 0);

/** "1.2k views" for the public call page, or null while the call has too few views to show. */
export function publicViewsLabel(call: SmartCall): string | null {
  const n = totalViews(call);
  if (n <= PUBLIC_VIEWS_MIN) return null;
  return `${n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k` : n} views`;
}
