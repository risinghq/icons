import { Resvg } from "@resvg/resvg-js";
import sharp from "sharp";
import type { Region } from "./compare";
import type { Drawing, Shape } from "./drawing";
import { size } from "./raster";
import { renderIcon } from "./svg";

const panelWidth = 720;
const lineInk = "#ff00aa";
const pointInk = "#00c8ff";

// Grid lines at this spacing leave roughly ten to a panel.
const spacings = [1, 2, 5, 10];

function shapePoints(shape: Shape): (readonly [number, number])[] {
  if ("points" in shape) return shape.points.map(([x, y]) => [x, y]);
  if (shape.kind === "ellipse") return [[shape.cx, shape.cy]];
  return [];
}

// The bare lines of a drawing: every shape as a thin outline, without paint or
// blur, inside the transforms that place it.
function wireframe(node: Drawing, width: number): Drawing {
  const outline = (shape: Shape): Drawing[] => [
    { kind: "paint", shape, paint: lineInk, line: { width } },
    ...shapePoints(shape).map(([cx, cy]): Drawing => ({
      kind: "paint",
      shape: { kind: "ellipse", cx, cy, rx: width * 2.5, ry: width * 2.5 },
      paint: pointInk,
    })),
  ];

  switch (node.kind) {
    case "group":
      return { kind: "group", children: node.children.map((child) => wireframe(child, width)) };
    case "paint":
      return { kind: "group", children: outline(node.shape) };
    case "move":
      return { ...node, child: wireframe(node.child, width) };
    case "clip":
      return {
        kind: "group",
        children: [wireframe(node.child, width), ...outline(node.boundary)],
      };
    case "cutout":
      return {
        kind: "group",
        children: [wireframe(node.child, width), ...node.holes.flatMap(outline)],
      };
    default:
      return wireframe(node.child, width);
  }
}

function gridLines({ x, y, width, height }: Region) {
  const spacing = spacings.find((step) => width / step <= 12) ?? 10;
  const letter = width / 45;
  const label = (text: number, left: number, top: number) =>
    `<text x="${left}" y="${top}" font-size="${letter}" fill="#000" stroke="#fff" stroke-width="${letter / 5}" paint-order="stroke">${text}</text>`;
  const line = (d: string) =>
    `<path d="${d}" stroke="#808080" stroke-width="${width / 900}" opacity="0.7"/>`;

  const marks: string[] = [];
  for (let at = Math.ceil(x / spacing) * spacing; at < x + width; at += spacing)
    marks.push(line(`M${at} ${y}v${height}`), label(at, at + letter / 4, y + letter));
  for (let at = Math.ceil(y / spacing) * spacing; at < y + height; at += spacing)
    marks.push(line(`M${x} ${at}h${width}`), label(at, x + letter / 4, at - letter / 4));
  return marks.join("");
}

/** Three enlarged panels: the reference, the drawing, and the drawing's lines on the reference. */
export async function enlarge(
  drawing: Drawing,
  { reference, background }: { reference: Buffer; background: string },
  region: Region,
) {
  const { x, y, width, height } = region;
  const panelHeight = Math.round((panelWidth * height) / width);
  const draw = (recipe: Drawing, extra = "") => {
    const source = renderIcon("enlarged", () => recipe, panelWidth)
      .replace('viewBox="0 0 100 100"', `viewBox="${x} ${y} ${width} ${height}"`)
      .replace(/ height="\d+"/, ` height="${panelHeight}"`)
      .replace(/<\/svg>$/, extra + "</svg>");
    return new Resvg(source).render().asPng();
  };

  const pixel = 100 / size;
  const crop = {
    left: Math.floor(x / pixel),
    top: Math.floor(y / pixel),
    width: Math.round(width / pixel),
    height: Math.round(height / pixel),
  };
  const enlarged = await sharp(reference)
    .extract(crop)
    .resize(panelWidth, panelHeight, { fit: "fill", kernel: "cubic" })
    .png()
    .toBuffer();

  const grid = gridLines(region);
  const nothing: Drawing = { kind: "group", children: [] };
  const second = panelWidth + 8;
  const third = second * 2;
  return sharp({
    create: { width: third + panelWidth, height: panelHeight, channels: 3, background },
  })
    .composite([
      { input: enlarged, left: 0, top: 0 },
      { input: draw(nothing, grid), left: 0, top: 0 },
      { input: draw(drawing, grid), left: second, top: 0 },
      { input: enlarged, left: third, top: 0 },
      { input: draw(wireframe(drawing, width / 300), grid), left: third, top: 0 },
    ])
    .png()
    .toBuffer();
}
