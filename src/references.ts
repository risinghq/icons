import { corner, type Format } from "./trace";
import { artwork, sceneLayers } from "./layers";
import { renderIcon } from "./svg";
import { linear, type Drawing, type Icon } from "./drawing";
import { scene, compose } from "./scene";
import { sourceFor } from "./sources";
import { recipeFor } from "./models";
import { cameraLayers } from "./camera";
import { recipes } from "./sheets";
import { signature, swirl } from "./signatures";
import { faces, buddy } from "./faces";
import {
  objects,
  runway,
  booklet,
  location,
  blast,
  pixelSticker,
  calendar,
  stripes,
  limePin,
} from "./objects";
import { badges } from "./badges";
import { panel, dot, sun, pupil, smile, place } from "./forms";
import type { Layers } from "./layers";
import { findLayers } from "./library";

const aliases: Record<string, string> = {
  "3-10": "5-1",
  "6-3": "app10-1",
  "6-7": "8-1",
  "10-11": "3-2",
  "12-2": "5-1",
  "14-18": "16-1",
  "app11-4-1": "5-1",
  "app11-4-2": "app11-1",
  "app11-4-3": "9-5",
  "app16-1": "14-26",
  "app14-1": "10-44",
  "app14-2": "10-23",
};
const named: Record<string, string> = {
  "app10-1": "fireball",
  "app12-1": "zap",
  "app17p-1": "eider",
  "app17p-2": "swan",
  "app17p-3": "gull",
  "app17p-4": "goose",
};
const extras: Record<string, Drawing> = {
  "3-3": runway,
  "9-6": panel(
    linear("#fff", "#ede5d8"),
    place(compose(scene(swirl, false), ["#161616"]), 50, 50, 0.65),
  ),
  "12-1": panel(
    "#111",
    dot(18, 65, 41, sun),
    dot(82, 65, 41, sun),
    pupil(36, 62, 9),
    pupil(64, 62, 9),
    place(smile(), 50, 72, 0.4),
  ),
  "12-5": booklet,
  "12-8": location,
  "12-9": blast,
  "app4-1": buddy("#cbe6ff"),
  "app5p-1": pixelSticker,
  "app7-2": calendar,
  "app14-3": stripes,
  "app14-7": limePin,
};

export async function reference(id: string, tile: boolean): Promise<Layers> {
  const source = sourceFor(id);
  const key = aliases[source] ?? source;
  const model = recipeFor(id) ?? recipeFor(key);
  if (model) return model;
  if (key === "app1-4") return cameraLayers;

  const [sheet, no] = key.split("-");
  const name = recipes[Number(sheet)]?.[Number(no) - 1] ?? named[key];
  if (name) {
    const draw: Icon = (await import(`../apps/${name}/icon.ts`)).default;
    return scene(draw({ px: 1024, ink: sheet === "7" ? "#dedede" : undefined }), tile);
  }

  const parts =
    signature(key) ??
    faces[key] ??
    extras[key] ??
    (sheet === "14" ? badges[+no] : sheet === "10" ? objects[+no] : undefined);
  if (!parts) throw new Error("Missing construction " + id);
  return scene(parts, tile);
}

export async function study(source: Buffer, format: Format, id: string) {
  const master = (await findLayers(id)) ?? (await reference(id, format === "tile"));
  const layers = sceneLayers(master);
  const drawing = renderIcon(id, () => artwork(layers), 1024);
  return { layers, drawing, background: await corner(source) };
}
