import { compose, scene, type Scene } from "./scene";
import { drawModel, type Model } from "./models";
import { surface, type Surface } from "./surface";
import { camera, type cameraLayers } from "./camera";
import { clip, fill, group, move, path, tileOutline, type Paint } from "./drawing";

export type Layers = Scene | TracedLayers | Model | Surface | typeof cameraLayers;

type TracedLayers = {
  span: number;
  tile: boolean;
  palette: string[];
  shapes: { color: number; x: number; y: number; d: string }[];
};

export function sceneLayers(data: Layers): Scene {
  if ("model" in data && data.model === "scene") return data;
  return scene(artwork(data), data.tile);
}

export function artwork(data: Layers, palette: readonly Paint[] = data.palette) {
  if ("model" in data) {
    if (data.model === "scene") return compose(data, palette);
    if (data.model === "recipe") return drawModel(data, palette);
    if (data.model === "surface") return surface(data, palette);
    if (data.model === "camera") return camera(palette);
    throw new Error("Unknown drawing model");
  }
  if (
    !Number.isFinite(data.span) ||
    data.span <= 0 ||
    !Array.isArray(data.shapes) ||
    !data.shapes.length ||
    !Array.isArray(palette)
  )
    throw new Error("Expected a positive span, palette and shapes");
  const parts = data.shapes.map(({ x, y, d, color }, index) => {
    if (
      !Number.isInteger(color) ||
      !palette[color] ||
      typeof d !== "string" ||
      !d.trim() ||
      !Number.isFinite(x) ||
      !Number.isFinite(y)
    )
      throw new Error("Invalid layer " + index);
    return move(fill(path(d), palette[color]), { pivot: [0, 0], x, y });
  });
  const picture = move(group(...parts), { pivot: [0, 0], scale: 100 / data.span });
  return data.tile ? clip(picture, tileOutline) : picture;
}
