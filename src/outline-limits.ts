import { outlineLimitsFile } from "./library";
import type { OutlineMatch } from "./outline";

// The largest distances a drawing's outline may have, in canvas units, plus
// the allowed flat-colour error on a 0-255 scale. Null marks a drawing with
// too little to measure in that lane.
export type OutlineDistances = Pick<OutlineMatch, "gap" | "far" | "soft"> & {
  color?: { mean: number | null; far: number | null } | null;
};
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
  const color = distances.color;
  const colorLimit = limit?.color;
  return (
    isOver(distances.gap, limit?.gap) ||
    isOver(distances.far, limit?.far) ||
    isOver(distances.soft, limit?.soft) ||
    isOver(color?.mean ?? null, colorLimit?.mean) ||
    isOver(color?.far ?? null, colorLimit?.far)
  );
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
  const color = distances.color;
  const colorLimit = limit?.color;
  return {
    gap: tighten(distances.gap, limit?.gap),
    far: tighten(distances.far, limit?.far),
    soft: tighten(distances.soft, limit?.soft),
    color:
      color === null || color === undefined
        ? (colorLimit ?? null)
        : { mean: tighten(color.mean, colorLimit?.mean), far: tighten(color.far, colorLimit?.far) },
  };
}
