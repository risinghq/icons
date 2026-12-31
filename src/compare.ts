import sharp from "sharp";
import { Resvg } from "@resvg/resvg-js";

export const size = 192;
const raw = { width: size, height: size, channels: 3 as const };

export async function pixels(image: Buffer, background: string) {
  return sharp(image)
    .resize(size, size, { fit: "fill" })
    .flatten({ background })
    .removeAlpha()
    .toColourspace("srgb")
    .raw()
    .toBuffer();
}

export async function renderPixels(drawing: string, background: string) {
  const rendered = new Resvg(drawing, { fitTo: { mode: "width", value: size } }).render().asPng();
  return pixels(rendered, background);
}

async function rasters(reference: Buffer, drawing: string, background: string) {
  const original = await pixels(reference, background);
  const result = await renderPixels(drawing, background);
  return { original, result };
}

export function rgbError(original: Buffer, result: Buffer) {
  let total = 0;
  for (let i = 0; i < original.length; i++) total += Math.abs(original[i] - result[i]);
  return total / original.length;
}

export async function compare(reference: Buffer, drawing: string, background: string) {
  const { original, result } = await rasters(reference, drawing, background);
  const delta = Buffer.alloc(original.length);
  const blend = Buffer.alloc(original.length);
  const error = rgbError(original, result);
  for (let i = 0; i < original.length; i++) {
    const difference = Math.abs(original[i] - result[i]);
    delta[i] = Math.min(255, difference * 4);
    blend[i] = Math.round((original[i] + result[i]) / 2);
  }

  const panels = [original, result, blend, delta].map((input, index) => ({
    input,
    raw,
    left: index * size,
    top: 0,
  }));
  const strip = await sharp({ create: { ...raw, width: size * 4, background: "black" } })
    .composite(panels)
    .png()
    .toBuffer();
  return { strip, error };
}

export type InkStats = {
  count: number;
  coverage: number;
  box?: readonly [number, number, number, number];
  center?: readonly [number, number];
};

export type InkComponent = {
  label: number;
  count: number;
  touchesEdge: boolean;
  center: readonly [number, number];
  box: readonly [number, number, number, number];
};

export type InkComponents = {
  mask: Uint8Array;
  labels: Int32Array;
  components: InkComponent[];
};

function inkTarget(ink: string) {
  const targets = ink.split(",").map((part) => {
    const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})(?:[0-9a-f]{2})?$/i.exec(part);
    if (!match) throw new Error("ink must be #rrggbb colors, optionally joined by commas");
    return match.slice(1, 4).map((channel) => parseInt(channel, 16));
  });
  if (targets.length > 8) throw new Error("ink accepts at most 8 colors");
  return targets;
}

function pointDistanceSquared(point: number[], target: number[]) {
  return (point[0] - target[0]) ** 2 + (point[1] - target[1]) ** 2 + (point[2] - target[2]) ** 2;
}

function segmentDistanceSquared(point: number[], start: number[], end: number[]) {
  const direction = end.map((channel, index) => channel - start[index]);
  const length = direction.reduce((total, channel) => total + channel * channel, 0);
  if (!length) return pointDistanceSquared(point, start);
  const offset = point.map((channel, index) => channel - start[index]);
  const projection = direction.reduce(
    (total, channel, index) => total + channel * offset[index],
    0,
  );
  const t = Math.max(0, Math.min(1, projection / length));
  return pointDistanceSquared(
    point,
    start.map((channel, index) => channel + direction[index] * t),
  );
}

function inkDistanceSquared(point: number[], targets: number[][]) {
  let best = pointDistanceSquared(point, targets[0]);
  for (let index = 1; index < targets.length; index++) {
    best = Math.min(best, segmentDistanceSquared(point, targets[index - 1], targets[index]));
  }
  return best;
}

export function distanceToInkSquared(point: number[], ink: string) {
  return inkDistanceSquared(point, inkTarget(ink));
}

function inkMask(data: Buffer, ink: string, tolerance: number) {
  const targets = inkTarget(ink);
  const limit = tolerance * tolerance;
  const mask = new Uint8Array(size * size);

  for (let pixel = 0; pixel < size * size; pixel++) {
    const at = pixel * 3;
    const point = [data[at], data[at + 1], data[at + 2]];
    mask[pixel] = inkDistanceSquared(point, targets) <= limit ? 1 : 0;
  }
  return mask;
}

export function measureMaskComponents(mask: Uint8Array): InkComponents {
  const labels = new Int32Array(mask.length).fill(-1);
  const components: InkComponent[] = [];
  const totals: { x: number; y: number }[] = [];
  const boxes: { left: number; top: number; right: number; bottom: number }[] = [];

  for (let start = 0; start < mask.length; start++) {
    if (!mask[start] || labels[start] >= 0) continue;
    const label = components.length;
    const queue = [start];
    labels[start] = label;
    totals.push({ x: 0, y: 0 });
    boxes.push({ left: size, top: size, right: -1, bottom: -1 });
    let count = 0;

    for (let at = 0; at < queue.length; at++) {
      const pixel = queue[at];
      const x = pixel % size;
      const y = Math.floor(pixel / size);
      count++;
      totals[label].x += x;
      totals[label].y += y;
      boxes[label].left = Math.min(boxes[label].left, x);
      boxes[label].top = Math.min(boxes[label].top, y);
      boxes[label].right = Math.max(boxes[label].right, x);
      boxes[label].bottom = Math.max(boxes[label].bottom, y);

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
        if (!mask[next] || labels[next] >= 0) continue;
        labels[next] = label;
        queue.push(next);
      }
    }

    const margin = 2;
    components.push({
      label,
      count,
      touchesEdge:
        boxes[label].left <= margin ||
        boxes[label].top <= margin ||
        boxes[label].right >= size - margin - 1 ||
        boxes[label].bottom >= size - margin - 1,
      center: [totals[label].x / count, totals[label].y / count],
      box: [
        boxes[label].left,
        boxes[label].top,
        boxes[label].right - boxes[label].left + 1,
        boxes[label].bottom - boxes[label].top + 1,
      ],
    });
  }
  return { mask, labels, components };
}

export function measureInkComponents(data: Buffer, ink: string, tolerance: number): InkComponents {
  return measureMaskComponents(inkMask(data, ink, tolerance));
}

function measureInk(data: Buffer, ink: string, tolerance: number) {
  const mask = inkMask(data, ink, tolerance);
  let count = 0;
  let xTotal = 0;
  let yTotal = 0;
  let left = size;
  let top = size;
  let right = -1;
  let bottom = -1;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const pixel = y * size + x;
      if (!mask[pixel]) continue;

      count++;
      xTotal += x;
      yTotal += y;

      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x);
      bottom = Math.max(bottom, y);
    }
  }

  const stats: InkStats = { count, coverage: count / (size * size) };
  if (count) {
    stats.box = [left, top, right - left + 1, bottom - top + 1];
    stats.center = [xTotal / count, yTotal / count];
  }
  return { mask, stats };
}

function broadBackdrop(part: InkComponent) {
  return (
    part.count / (size * size) > 0.2 && part.box[2] >= size * 0.85 && part.box[3] >= size * 0.85
  );
}

function centralInkComponents(measured: InkComponents) {
  return measured.components.filter(
    (part) => !part.touchesEdge && !broadBackdrop(part) && part.count >= 8,
  );
}

export function centralInkMeasurement(measured: InkComponents) {
  const central = centralInkComponents(measured);
  return {
    parts: central.length,
    coverage: central.reduce((total, part) => total + part.count, 0) / (size * size),
  };
}

export function centralInkMask(measured: InkComponents) {
  const central = new Set(centralInkComponents(measured).map((part) => part.label));
  if (!central.size) return undefined;
  const mask = new Uint8Array(measured.mask.length);
  for (let pixel = 0; pixel < measured.mask.length; pixel++)
    mask[pixel] = central.has(measured.labels[pixel]) ? 1 : 0;
  return mask;
}

function inkPanel(mask: Uint8Array) {
  const panel = Buffer.alloc(size * size * 3);
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i]) continue;
    panel.fill(255, i * 3, i * 3 + 3);
  }
  return panel;
}

function inkDifference(original: Uint8Array, result: Uint8Array) {
  const panel = Buffer.alloc(size * size * 3);
  let intersection = 0;
  let union = 0;
  for (let i = 0; i < original.length; i++) {
    const before = Boolean(original[i]);
    const after = Boolean(result[i]);
    if (before && after) {
      intersection++;
      panel.fill(255, i * 3, i * 3 + 3);
    } else if (before) {
      panel[i * 3] = 255;
      panel[i * 3 + 1] = 48;
      panel[i * 3 + 2] = 48;
    } else if (after) {
      panel[i * 3 + 1] = 190;
      panel[i * 3 + 2] = 255;
    }
    if (before || after) union++;
  }
  return { panel, intersection, union, iou: union ? intersection / union : 1 };
}

function inkMatch(original: Buffer, result: Buffer, ink: string, tolerance: number) {
  if (!Number.isFinite(tolerance) || tolerance < 0 || tolerance > 255)
    throw new Error("ink tolerance must be between 0 and 255");
  inkTarget(ink);
  const before = measureInk(original, ink, tolerance);
  const after = measureInk(result, ink, tolerance);
  const difference = inkDifference(before.mask, after.mask);
  return { before, after, difference };
}

function distanceField(mask: Uint8Array) {
  const missing = 1e6;
  const diagonal = Math.SQRT2;
  const distance = new Float32Array(mask.length);
  for (let pixel = 0; pixel < mask.length; pixel++) distance[pixel] = mask[pixel] ? 0 : missing;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const pixel = y * size + x;
      if (!distance[pixel]) continue;
      let best = distance[pixel];
      if (x) best = Math.min(best, distance[pixel - 1] + 1);
      if (y) best = Math.min(best, distance[pixel - size] + 1);
      if (x && y) best = Math.min(best, distance[pixel - size - 1] + diagonal);
      if (x < size - 1 && y) best = Math.min(best, distance[pixel - size + 1] + diagonal);
      distance[pixel] = best;
    }
  }

  for (let y = size - 1; y >= 0; y--) {
    for (let x = size - 1; x >= 0; x--) {
      const pixel = y * size + x;
      if (!distance[pixel]) continue;
      let best = distance[pixel];
      if (x < size - 1) best = Math.min(best, distance[pixel + 1] + 1);
      if (y < size - 1) best = Math.min(best, distance[pixel + size] + 1);
      if (x < size - 1 && y < size - 1)
        best = Math.min(best, distance[pixel + size + 1] + diagonal);
      if (x && y < size - 1) best = Math.min(best, distance[pixel + size - 1] + diagonal);
      distance[pixel] = best;
    }
  }
  return distance;
}

function contourDifference(original: Uint8Array, result: Uint8Array) {
  if (!original.some(Boolean) || !result.some(Boolean)) return undefined;
  const originalDistance = distanceField(original);
  const resultDistance = distanceField(result);
  const values: number[] = [];

  for (let pixel = 0; pixel < original.length; pixel++) {
    if (original[pixel] && !result[pixel]) values.push(resultDistance[pixel]);
    if (result[pixel] && !original[pixel]) values.push(originalDistance[pixel]);
  }
  values.sort((a, b) => a - b);
  if (!values.length) return { count: 0, mean: 0, p90: 0, max: 0 };

  const scale = 100 / size;
  const mean = values.reduce((total, value) => total + value, 0) / values.length;
  return {
    count: values.length,
    mean: mean * scale,
    p90: values[Math.floor((values.length - 1) * 0.9)] * scale,
    max: values[values.length - 1] * scale,
  };
}

export function compareMasks(original: Uint8Array, result: Uint8Array) {
  let intersection = 0;
  let union = 0;
  for (let pixel = 0; pixel < original.length; pixel++) {
    const before = Boolean(original[pixel]);
    const after = Boolean(result[pixel]);
    if (before && after) intersection++;
    if (before || after) union++;
  }
  return {
    intersection,
    union,
    iou: union ? intersection / union : 1,
    contour: contourDifference(original, result),
  };
}

export function dilateMask(mask: Uint8Array, radius: number) {
  if (!Number.isFinite(radius) || radius < 0) throw new Error("mask radius must not be negative");
  const distance = distanceField(mask);
  const dilated = new Uint8Array(mask.length);
  for (let pixel = 0; pixel < mask.length; pixel++)
    dilated[pixel] = distance[pixel] <= radius ? 1 : 0;
  return dilated;
}

export function analyzeInk(original: Buffer, result: Buffer, ink: string, tolerance = 64) {
  const match = inkMatch(original, result, ink, tolerance);
  const referenceMeasured = measureInkComponents(original, ink, tolerance);
  const renderMeasured = measureInkComponents(result, ink, tolerance);
  const beforeCentral = centralInkMask(referenceMeasured);
  const afterCentral = centralInkMask(renderMeasured);
  const empty = new Uint8Array(size * size);
  const central =
    beforeCentral || afterCentral
      ? compareMasks(beforeCentral ?? empty, afterCentral ?? empty)
      : undefined;

  return {
    match,
    referenceMeasured,
    renderMeasured,
    central,
  };
}

export async function compareInk(
  reference: Buffer,
  drawing: string,
  background: string,
  ink: string,
  tolerance = 64,
) {
  const { original, result } = await rasters(reference, drawing, background);
  const analysis = analyzeInk(original, result, ink, tolerance);
  const { match, referenceMeasured, renderMeasured, central } = analysis;
  const panels = [
    inkPanel(match.before.mask),
    inkPanel(match.after.mask),
    match.difference.panel,
  ].map((input, index) => ({ input, raw, left: index * size, top: 0 }));
  const strip = await sharp({ create: { ...raw, width: size * 3, background: "black" } })
    .composite(panels)
    .png()
    .toBuffer();
  return {
    strip,
    reference: match.before.stats,
    render: match.after.stats,
    referenceComponents: referenceMeasured.components,
    renderComponents: renderMeasured.components,
    intersection: match.difference.intersection,
    union: match.difference.union,
    iou: match.difference.iou,
    centralIou: central?.iou,
    centralContour: central?.contour,
  };
}

if (import.meta.main) {
  const [reference, svg, background = "#ffffff"] = process.argv.slice(2);
  const { strip, error } = await compare(
    Buffer.from(await Bun.file(reference).bytes()),
    await Bun.file(svg).text(),
    background,
  );
  await Bun.write("out/comparison.png", strip);
  console.log("Mean absolute RGB error", error.toFixed(2));
}
