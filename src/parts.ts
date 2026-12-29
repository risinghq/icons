import { ellipse, empty, fill, group, mirrored, path, stroke } from "./drawing";

export function face(px: number, ink = "#151228", spacing = 30) {
  const eye = fill(ellipse(50 - spacing / 2, 44, 6, 9), ink);
  const glint = px > 32 ? fill(ellipse(52 - spacing / 2, 40, 2.3), "white") : empty();
  const smile = stroke(path("M39 61q11 14 22 0"), ink, { width: px <= 32 ? 6 : 4, cap: "round" });
  return group(mirrored(group(eye, glint)), smile);
}
