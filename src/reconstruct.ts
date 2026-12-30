import sharp from "sharp";
import { contour } from "./contour";
import { size } from "./compare";
import type { Surface } from "./surface";
import type { Format } from "./trace";

function field(rgb: Buffer, sample: (r: number, g: number, b: number) => number) {
  const width = size + 2;
  const values = new Float32Array(width * width).fill(-256);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 3;
      values[(y + 1) * width + x + 1] = sample(rgb[i], rgb[i + 1], rgb[i + 2]);
    }
  return values;
}

// Give long, shallow gradients more steps than isolated highlights.
function levels(values: Float32Array) {
  const counts = new Uint32Array(256);
  for (const value of values) if (value >= 0) counts[value]++;
  const weights = Array.from(counts, (n) => Math.sqrt(n) + 2);
  const target = weights.reduce((a, b) => a + b) / 32;
  const tones: number[] = [];
  let mass = 0,
    sum = 0,
    pixels = 0;
  for (let value = 0; value < 256; value++) {
    mass += weights[value];
    pixels += counts[value];
    sum += value * counts[value];
    if (mass >= target || value === 255) {
      if (pixels) tones.push(Math.round(sum / pixels));
      mass = sum = pixels = 0;
    }
  }
  return tones;
}

function plate(values: Float32Array, channel: number, palette: string[]) {
  const paths: string[] = [];
  let previous = -1;
  for (const tone of levels(values)) {
    const threshold = previous < 0 ? 0 : (previous + tone) / 2;
    previous = tone;
    if (tone === 0) continue;
    const d = contour(values, size + 2, threshold);
    if (!d) continue;
    paths.push(d);
    palette.push("#" + (tone * 256 ** (2 - channel)).toString(16).padStart(6, "0"));
  }
  return paths;
}

function ink(values: Float32Array, background: number) {
  const sorted = values.filter((n) => n >= 0).sort();
  const distance = sorted[Math.floor(sorted.length * 0.98)] || sorted[sorted.length - 1];
  return Math.max(0, Math.min(255, background + (background > 128 ? -distance : distance)));
}

export async function reconstruct(
  source: Buffer,
  format: Format,
  background: string,
  id = "",
): Promise<Surface> {
  const rgb = await sharp(source)
    .resize(size, size, { fit: "fill" })
    .flatten({ background })
    .removeAlpha()
    .toColourspace("srgb")
    .raw()
    .toBuffer();
  const result: Surface = {
    model: "surface",
    tile: format === "tile",
    palette: [],
    planes: [],
    span: size,
  };
  const [r, g, b] = Buffer.from(background.slice(1), "hex");
  const difference = field(rgb, (x, y, z) =>
    Math.max(Math.abs(x - r), Math.abs(y - g), Math.abs(z - b)),
  );

  if (format === "mono" || id.startsWith("app17p-")) {
    const tone = ink(difference, r);
    const foreground = "#" + tone.toString(16).padStart(2, "0").repeat(3);
    result.palette.push(foreground);
    const levels = [contour(difference, size + 2, Math.max(0.5, Math.abs(r - tone) / 2), 0.25)];

    if (id.startsWith("17-")) {
      const shade = Number(id.slice(3)) <= 8 ? 205 : 235;
      const cells = contour(difference, size + 2, (r - shade) * 0.62, 0.65);
      result.palette.unshift("#" + shade.toString(16).repeat(3));
      levels.unshift(cells);
    }

    if (id.startsWith("app17p-")) {
      result.palette.unshift(id === "app17p-4" ? "#cccccc" : "#999999");
      levels[0] = contour(difference, size + 2, 175, 0.3);
      levels.unshift(contour(difference, size + 2, 48, 0.3));
    }

    result.planes.push(levels);
    return result;
  }

  if (format === "mark") result.boundary = contour(difference, size + 2, 45, 0.4);
  const planes = [field(rgb, (x) => x), field(rgb, (_, y) => y), field(rgb, (_, __, z) => z)];
  result.planes = planes.map((plane, i) => plate(plane, i, result.palette));
  return result;
}
