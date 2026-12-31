import type { CornerPoint, Point, Shape } from "./drawing";
import { taperOutline } from "./taper";

type PointShape = Extract<Shape, { kind: "taper" | "blob" | "polygon" | "tile" }>;

const tilePath =
  "M23 0H77C90 0 100 10 100 23V77C100 90 90 100 77 100H23C10 100 0 90 0 77V23C0 10 10 0 23 0Z";

const round = (value: number) => Math.round(value * 1000) / 1000;
const text = ([x, y]: Point) => round(x) + " " + round(y);
const minus = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1]];
const along = (from: Point, direction: Point, distance: number): Point => [
  from[0] + direction[0] * distance,
  from[1] + direction[1] * distance,
];

function unit([x, y]: Point): Point {
  const length = Math.hypot(x, y) || 1;
  return [x / length, y / length];
}

function checkPoints(kind: string, points: readonly (readonly number[])[], values: number) {
  if (points.length < 3) throw new Error(kind + " needs three or more points");
  if (points.some((point) => point.length !== values || !point.every(Number.isFinite)))
    throw new Error(`${kind} points must be lists of ${values} finite numbers`);
}

// The direction of the circle through three neighbors, so points placed on a
// circle give that circle, however unevenly they are spaced.
function tangent(before: Point, at: Point, after: Point): Point {
  const arrives = minus(at, before);
  const leaves = minus(after, at);
  const near = Math.hypot(...arrives) ** 2 || 1;
  const far = Math.hypot(...leaves) ** 2 || 1;
  return unit([arrives[0] / near + leaves[0] / far, arrives[1] / near + leaves[1] / far]);
}

function blobPath(points: readonly Point[]) {
  checkPoints("blob", points, 2);
  const at = (index: number) => points[(index + points.length) % points.length];
  const tangents = points.map((point, index) => tangent(at(index - 1), point, at(index + 1)));

  const curves = points.map((start, index) => {
    const end = at(index + 1);
    const leaves = tangents[index];
    const arrives = tangents[(index + 1) % points.length];
    const cosine = leaves[0] * arrives[0] + leaves[1] * arrives[1];
    const turn = Math.acos(Math.max(-1, Math.min(1, cosine)));
    const handle = Math.hypot(...minus(end, start)) / (3 * Math.cos(turn / 4) ** 2);
    return `C${text(along(start, leaves, handle))} ${text(along(end, arrives, -handle))} ${text(end)}`;
  });
  return `M${text(points[0])}${curves.join("")}Z`;
}

function polygonPath(points: readonly CornerPoint[]) {
  checkPoints("polygon", points, 3);
  if (points.some(([, , radius]) => radius < 0))
    throw new Error("polygon radius must not be negative");

  const corners = points.map(([x, y, radius], index) => {
    const corner: Point = [x, y];
    const [beforeX, beforeY] = points[(index + points.length - 1) % points.length];
    const [afterX, afterY] = points[(index + 1) % points.length];
    const back = minus([beforeX, beforeY], corner);
    const ahead = minus([afterX, afterY], corner);
    const [toBefore, toAfter] = [unit(back), unit(ahead)];

    const cross = toBefore[0] * toAfter[1] - toBefore[1] * toAfter[0];
    const cosine = toBefore[0] * toAfter[0] + toBefore[1] * toAfter[1];
    const spread = Math.abs(cross) / (1 + cosine);
    if (!radius || Math.abs(cross) < 1e-6) return text(corner);

    // Neighboring corners share a side, so each may use half of it.
    const cut = Math.min(radius / spread, Math.hypot(...back) / 2, Math.hypot(...ahead) / 2);
    const fitted = round(cut * spread);
    const sweep = cross < 0 ? 1 : 0;
    const [start, end] = [along(corner, toBefore, cut), along(corner, toAfter, cut)];
    return `${text(start)}A${fitted} ${fitted} 0 0 ${sweep} ${text(end)}`;
  });
  return `M${corners.join("L")}Z`;
}

/** SVG has no element for these shapes, so they are drawn as paths. */
export function shapePath(shape: PointShape): string {
  switch (shape.kind) {
    case "taper":
      return taperOutline(shape.points);
    case "blob":
      return blobPath(shape.points);
    case "polygon":
      return polygonPath(shape.points);
    case "tile":
      return tilePath;
  }
}
