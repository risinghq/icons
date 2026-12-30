import sharp from "sharp";
import { Resvg } from "@resvg/resvg-js";
import { loadIcon } from "./catalog";

import { mkdir } from "node:fs/promises";

await mkdir("out", { recursive: true });
const names = process.argv.slice(2);
if (!names.length) throw new Error("Pass one or more monochrome drawing names");
const sizes = [96, 16, 24, 32, 60];
const rows = [];
for (const name of names) {
  const draw = await loadIcon(name);
  const panels: { input: Buffer; left: number; top: number }[] = [];
  for (const [background, ink] of [
    ["white", "#000000"],
    ["black", "#ffffff"],
  ]) {
    const images = sizes.map((size, index) => {
      const svg = draw(size, ink);
      return {
        input: new Resvg(svg).render().asPng(),
        top: (120 - size) / 2,
        left: [12, 132, 174, 226, 290][index],
      };
    });
    panels.push({
      input: await sharp({ create: { width: 370, height: 120, channels: 3, background } })
        .composite(images)
        .png()
        .toBuffer(),
      left: panels.length * 370,
      top: rows.length * 120,
    });
  }
  rows.push(panels);
}
await sharp({ create: { width: 740, height: rows.length * 120, channels: 3, background: "white" } })
  .composite(rows.flat())
  .png()
  .toFile("out/polarity.png");
console.log("out/polarity.png", sizes, names);
