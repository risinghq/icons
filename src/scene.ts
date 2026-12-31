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
          : "colors" in paint
            ? {
                ...paint,
                colors: paint.colors.map(color) as unknown as typeof paint.colors,
              }
            : { ...paint, stops: paint.stops.map(([level, ink]) => [level, color(ink)]) };
      return { ...node, paint: mapped };
    }
    case "shadow":
      return { ...node, light: { ...node.light }, child: recolor(node.child, color) };
    default:
      return { ...node, child: recolor(node.child, color) };
  }
}

export function normalizeColor(value: string) {
  const color = value.toLowerCase();
  if (color === "white") return "#ffffff";
  if (!/^#[0-9a-f]{3,4}$/.test(color)) return color;
  return "#" + Array.from(color.slice(1), (digit) => digit + digit).join("");
}

export function scene(drawing: Drawing, tile: boolean): Scene {
  const palette: string[] = [];
  const indexed = recolor(drawing, (value) => {
    const color = normalizeColor(value);
    if (!palette.includes(color)) palette.push(color);
    return String(palette.indexOf(color));
  });
  return { model: "scene", tile, palette, drawing: indexed };
}

export function compose(data: Scene, palette: readonly Paint[]) {
  return recolor(data.drawing, (index) => {
    const ink = palette[Number(index)];
    if (typeof ink !== "string" || !/^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/i.test(ink))
      throw new Error("Invalid scene color " + index + " (" + ink + ")");
    return ink;
  });
}

export function compactPalette(data: Scene): Scene {
  const used = new Set<number>();
  recolor(data.drawing, (value) => {
    if (!/^\d+$/.test(value)) throw new Error("Invalid scene color " + value);
    used.add(Number(value));
    return value;
  });
  for (const index of used) {
    if (!data.palette[index]) throw new Error("Unknown scene color " + index);
  }

  const kept = data.palette
    .map((color, index) => ({ color, index }))
    .filter(({ index }) => used.has(index));
  if (kept.length === data.palette.length) return data;
  const remap = new Map(kept.map(({ index }, position) => [index, String(position)]));
  return {
    ...data,
    palette: kept.map(({ color }) => color),
    drawing: recolor(data.drawing, (value) => {
      const index = remap.get(Number(value));
      if (index === undefined) throw new Error("Unknown scene color " + value);
      return index;
    }),
  };
}
