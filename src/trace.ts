import { artwork } from "./layers";
import { renderIcon } from "./svg";
import { recipeFor } from "./models";
import { cameraLayers } from "./camera";
import { reconstruct } from "./reconstruct";
import sharp from "sharp";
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

export async function trace(source: Buffer, format: Format, id = "import") {
  const { width, height } = await sharp(source).metadata();
  if (width !== height || width < 3)
    throw new Error("Crop your icon to a square at least 3 pixels wide");
  const background = await corner(source);
  const recipe = id === "app1-4" ? cameraLayers : recipeFor(id);
  const layers = recipe ?? (await reconstruct(source, format, background, id));
  const drawing = renderIcon(id, () => artwork(layers), 1024);
  return { layers, drawing, background };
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
