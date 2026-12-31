import { measureInkComponents, measureMaskComponents, size, type InkComponent } from "./compare";
import { contour } from "./contour";

export type InkTrace = {
  d: string;
  component: InkComponent;
  components: InkComponent[];
};

const numberInPath = /-?(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?/gi;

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

function maskField(mask: Uint8Array) {
  const width = size + 2;
  const field = new Float32Array(width * width).fill(-1);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) field[(y + 1) * width + x + 1] = mask[y * size + x] ? 1 : -1;
  return { field, width };
}

function scalePath(d: string, factor: number) {
  return d.replace(numberInPath, (token) =>
    String(Math.round(Number(token) * factor * 1000) / 1000),
  );
}

export function traceMask(
  mask: Uint8Array,
  {
    component = 0,
    includeEdges = false,
    fill = false,
    smooth = 0.55,
  }: {
    component?: number;
    includeEdges?: boolean;
    fill?: boolean;
    smooth?: number;
  } = {},
): InkTrace {
  if (mask.length !== size * size) throw new Error("mask tracing needs a 192 x 192 mask");
  if (!Number.isInteger(component) || component < 0)
    throw new Error("component must be a nonnegative integer");
  if (!Number.isFinite(smooth) || smooth < 0 || smooth > 4)
    throw new Error("smooth must be between 0 and 4");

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
  const traced = contour(field, width, 0, smooth);
  if (!traced) throw new Error("the selected mask component has no contour");
  return { d: scalePath(traced, 100 / size), component: chosen, components: candidates };
}

export function traceInk(
  rgb: Buffer,
  ink: string,
  options: {
    tolerance?: number;
    component?: number;
    includeEdges?: boolean;
    fill?: boolean;
    smooth?: number;
  } = {},
): InkTrace {
  const tolerance = options.tolerance ?? 64;
  if (rgb.length !== size * size * 3) throw new Error("ink tracing needs a 192 x 192 RGB image");
  if (!Number.isFinite(tolerance) || tolerance < 0 || tolerance > 255)
    throw new Error("ink tolerance must be between 0 and 255");

  const measured = measureInkComponents(rgb, ink, tolerance);
  return traceMask(measured.mask, options);
}
