import type { Point } from "./drawing";

function simplify(points: Point[], start: number, end: number, tolerance: number, output: Point[]) {
  const [x, y] = points[start];
  const dx = points[end][0] - x,
    dy = points[end][1] - y;
  const length = dx * dx + dy * dy;
  let worst = tolerance * tolerance,
    split = start;
  for (let i = start + 1; i < end; i++) {
    const u = points[i][0] - x,
      v = points[i][1] - y;
    const t = length ? Math.max(0, Math.min(1, (u * dx + v * dy) / length)) : 0;
    const error = (u - t * dx) ** 2 + (v - t * dy) ** 2;
    if (error > worst) {
      worst = error;
      split = i;
    }
  }

  if (split === start) output.push(points[start]);
  else {
    simplify(points, start, split, tolerance, output);
    simplify(points, split, end, tolerance, output);
  }
}

function coordinate(n: number) {
  return Math.round(n * 10) / 10;
}
function between([x, y]: Point, [u, v]: Point, t: number) {
  return coordinate(x + (u - x) * t) + " " + coordinate(y + (v - y) * t);
}

function curve(loop: Point[], tolerance: number) {
  const points: Point[] = [];
  simplify(loop, 0, loop.length - 1, tolerance, points);
  if (points.length < 3) return "";
  const last = points.length - 1;
  let path = "M" + between(points[last], points[0], 0.5);

  for (let i = 0; i < points.length; i++) {
    const a = points[i ? i - 1 : last],
      b = points[i],
      c = points[i === last ? 0 : i + 1];
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      u = c[0] - b[0],
      v = c[1] - b[1];
    const sharp = dx * u + dy * v < 0.55 * Math.sqrt((dx * dx + dy * dy) * (u * u + v * v));
    const end = between(b, c, 0.5);
    path += sharp ? "L" + between(a, b, 1) : "Q" + between(a, b, 1) + " " + end;
  }
  return path + "Z";
}

// Edges of the sample grid have stable integer keys. Adjacent cells share
// the crossing even when its interpolated position is nearly a corner.
export function contourLoops(field: Float32Array, width: number, threshold: number) {
  const links = new Map<number, number>();
  const positions = new Map<number, Point>();
  function crossing(i: number, step: number) {
    const key = 2 * i + Number(step === width);
    if (!positions.has(key)) {
      const t = (threshold - field[i]) / (field[i + step] - field[i]);
      positions.set(key, [
        (i % width) - 0.5 + (step === 1 ? t : 0),
        Math.floor(i / width) - 0.5 + (step === width ? t : 0),
      ]);
    }
    return key;
  }

  for (let i = 0; i < field.length - width; i++) {
    if ((i + 1) % width === 0) continue;
    const a = field[i] >= threshold,
      b = field[i + 1] >= threshold;
    const c = field[i + width + 1] >= threshold,
      d = field[i + width] >= threshold;
    if (a === b && a === c && a === d) continue;
    const edges: number[] = [];
    if (a !== b) edges.push(crossing(i, 1));
    if (b !== c) edges.push(crossing(i + 1, width));
    if (c !== d) edges.push(crossing(i + width, 1));
    if (d !== a) edges.push(crossing(i, width));
    if (edges.length === 4) links.set(edges[2 + Number(!a)], edges[2 + Number(a)]);
    links.set(edges[Number(!a)], edges[Number(a)]);
  }

  const loops: Point[][] = [];
  for (const start of links.keys()) {
    let key = start;
    const loop: Point[] = [];
    // A key rewritten by a second cell can walk into a cycle that never
    // returns to start — bound the walk by the number of links.
    const bound = links.size + 2;
    do {
      loop.push(positions.get(key)!);
      const next = links.get(key);
      if (next === undefined) break;
      links.delete(key);
      key = next;
      if (loop.length > bound) break;
    } while (key !== start);
    if (key === start && loop.length >= 5) loops.push(loop);
  }
  return loops;
}

export function contour(field: Float32Array, width: number, threshold: number, tolerance = 0.55) {
  return contourLoops(field, width, threshold)
    .map((loop) => curve([...loop, loop[0]], tolerance))
    .join("");
}
