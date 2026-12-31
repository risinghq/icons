import { measureInkComponents, measureMaskComponents, size, type InkComponent } from "./compare";
import { contourLoops } from "./contour";
import { fitArcs } from "./fit-arcs";
import type { Point } from "./drawing";
import { fitCurves } from "./fit-curves";

export type InkTrace = {
  d: string;
  curves: number;
  component: InkComponent;
  components: InkComponent[];
};

function borderPixels() {
  const border: number[] = [];
  for (let x = 0; x < size; x++) {
    border.push(x, (size - 1) * size + x);
  }
  for (let y = 1; y < size - 1; y++) {
    border.push(y * size, y * size + size - 1);
  }
  return border;
}

function fillHoles(mask: Uint8Array) {
  const outside = new Uint8Array(mask.length);
  const queue: number[] = [];

  for (const pixel of borderPixels()) {
    if (mask[pixel] || outside[pixel]) continue;
    outside[pixel] = 1;
    queue.push(pixel);
  }

  for (let at = 0; at < queue.length; at++) {
    const pixel = queue[at];
    const x = pixel % size;
    const y = Math.floor(pixel / size);
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
      const next = ny * size + nx;
      if (mask[next] || outside[next]) continue;
      outside[next] = 1;
      queue.push(next);
    }
  }

  const filled = new Uint8Array(mask.length);
  for (let pixel = 0; pixel < mask.length; pixel++)
    filled[pixel] = mask[pixel] || !outside[pixel] ? 1 : 0;
  return filled;
}

// A mask has square pixel steps. Averaging each pixel with its neighbors turns
// them into a slope, so the contour follows the edge instead of the steps.
function maskField(mask: Uint8Array) {
  const width = size + 2;
  const field = new Float32Array(width * width).fill(-1);
  const inked = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < size && y < size && mask[y * size + x] ? 1 : -1;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let total = 0;
      for (const dy of [-1, 0, 1])
        for (const dx of [-1, 0, 1]) total += inked(x + dx, y + dy) * (2 - dx * dx) * (2 - dy * dy);
      field[(y + 1) * width + x + 1] = total / 16;
    }
  }
  return { field, width };
}

function canvasPoint([x, y]: Point): Point {
  return [(x * 100) / size, (y * 100) / size];
}

export function traceMask(
  mask: Uint8Array,
  {
    component = 0,
    includeEdges = false,
    fill = false,
    within = 0.3,
    arcs = false,
    ladder,
  }: {
    component?: number;
    includeEdges?: boolean;
    fill?: boolean;
    within?: number;
    arcs?: boolean;
    ladder?: readonly number[] | "auto";
  } = {},
): InkTrace {
  if (mask.length !== size * size) throw new Error("mask tracing needs a 192 x 192 mask");
  if (!Number.isInteger(component) || component < 0)
    throw new Error("component must be a nonnegative integer");
  if (!Number.isFinite(within) || within < 0.05 || within > 4)
    throw new Error("--within must be between 0.05 and 4 canvas units");

  const measured = measureMaskComponents(mask);
  const candidates = measured.components
    .filter((part) => includeEdges || !part.touchesEdge)
    .sort((a, b) => b.count - a.count);
  const chosen = candidates[component];
  if (!chosen)
    throw new Error(
      "found " +
        candidates.length +
        " matching mask components; component " +
        component +
        " is absent",
    );

  const selected = new Uint8Array(measured.mask.length);
  for (let pixel = 0; pixel < measured.mask.length; pixel++)
    selected[pixel] = measured.labels[pixel] === chosen.label ? 1 : 0;
  const shape = fill ? fillHoles(selected) : selected;
  const { field, width } = maskField(shape);
  const fitted = contourLoops(field, width, 0).map((loop) =>
    arcs
      ? fitArcs(loop.map(canvasPoint), within, ladder)
      : fitCurves(loop.map(canvasPoint), within),
  );
  if (!fitted.length) throw new Error("the selected mask component has no contour");
  return {
    d: fitted.map((loop) => loop.d).join(""),
    curves: fitted.reduce((total, loop) => total + loop.curves, 0),
    component: chosen,
    components: candidates,
  };
}

export function traceInk(
  rgb: Buffer,
  ink: string,
  options: {
    tolerance?: number;
    component?: number;
    includeEdges?: boolean;
    fill?: boolean;
    within?: number;
    arcs?: boolean;
    ladder?: readonly number[] | "auto";
  } = {},
): InkTrace {
  const tolerance = options.tolerance ?? 64;
  if (rgb.length !== size * size * 3) throw new Error("ink tracing needs a 192 x 192 RGB image");
  if (!Number.isFinite(tolerance) || tolerance < 0 || tolerance > 255)
    throw new Error("ink tolerance must be between 0 and 255");

  const measured = measureInkComponents(rgb, ink, tolerance);
  return traceMask(measured.mask, options);
}
