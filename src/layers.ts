import { camera, type cameraLayers } from "./camera";
import { clip, fill, group, move, path, tileOutline, type Paint } from "./drawing";

export type Layers = TracedLayers | typeof cameraLayers;

type TracedLayers = {
  span: number;
  tile: boolean;
  palette: string[];
  shapes: { color: number; x: number; y: number; d: string }[];
};

// Only the pinned vectorizer's translated paths enter here. Reject changes to
// its output instead of silently dropping geometry.
export function extractLayers(paths: string, span: number, tile: boolean): Layers {
  const palette: string[] = [];
  const shapes: TracedLayers["shapes"] = [];
  const pattern =
    /<path d="([^"]*)" fill="(#[0-9A-Fa-f]{6})" transform="translate\(([-.\d]+),([-.\d]+)\)"\/>/g;
  const rest = paths.replace(pattern, (_, d: string, paint: string, x: string, y: string) => {
    if (!d) return "";
    let color = palette.indexOf(paint);
    if (color === -1) color = palette.push(paint) - 1;
    shapes.push({ d, color, x: Number(x), y: Number(y) });
    return "";
  });
  if (rest.trim() || !shapes.length)
    throw new Error("Expected translated paths from the vectorizer");
  return { span, tile, palette, shapes };
}

export function artwork(data: Layers, palette: readonly Paint[] = data.palette) {
  if ("model" in data) {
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
