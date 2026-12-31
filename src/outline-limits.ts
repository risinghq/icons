import { outlineLimitsFile } from "./library";

// The largest outline gap a drawing may have, in canvas units. Null marks a
// drawing with too few clear edges to measure.
export type OutlineLimit = number | null;
export type OutlineLimits = Record<string, OutlineLimit>;

export async function loadLimits(): Promise<OutlineLimits> {
  const file = Bun.file(outlineLimitsFile());
  return (await file.exists()) ? file.json() : {};
}

export async function saveLimits(limits: OutlineLimits) {
  const sorted = Object.entries(limits).sort(([a], [b]) =>
    a.localeCompare(b, "en", { numeric: true }),
  );
  await Bun.write(outlineLimitsFile(), JSON.stringify(Object.fromEntries(sorted), null, 2) + "\n");
}

export function isOverLimit(gap: number | null, limit: OutlineLimit | undefined) {
  if (limit === undefined || limit === null) return false;
  return gap === null || gap > limit;
}

export function tightenLimit(gap: number | null, limit: OutlineLimit | undefined): OutlineLimit {
  if (gap === null) return limit ?? null;
  const rounded = Math.ceil(gap * 100) / 100;
  return Math.min(rounded, limit ?? Infinity);
}
