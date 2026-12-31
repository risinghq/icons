import { expect, test } from "bun:test";
import type { Point } from "./drawing";
import { fitArcs } from "./fit-arcs";

function circle(radius: number, cx = 50, cy = 50): Point[] {
  return Array.from({ length: 300 }, (_, i): Point => {
    const angle = (i / 300) * Math.PI * 2;
    return [cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)];
  });
}

// The drawn points of a line-and-arc path, with each A sampled by solving its
// center from radius, endpoints and flags.
function drawnPoints(d: string): Point[] {
  const drawn: Point[] = [];
  let from: Point = [0, 0];

  for (const [, command, numbers] of d.matchAll(/([MLA])([^MLAZ]*)/g)) {
    const values = numbers.trim().split(/\s+/).map(Number);
    const end: Point = [values[values.length - 2], values[values.length - 1]];
    if (command === "L") {
      for (let i = 1; i <= 10; i++)
        drawn.push([
          from[0] + (end[0] - from[0]) * (i / 10),
          from[1] + (end[1] - from[1]) * (i / 10),
        ]);
    } else if (command === "A") {
      const [r, , , large, sweep] = values;
      const [x0, y0] = from;
      const [x1, y1] = end;
      const dx = x1 - x0,
        dy = y1 - y0;
      const chord = Math.hypot(dx, dy);
      const h = Math.sqrt(Math.max(0, r * r - (chord / 2) ** 2));
      const ux = -dy / chord,
        uy = dx / chord;
      // The flags pick which side of the chord the center sits on and whether
      // the arc sweeps the long way around it.
      const side = (large === 1) === (sweep === 1) ? -1 : 1;
      const cx = (x0 + x1) / 2 + ux * h * side;
      const cy = (y0 + y1) / 2 + uy * h * side;
      const a0 = Math.atan2(y0 - cy, x0 - cx);
      let span = Math.atan2(y1 - cy, x1 - cx) - a0;
      if (sweep === 1 && span < 0) span += 2 * Math.PI;
      if (sweep === 0 && span > 0) span -= 2 * Math.PI;
      if (large === 1) span = span > 0 ? span - 2 * Math.PI : span + 2 * Math.PI;
      for (let i = 1; i <= 20; i++) {
        const angle = a0 + span * (i / 20);
        drawn.push([cx + r * Math.cos(angle), cy + r * Math.sin(angle)]);
      }
    }
    from = end;
  }
  return drawn;
}

function farthest(points: Point[], loop: Point[]) {
  const nearest = ([x, y]: Point) => Math.min(...loop.map(([u, v]) => Math.hypot(x - u, y - v)));
  return Math.max(...points.map(nearest));
}

test("a circle becomes a small set of arcs, not a chain of chords", () => {
  const fitted = fitArcs(circle(30), 0.3);
  expect(fitted.d).not.toContain("C");
  expect(fitted.curves).toBeLessThanOrEqual(6);
  expect(farthest(drawnPoints(fitted.d), circle(30))).toBeLessThan(0.6);
});

test("a rounded square keeps straight sides between corner arcs", () => {
  const radius = 12;
  const loop: Point[] = [];
  // Sides meet each corner arc at its tangent point; a r=12 corner tangent to
  // y=10 and x=90 has its center at (78,22).
  const sides: [Point, Point][] = [
    [
      [22, 10],
      [78, 10],
    ],
    [
      [90, 22],
      [90, 78],
    ],
    [
      [78, 90],
      [22, 90],
    ],
    [
      [10, 78],
      [10, 22],
    ],
  ];
  const corners: [Point, number, number][] = [
    [[78, 22], Math.PI * 1.5, Math.PI * 2],
    [[78, 78], 0, Math.PI / 2],
    [[22, 78], Math.PI / 2, Math.PI],
    [[22, 22], Math.PI, Math.PI * 1.5],
  ];
  for (let k = 0; k < 4; k++) {
    const [a, b] = sides[k];
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.4);
    for (let i = 0; i < n; i++) {
      const t = i / n;
      loop.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
    const [[cx, cy], a0, a1] = corners[k];
    for (let i = 1; i <= 20; i++) {
      const angle = a0 + ((a1 - a0) * i) / 20;
      loop.push([cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)]);
    }
  }
  const fitted = fitArcs(loop, 0.4);
  expect(fitted.d.match(/A/g)?.length ?? 0).toBeGreaterThanOrEqual(4);
  expect(farthest(drawnPoints(fitted.d), loop)).toBeLessThan(0.8);
});

test("an S curve needs arcs sweeping opposite ways", () => {
  // A full sine period, closed by a straight return — the two lobes curve
  // opposite ways, so both sweep flags should appear.
  const loop: Point[] = [];
  for (let i = 0; i <= 240; i++) {
    const t = i / 240;
    loop.push([15 + 70 * t, 50 - 16 * Math.sin(t * Math.PI * 2)]);
  }
  for (let i = 1; i <= 60; i++) {
    const t = i / 60;
    loop.push([85 - 70 * t, 50 + 20]);
  }
  const fitted = fitArcs(loop, 0.5);
  const sweeps = [...fitted.d.matchAll(/A\S+ \S+ 0 \d (\d)/g)].map((m) => m[1]);
  expect(sweeps).toContain("0");
  expect(sweeps).toContain("1");
});

test("radius snapping keeps every arc through its endpoints", () => {
  const fitted = fitArcs(circle(30), 0.3, [30]);
  expect(fitted.d).toContain("A30 30");
  expect(farthest(drawnPoints(fitted.d), circle(30))).toBeLessThan(0.6);
});
