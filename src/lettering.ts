import { create, type Font } from "fontkit";
import { group, move, type Paint } from "./drawing";
import { shape, white } from "./forms";
import { readFileSync } from "node:fs";

const inter = create(
  readFileSync(
    import.meta.dir +
      "/../node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2",
  ),
) as Font;

export function lettering(
  text: string,
  x: number,
  y: number,
  width: number,
  height: number,
  weight = 700,
  ink: Paint = white,
) {
  const run = inter.getVariation({ wght: weight }).layout(text);
  const { minX, minY, maxX, maxY } = run.bbox;
  if (!(maxX > minX && maxY > minY) || run.glyphs.some((glyph) => glyph.id === 0))
    throw new Error("Unsupported lettering: " + text);

  const sx = width / (maxX - minX),
    sy = height / (maxY - minY);
  let cursor = 0;

  const letters = run.glyphs.map((glyph, i) => {
    const pos = run.positions[i];
    const start = cursor + pos.xOffset;
    cursor += pos.xAdvance;
    const outline = glyph.path.toSVG();
    if (!outline) return group();
    return move(shape(outline, ink), { pivot: [0, 0], x: start, y: pos.yOffset });
  });

  return move(group(...letters), {
    pivot: [0, 0],
    x: x - minX * sx,
    y: y + maxY * sy,
    scale: [sx, -sy],
  });
}
