import { isDrawingId, loadLayers } from "./library";
import { design } from "./study";
import { Resvg } from "@resvg/resvg-js";
import { loadIcon, names } from "./catalog";
import { artwork } from "./layers";
import { renderIcon } from "./svg";
import { sourceFor } from "./sources";
import { ico } from "./ico";

const sizes = [16, 32, 48, 180, 192, 512, 1024];

function raster(source: string, size: number) {
  return new Resvg(source, { fitTo: { mode: "width", value: size } }).render().asPng();
}

async function render(name: string) {
  return exportSet("out/" + name, await loadIcon(name));
}

async function exportSet(folder: string, draw: (px: number) => string) {
  const frames = new Map<number, Buffer>();
  for (const size of sizes) {
    const source = draw(size);
    if (size === 32) await Bun.write(folder + "/favicon.svg", source);
    if (size === 1024) await Bun.write(folder + "/icon.svg", source);
    const png = raster(source, size);
    if (size <= 48) frames.set(size, png);
    const file = size === 180 ? "apple-touch-icon" : `icon-${size}`;
    await Bun.write(`${folder}/${file}.png`, png);
  }

  await Bun.write(folder + "/favicon.ico", ico(frames));
  console.log(folder);
  return frames;
}

function sample(png: Buffer, x: number, y: number, size: number) {
  return `<image x="${x}" y="${y}" width="${size}" height="${size}" xlink:href="data:image/png;base64,${png.toString("base64")}"/>`;
}

async function row(name: string, index: number) {
  const draw = await loadIcon(name);
  const frames = await exportSet("out/" + name, draw);
  const large = await Bun.file(`out/${name}/icon-512.png`).bytes();
  const scaled = raster(await Bun.file(`out/${name}/favicon.svg`).text(), 16);
  const onBackground = (x: number, frames: Map<number, Buffer>, scaled: Buffer) =>
    sample(frames.get(16)!, x + 32, 100, 16) +
    sample(scaled, x + 78, 100, 16) +
    sample(frames.get(32)!, x + 124, 92, 32) +
    sample(frames.get(48)!, x + 184, 84, 48);

  const light = draw(32, "#ddd");
  const inverted = new Map(
    [...frames.keys()].map((size) => [size, raster(draw(size, "#ddd"), size)]),
  );
  const small = raster(light, 16);

  return `<g transform="translate(0 ${index * 216})">
    ${sample(Buffer.from(large), 28, 28, 160)}
    ${onBackground(200, frames, scaled)}${onBackground(460, inverted, small)}
  </g>`;
}

async function gallery() {
  const rows = await Promise.all(names.map(row));
  const sheet = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="720" height="${216 * names.length}">
    <rect width="720" height="100%" fill="#f3f3f5"/>
    <rect x="460" width="260" height="100%" fill="#1c1c20"/>
    ${rows.join("")}
  </svg>`;
  await Bun.write("out/preview.png", raster(sheet, 720));
}

const target = process.argv[2];
if (!target) await gallery();
else if (target.endsWith(".json") || isDrawingId(target)) {
  const data = target.endsWith(".json")
    ? await Bun.file(target).json()
    : await loadLayers(sourceFor(target));
  if (!data.family) await Bun.write("out/imported/layers.json", JSON.stringify(data, null, 2));
  const drawing = data.family ? undefined : artwork(data);
  const recipe = drawing ? () => drawing : design(data);
  await exportSet("out/imported", (px) => renderIcon(target, recipe, px));
} else if (target.endsWith(".svg")) {
  const drawing = await Bun.file(target).text();
  const image = new Resvg(drawing);
  if (image.width !== image.height) throw new Error("An icon needs a square SVG canvas");
  await exportSet("out/imported", () => drawing);
} else if (names.includes(target)) await render(target);
else {
  console.error("Choose an app from " + names.join(", "));
  process.exitCode = 1;
}
