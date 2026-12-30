import { ColorMode, Hierarchical, PathSimplifyMode, vectorize } from "@neplex/vectorizer";
import { extractLayers } from "./layers";
import sharp from "sharp";
import { size } from "./compare";
import { svg, geometry } from "./svg";
import { tileOutline } from "./drawing";

export type Format = "tile" | "mark" | "mono" | "image";

export async function corner(source: Buffer) {
  const pixel = await sharp(source)
    .toColourspace("srgb")
    .removeAlpha()
    .extract({ left: 0, top: 0, width: 3, height: 3 })
    .resize(1, 1)
    .raw()
    .toBuffer();
  return "#" + pixel.toString("hex");
}

async function prepare(source: Buffer, format: Format, background: string) {
  const image = sharp(source).resize(size, size, { fit: "fill" }).toColourspace("srgb");
  if (format === "image" || format === "tile")
    return image.png({ palette: true, colours: 64, dither: 0 }).toBuffer();

  const rgb = Buffer.from(background.slice(1), "hex");
  const data = await image.ensureAlpha().raw().toBuffer();
  for (let offset = 0; offset < data.length; offset += 4) {
    const distance = Math.max(
      ...Array.from(rgb, (channel, index) => Math.abs(data[offset + index] - channel)),
    );
    if (distance < (format === "mono" ? 100 : 42)) data[offset + 3] = 0;
    else if (format === "mono") data.fill(rgb[0] > 128 ? 52 : 235, offset, offset + 3);
  }
  return sharp(data, { raw: { width: size, height: size, channels: 4 } })
    .png()
    .toBuffer();
}

export async function trace(source: Buffer, format: Format) {
  const { width, height } = await sharp(source).metadata();
  if (width !== height || width < 3)
    throw new Error("Crop your icon to a square at least 3 pixels wide");
  const background = await corner(source);
  const png = await prepare(source, format, background);
  const output = await vectorize(png, {
    colorMode: ColorMode.Color,
    hierarchical: Hierarchical.Stacked,
    filterSpeckle: 3,
    colorPrecision: 7,
    layerDifference: 8,
    mode: PathSimplifyMode.Spline,
    cornerThreshold: 60,
    lengthThreshold: 4,
    maxIterations: 10,
    spliceThreshold: 45,
    pathPrecision: 1,
  });
  const paths = output.slice(
    output.indexOf(">", output.indexOf("<svg")) + 1,
    output.lastIndexOf("</svg>"),
  );
  if (!paths.includes("<path")) throw new Error("No shapes found");
  const group = `<g transform="scale(${100 / size})">${paths}</g>`;
  const body =
    format === "tile"
      ? `<clipPath id="bounds">${geometry(tileOutline)}</clipPath><g clip-path="url(#bounds)">${group}</g>`
      : group;
  return {
    drawing: svg(body, 1024),
    background,
    layers: extractLayers(paths, size, format === "tile"),
  };
}

if (import.meta.main) {
  const [path, format = "image"] = process.argv.slice(2);
  if (!["tile", "mark", "mono", "image"].includes(format))
    throw new Error("Expected tile, mark, mono or image");
  const { drawing, layers } = await trace(
    Buffer.from(await Bun.file(path).bytes()),
    format as Format,
  );
  await Bun.write("out/trace.svg", drawing);
  await Bun.write("out/trace.json", JSON.stringify(layers, null, 2));
}
