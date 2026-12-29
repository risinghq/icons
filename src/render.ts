import { Resvg } from "@resvg/resvg-js";
import { svg, type Icon } from "./art";
import { ico } from "./ico";

const apps = new Bun.Glob("*/icon.ts").scanSync({ cwd: import.meta.dir + "/../apps" });
const names = Array.from(apps, (path) => path.split("/")[0]).sort();
const sizes = [16, 32, 48, 180, 192, 512, 1024];

function raster(source: string, size: number) {
  return new Resvg(source, { fitTo: { mode: "width", value: size } }).render().asPng();
}

async function render(name: string) {
  const icon: Icon = (await import(`../apps/${name}/icon.ts`)).default;
  const folder = "out/" + name;
  return exportSet(folder, svg(icon("small"), 32), svg(icon("full"), 1024));
}

async function exportSet(folder: string, small: string, full: string) {
  await Bun.write(folder + "/favicon.svg", small);
  await Bun.write(folder + "/icon.svg", full);

  const frames = new Map<number, Buffer>();
  for (const size of sizes) {
    const png = raster(size <= 32 ? small : full, size);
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
  const frames = await render(name);
  const large = await Bun.file(`out/${name}/icon-512.png`).bytes();
  const onBackground = (x: number) =>
    Array.from(frames, ([size, png]) =>
      sample(png, x + size * 4 - size / 2, 108 - size / 2, size),
    ).join("");

  return `<g transform="translate(0 ${index * 216})">
    ${sample(Buffer.from(large), 28, 28, 160)}
    ${onBackground(200)}${onBackground(460)}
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
else if (target.endsWith(".svg")) {
  const drawing = await Bun.file(target).text();
  const image = new Resvg(drawing);
  if (image.width !== image.height) throw new Error("An icon needs a square SVG canvas");
  await exportSet("out/imported", drawing, drawing);
} else if (names.includes(target)) await render(target);
else {
  console.error("Choose an app from " + names.join(", "));
  process.exitCode = 1;
}
