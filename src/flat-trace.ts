import { contourLoops } from "./contour";
import type { Drawing, Point, Shape } from "./drawing";
import { fitCurves } from "./fit-curves";
import { size } from "./raster";

type Color = readonly [number, number, number];
export type FlatTrace = { ink: string; drawing: Drawing; curves: number };

const unitsPerPixel = 100 / size;
const colorNoise = 24;
const mostOffColorPixels = 0.005 * size * size;
const mostGrayPixels = 0.002 * size * size;
const smallestArea = 0.4;
const letterHeight = 24;
const letterMagnification = 2.5;

function colorAt(rgb: ArrayLike<number>, pixel: number): Color {
  return [rgb[pixel * 3], rgb[pixel * 3 + 1], rgb[pixel * 3 + 2]];
}

function difference(a: Color, b: Color): Color {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function farthestColor(rgb: ArrayLike<number>, ground: Color) {
  let ink = ground;
  let farthest = 0;
  for (let pixel = 0; pixel < size * size; pixel++) {
    const color = colorAt(rgb, pixel);
    const distance = Math.hypot(...difference(color, ground));
    if (distance > farthest) [ink, farthest] = [color, distance];
  }
  return ink;
}

// Resampling overshoots at an edge, so the farthest color is only near the ink.
// The ink itself is the color that most of the pixels close to it share.
function commonInk(rgb: ArrayLike<number>, ground: Color) {
  const farthest = farthestColor(rgb, ground);
  const reach = Math.hypot(...difference(farthest, ground)) * 0.3;
  const counts = new Map<string, { color: Color; count: number }>();
  for (let pixel = 0; pixel < size * size; pixel++) {
    const color = colorAt(rgb, pixel);
    if (Math.hypot(...difference(color, farthest)) > reach) continue;
    const entry = counts.get(color.join()) ?? { color, count: 0 };
    entry.count++;
    counts.set(color.join(), entry);
  }
  return [...counts.values()].reduce((a, b) => (b.count > a.count ? b : a)).color;
}

// A gray pixel whose neighbors share its gray belongs to a second color. On an
// antialiased edge the coverage always changes across the pixel.
function countGrayAreas(coverage: Float32Array) {
  let count = 0;
  for (let y = 1; y < size - 1; y++) {
    for (let x = 1; x < size - 1; x++) {
      const pixel = y * size + x;
      if (coverage[pixel] < 0.15 || coverage[pixel] > 0.85) continue;
      const across = Math.abs(coverage[pixel + 1] - coverage[pixel - 1]);
      const down = Math.abs(coverage[pixel + size] - coverage[pixel - size]);
      if (across + down < 0.04) count++;
    }
  }
  return count;
}

// How much of each pixel the ink covers. An antialiased pixel stores that share
// as a blend of the two colors, which places the edge inside the pixel.
export function inkCoverage(rgb: ArrayLike<number>) {
  const ground = colorAt(rgb, 0);
  const ink = commonInk(rgb, ground);
  const range = difference(ink, ground);
  const length = range.reduce((total, channel) => total + channel ** 2, 0);
  if (!length) throw new Error("The reference has one color, so it has no outline to trace");

  const coverage = new Float32Array(size * size);
  let offColor = 0;
  for (let pixel = 0; pixel < coverage.length; pixel++) {
    const offset = difference(colorAt(rgb, pixel), ground);
    const share = (offset[0] * range[0] + offset[1] * range[1] + offset[2] * range[2]) / length;
    const stray = Math.hypot(...offset.map((channel, index) => channel - share * range[index]));
    if (stray > colorNoise) offColor++;
    coverage[pixel] = Math.max(0, Math.min(1, share));
  }

  if (offColor > mostOffColorPixels || countGrayAreas(coverage) > mostGrayPixels)
    throw new Error("The reference has more than one ink, so trace its shapes one at a time");
  const hex = ink.map((channel) => Math.round(channel).toString(16).padStart(2, "0")).join("");
  return { coverage, ink: "#" + hex };
}

export function coverageLoops(coverage: Float32Array): Point[][] {
  const width = size + 2;
  const field = new Float32Array(width * width);
  for (let y = 0; y < size; y++)
    field.set(coverage.subarray(y * size, (y + 1) * size), (y + 1) * width + 1);
  return contourLoops(field, width, 0.5).map((loop) =>
    loop.map(([x, y]): Point => [x * unitsPerPixel, y * unitsPerPixel]),
  );
}

type Moments = { area: number; center: Point; xx: number; xy: number; yy: number };

// Area moments, from the signed triangles between the first point and each side.
function moments(loop: Point[]): Moments {
  const [originX, originY] = loop[0];
  let area = 0;
  let mx = 0;
  let my = 0;
  let xx = 0;
  let xy = 0;
  let yy = 0;

  for (let index = 0; index < loop.length; index++) {
    const next = loop[(index + 1) % loop.length];
    const [ax, ay] = [loop[index][0] - originX, loop[index][1] - originY];
    const [bx, by] = [next[0] - originX, next[1] - originY];
    const cross = ax * by - bx * ay;
    area += cross / 2;
    mx += (cross * (ax + bx)) / 6;
    my += (cross * (ay + by)) / 6;
    xx += (cross * (ax * ax + ax * bx + bx * bx)) / 12;
    yy += (cross * (ay * ay + ay * by + by * by)) / 12;
    xy += (cross * (2 * ax * ay + ax * by + bx * ay + 2 * bx * by)) / 24;
  }

  const [cx, cy] = [mx / area, my / area];
  return {
    area,
    center: [cx + originX, cy + originY],
    xx: xx / area - cx * cx,
    xy: xy / area - cx * cy,
    yy: yy / area - cy * cy,
  };
}

const rounded = (value: number) => Math.round(value * 100) / 100;

// The ellipse with the loop's own moments, when the loop never strays from it.
function ellipseShape(loop: Point[], within: number): Shape | undefined {
  const { center, xx, xy, yy } = moments(loop);
  const spread = Math.hypot((xx - yy) / 2, xy);
  const long = 2 * Math.sqrt((xx + yy) / 2 + spread);
  const short = 2 * Math.sqrt(Math.max(0, (xx + yy) / 2 - spread));
  const angle = Math.atan2(2 * xy, xx - yy) / 2;
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];

  const strays = loop.some(([x, y]) => {
    const [dx, dy] = [x - center[0], y - center[1]];
    const along = dx * cos + dy * sin;
    const across = dy * cos - dx * sin;
    const reach = Math.hypot(along / long, across / short);
    return Math.abs(1 - 1 / reach) * Math.hypot(along, across) > within;
  });
  if (strays) return undefined;

  const [cx, cy] = center.map(rounded);
  if (long - short < within) {
    const radius = rounded((long + short) / 2);
    return { kind: "ellipse", cx, cy, rx: radius, ry: radius };
  }

  const end = (sign: number) =>
    `${rounded(center[0] + sign * long * cos)} ${rounded(center[1] + sign * long * sin)}`;
  const arc = `A${rounded(long)} ${rounded(short)} ${rounded((angle * 180) / Math.PI)} 1 1 `;
  return { kind: "path", d: `M${end(1)}${arc}${end(-1)}${arc}${end(1)}Z` };
}

function contains(loop: Point[], [x, y]: Point) {
  let inside = false;
  for (let index = 0; index < loop.length; index++) {
    const [ax, ay] = loop[index];
    const [bx, by] = loop[(index + 1) % loop.length];
    if (ay > y !== by > y && x < ax + ((y - ay) * (bx - ax)) / (by - ay)) inside = !inside;
  }
  return inside;
}

type Contour = { loop: Point[]; area: number; shape: Shape; curves: number };

function isLetterSized(loop: Point[]) {
  const heights = loop.map(([, y]) => y);
  return Math.max(...heights) - Math.min(...heights) < letterHeight;
}

function fittedContour(loop: Point[], within: number): Contour {
  const area = moments(loop).area;
  const ellipse = ellipseShape(loop, within);
  if (ellipse) return { loop, area, shape: ellipse, curves: 1 };
  const { d, curves } = fitCurves(loop, within, isLetterSized(loop) ? letterMagnification : 1);
  return { loop, area, shape: { kind: "path", d }, curves };
}

// Rebuilds a one-ink reference as one node per part, with its openings as holes.
export function traceFlat(rgb: ArrayLike<number>, within: number): FlatTrace {
  if (!Number.isFinite(within) || within < 0.05 || within > 4)
    throw new Error("--within must be between 0.05 and 4 canvas units");

  const { coverage, ink } = inkCoverage(rgb);
  const contours = coverageLoops(coverage)
    .filter((loop) => Math.abs(moments(loop).area) >= smallestArea)
    .map((loop) => fittedContour(loop, within));

  const depth = (contour: Contour) =>
    contours.filter((other) => other !== contour && contains(other.loop, contour.loop[0])).length;
  const isPart = (contour: Contour) => depth(contour) % 2 === 0;
  const parts = contours.filter(isPart).sort((a, b) => Math.abs(b.area) - Math.abs(a.area));
  const openings = contours.filter((contour) => !isPart(contour));

  const children = parts.map((part): Drawing => {
    const holes = openings
      .filter((hole) => contains(part.loop, hole.loop[0]) && depth(hole) === depth(part) + 1)
      .map((hole) => hole.shape);
    const paint: Drawing = { kind: "paint", shape: part.shape, paint: "0" };
    return holes.length ? { kind: "cutout", child: paint, holes } : paint;
  });
  if (!children.length) throw new Error("The reference has no traceable shape");

  return {
    ink,
    drawing: { kind: "group", children },
    curves: contours.reduce((total, contour) => total + contour.curves, 0),
  };
}
