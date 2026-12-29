import { fill, group, icon, path, shadow, stroke, type Drawing, type Shape } from "./drawing";

export const ink = "#210f39";
export const pink = "#ff8bbb";
export const lime = "#b4ff54";
export const yellow = "#faf735";

export const line = (data: string, width = 6) => stroke(path(data), ink, { width, cap: "round" });

export function sticker(edges: Shape[], art: Drawing, small = art) {
  const outline = edges.map((shape) =>
    group(stroke(shape, "white", { width: 13, join: "round" }), fill(shape, "white")),
  );
  return icon(({ px }) => {
    const label = group(...outline, px <= 16 ? small : art);
    return px <= 32 ? label : shadow(label, { dy: 7, blur: 0.6, opacity: 0.18 });
  });
}
