import type { Drawing, Paint } from "./drawing";

export type Scene = { model: "scene"; tile: boolean; palette: string[]; drawing: Drawing };

function recolor(node: Drawing, color: (value: string) => string): Drawing {
  switch (node.kind) {
    case "group":
      return { ...node, children: node.children.map((child) => recolor(child, color)) };
    case "paint": {
      const paint = node.paint;
      const mapped: Paint =
        typeof paint === "string"
          ? color(paint)
          : { ...paint, stops: paint.stops.map(([level, ink]) => [level, color(ink)]) };
      return { ...node, paint: mapped };
    }
    case "shadow":
      return { ...node, light: { ...node.light }, child: recolor(node.child, color) };
    default:
      return { ...node, child: recolor(node.child, color) };
  }
}

export function scene(drawing: Drawing, tile: boolean): Scene {
  const palette: string[] = [];
  const indexed = recolor(drawing, (value) => {
    if (!palette.includes(value)) palette.push(value);
    return String(palette.indexOf(value));
  });
  return { model: "scene", tile, palette, drawing: indexed };
}

export function compose(data: Scene, palette: readonly Paint[]) {
  return recolor(data.drawing, (index) => {
    const ink = palette[Number(index)];
    if (typeof ink !== "string" || !ink) throw new Error("Invalid scene color " + index);
    return ink;
  });
}
