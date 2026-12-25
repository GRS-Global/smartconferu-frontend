/** A score average with at most 1 decimal (2.3333333333333335 -> 2.3, 3.5 stays 3.5, 3 stays 3). */
export const score1 = (n: number | null | undefined): number | null => (n == null || !Number.isFinite(n) ? null : Math.round(n * 10) / 10);
