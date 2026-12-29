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

export async function compare(reference: Buffer, drawing: string, background: string) {
  const rendered = new Resvg(drawing, { fitTo: { mode: "width", value: size } }).render().asPng();
  const original = await pixels(reference, background);
  const result = await pixels(rendered, background);
  const delta = Buffer.alloc(original.length);
  const blend = Buffer.alloc(original.length);
  let total = 0;
  for (let i = 0; i < original.length; i++) {
    const difference = Math.abs(original[i] - result[i]);
    total += difference;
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
  return { strip, error: total / original.length };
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
