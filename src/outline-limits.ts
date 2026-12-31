import { outlineLimitsFile } from "./library";
import type { OutlineMatch } from "./outline";

// The largest distances a drawing's outline may have, in canvas units. Null
// marks a drawing with too few clear edges to measure.
export type OutlineDistances = Pick<OutlineMatch, "gap" | "far">;
export type OutlineLimits = Record<string, OutlineDistances>;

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

function isOver(distance: number | null, limit: number | null | undefined) {
  if (limit === undefined || limit === null) return false;
  return distance === null || distance > limit;
}

export function isOverLimit(distances: OutlineDistances, limit: OutlineDistances | undefined) {
  return isOver(distances.gap, limit?.gap) || isOver(distances.far, limit?.far);
}

function tighten(distance: number | null, limit: number | null | undefined) {
  if (distance === null) return limit ?? null;
  const rounded = Math.ceil(distance * 100) / 100;
  return Math.min(rounded, limit ?? Infinity);
}

export function tightenLimit(
  distances: OutlineDistances,
  limit: OutlineDistances | undefined,
): OutlineDistances {
  return { gap: tighten(distances.gap, limit?.gap), far: tighten(distances.far, limit?.far) };
}
