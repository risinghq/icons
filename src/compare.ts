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

function inkTarget(ink: string) {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})(?:[0-9a-f]{2})?$/i.exec(ink);
  if (!match) throw new Error("ink must be a #rrggbb or #rrggbbaa color");
  return match.slice(1, 4).map((channel) => parseInt(channel, 16));
}

function measureInk(data: Buffer, ink: string, tolerance: number) {
  const [red, green, blue] = inkTarget(ink);
  const limit = tolerance * tolerance;

  const mask = new Uint8Array(size * size);
  let count = 0;
  let xTotal = 0;
  let yTotal = 0;
  let left = size;
  let top = size;
  let right = -1;
  let bottom = -1;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const at = (y * size + x) * 3;
      const distance =
        (data[at] - red) ** 2 + (data[at + 1] - green) ** 2 + (data[at + 2] - blue) ** 2;
      if (distance > limit) continue;

      const pixel = y * size + x;
      mask[pixel] = 1;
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

export async function compareInk(
  reference: Buffer,
  drawing: string,
  background: string,
  ink: string,
  tolerance = 64,
) {
  const { original, result } = await rasters(reference, drawing, background);
  const match = inkMatch(original, result, ink, tolerance);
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
    intersection: match.difference.intersection,
    union: match.difference.union,
    iou: match.difference.iou,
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
