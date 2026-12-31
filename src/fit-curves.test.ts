import { expect, test } from "bun:test";
import { drawingOutline, pixels, size } from "./compare";
import type { Point } from "./drawing";
import { fitCurves } from "./fit-curves";
import { traceFlat } from "./flat-trace";
import { traceInk } from "./ink-trace";
import { referencePanel } from "./proof-image";

function sampled(corners: Point[], step = 0.4): Point[] {
  return corners.flatMap((from, index) => {
    const to = corners[(index + 1) % corners.length];
    const count = Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / step);
    return Array.from({ length: count }, (_, i): Point => {
      const t = i / count;
      return [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t];
    });
  });
}

function circle(radius: number): Point[] {
  return Array.from({ length: 300 }, (_, i): Point => {
    const angle = (i / 300) * Math.PI * 2;
    return [50 + radius * Math.cos(angle), 50 + radius * Math.sin(angle)];
  });
}

function drawnPoints(d: string): Point[] {
  const drawn: Point[] = [];
  let from: Point = [0, 0];

  for (const [, command, numbers] of d.matchAll(/([MLC])([^MLCZ]*)/g)) {
    const values = numbers.trim().split(/\s+/).map(Number);
    const end: Point = [values[values.length - 2], values[values.length - 1]];
    const [ax, ay, bx, by] = command === "C" ? values : [...from, ...end];
    for (let i = 0; command !== "M" && i <= 20; i++) {
      const t = i / 20;
      const s = 1 - t;
      const mix = (a: number, b: number, c: number, e: number) =>
        s * s * s * a + 3 * s * s * t * b + 3 * s * t * t * c + t * t * t * e;
      drawn.push([mix(from[0], ax, bx, end[0]), mix(from[1], ay, by, end[1])]);
    }
    from = end;
  }
  return drawn;
}

function farthest(points: Point[], loop: Point[]) {
  const nearest = ([x, y]: Point) => Math.min(...loop.map(([u, v]) => Math.hypot(x - u, y - v)));
  return Math.max(...points.map(nearest));
}

test("a circle needs few curves and a square keeps its four straight sides", () => {
  const round = fitCurves(circle(30), 0.3);
  expect(round.curves).toBeLessThanOrEqual(4);
  expect(farthest(drawnPoints(round.d), circle(30))).toBeLessThan(0.7);

  const square = fitCurves(
    sampled([
      [20, 20],
      [80, 20],
      [80, 80],
      [20, 80],
    ]),
    0.3,
  );
  expect(square.d).toBe("M20 20L80 20L80 80L20 80L20 20Z");
});

test("a square with small round corners keeps its sides straight", async () => {
  const { reference, background } = await referencePanel("7-4");
  const { drawing } = traceFlat(await pixels(reference, background), 0.2);
  const square = drawing.kind === "group" ? drawing.children[0] : drawing;
  if (square.kind !== "paint" || square.shape.kind !== "path") throw new Error("No square");

  const points = drawnPoints(square.shape.d);
  const top = points.filter(([x, y]) => y < 45 && x > 38 && x < 64).map(([, y]) => y);
  expect(Math.max(...top) - Math.min(...top)).toBeLessThan(0.1);
});

test("a round stroke end stays round", () => {
  const radius = 2.7;
  const halfTurn = (centerX: number, start: number) =>
    Array.from({ length: 20 }, (_, i): Point => {
      const angle = start + (i / 20) * Math.PI;
      return [centerX + radius * Math.cos(angle), 50 + radius * Math.sin(angle)];
    });
  const stroke = sampled([...halfTurn(70, -Math.PI / 2), ...halfTurn(30, Math.PI / 2)]);
  expect(farthest(drawnPoints(fitCurves(stroke, 0.2).d), stroke)).toBeLessThan(0.35);
});

test("a curve stays inside the bounds of a shape with ragged corners", async () => {
  const { reference, background } = await referencePanel("13-3");
  const traced = traceInk(await pixels(reference, background), "#00f3a3", { includeEdges: true });

  const [left, top, width, height] = traced.component.box.map((value) => (value * 100) / size);
  for (const [x, y] of drawnPoints(traced.d)) {
    expect(x).toBeWithin(left - 1, left + width + 1);
    expect(y).toBeWithin(top - 1, top + height + 1);
  }
});

test("the chameleon traces to at most 25 curves within half a unit of its reference", async () => {
  const { reference, background } = await referencePanel("app11-2p-1");
  const traced = traceInk(await pixels(reference, background), "#087b00", { includeEdges: true });
  expect(traced.curves).toBeLessThanOrEqual(25);

  const drawing = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="${traced.d}" fill="#087b00" fill-rule="evenodd"/></svg>`;
  const { gap } = await drawingOutline(reference, drawing, background, false);
  expect(gap).not.toBeNull();
  expect(gap!).toBeLessThan(0.5);
});
