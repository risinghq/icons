import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import sharp from "sharp";
import { Resvg } from "@resvg/resvg-js";
import type { CornerPoint, Drawing, Paint, Point, Shape, TaperPoint } from "./drawing";
import { enlarge } from "./enlarge";
import { artwork, sceneLayers, type Layers } from "./layers";
import { isDrawingId, loadLayers, saveLayers } from "./library";
import { saveProof } from "./proof-store";
import { proofReference, referencePanel } from "./proof-image";
import { compactPalette, normalizeColor, type Scene } from "./scene";
import { checkFields } from "./scene-fields";
import {
  compare,
  compareInk,
  drawingOutline,
  pixels,
  renderPixels,
  rgbError,
  size,
  type InkComponent,
  type InkStats,
  type Region,
} from "./compare";
import { coordinateSearch } from "./coordinate-search";
import { fitOutline } from "./fit-outline";
import { fitPaint } from "./fit-paint";
import { solvePaint } from "./solve-paint";
import { solveCorners } from "./solve-corners";
import { solveReveal } from "./solve-reveal";
import { traceFlat } from "./flat-trace";
import { traceInk, traceMask } from "./ink-trace";
import { outlinePicture } from "./outline";
import {
  isOverLimit,
  loadLimits,
  saveLimits,
  tightenLimit,
  type OutlineDistances,
} from "./outline-limits";
import { renderIcon } from "./svg";

type Entry = { node: Drawing; depth: number };

const editableRoots: Record<Drawing["kind"], readonly string[]> = {
  paint: ["shape", "paint", "line"],
  group: [],
  move: ["transform"],
  clip: ["boundary"],
  cutout: ["holes"],
  screen: [],
  soften: ["radius"],
  shadow: ["light"],
};

function entries(drawing: Drawing, depth = 0): Entry[] {
  const result: Entry[] = [{ node: drawing, depth }];
  switch (drawing.kind) {
    case "group":
      for (const child of drawing.children) result.push(...entries(child, depth + 1));
      break;
    case "paint":
      break;
    default:
      result.push(...entries(drawing.child, depth + 1));
  }
  return result;
}

function identify(drawing: Drawing) {
  const nodes = entries(drawing);
  const used = new Set<string>();
  for (const { node } of nodes) {
    if (!node.id) continue;
    if (used.has(node.id)) throw new Error("Duplicate node id " + node.id);
    used.add(node.id);
  }

  let next = 1;
  for (const { node } of nodes) {
    if (node.id) continue;
    while (used.has("n" + next)) next++;
    const id = "n" + next++;
    (node as { id?: string }).id = id;
    used.add(id);
  }
}

function find(drawing: Drawing, id: string) {
  const found = entries(drawing).filter(({ node }) => node.id === id);
  if (!found.length) throw new Error("Unknown node " + id);
  if (found.length > 1) throw new Error("Duplicate node id " + id);
  return found[0].node;
}

function paletteIndex(data: Scene, ink: string) {
  const color = normalizeColor(ink);
  if (!data.palette.includes(color)) data.palette.push(color);
  return String(data.palette.indexOf(color));
}

function indexedInk(data: Scene, ink: string) {
  return /^\d+$/.test(ink) ? ink : paletteIndex(data, ink);
}

function indexedPaint(data: Scene, paint: Paint): Paint {
  if (typeof paint === "string") return indexedInk(data, paint);
  if ("colors" in paint)
    return {
      ...paint,
      colors: paint.colors.map((ink) => indexedInk(data, ink)) as unknown as typeof paint.colors,
    };
  return {
    ...paint,
    stops: paint.stops.map(([stop, ink]) => [stop, indexedInk(data, ink)] as [number, string]),
  };
}

function indexedNode(data: Scene, node: Drawing): Drawing {
  switch (node.kind) {
    case "paint":
      return { ...node, paint: indexedPaint(data, node.paint) };
    case "group":
      return { ...node, children: node.children.map((child) => indexedNode(data, child)) };
    default:
      return { ...node, child: indexedNode(data, node.child) };
  }
}

function compact(value: unknown) {
  return JSON.stringify(value).replaceAll('"', "");
}

function shapeText(shape: Shape) {
  const { kind, ...values } = shape;
  return (
    kind +
    " " +
    Object.entries(values)
      .map(([key, value]) => `${key}=${Array.isArray(value) ? compact(value) : value}`)
      .join(" ")
  );
}

function inkText(ink: string, palette: readonly string[]) {
  const color = /^\d+$/.test(ink) ? palette[Number(ink)] : undefined;
  return color ? `${ink} (${color})` : ink;
}

function paintText(paint: Paint, palette: readonly string[]) {
  if (typeof paint === "string") return inkText(paint, palette);
  if ("colors" in paint)
    return "corners " + paint.colors.map((ink) => inkText(ink, palette)).join(" ");
  return (
    paint.kind +
    " gradient " +
    paint.stops.map(([stop, ink]) => `${stop}:${inkText(ink, palette)}`).join(" ")
  );
}

function describe(node: Drawing, palette: readonly string[]) {
  switch (node.kind) {
    case "paint":
      return (
        shapeText(node.shape) +
        " · " +
        paintText(node.paint, palette) +
        (node.line ? " · stroke " + compact(node.line) : "")
      );
    case "group":
      return node.children.length + " children";
    case "move":
      return compact(node.transform);
    case "clip":
      return shapeText(node.boundary);
    case "cutout":
      return node.holes.length + " holes";
    case "screen":
      return "blend";
    case "soften":
      return "radius " + node.radius;
    case "shadow":
      return compact(node.light);
  }
}

function inspect(data: Scene) {
  const palette = data.palette.map((ink, index) => `palette ${index} ${ink}`).join("\n");
  const tree = entries(data.drawing)
    .map(({ node, depth }) => {
      const indent = "  ".repeat(depth);
      return `${node.id} ${indent}${node.kind} ${describe(node, data.palette)}`;
    })
    .join("\n");
  return palette + "\n" + tree;
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function editable(master: Layers): Scene {
  return clone(sceneLayers(master));
}

async function readScene(file: string): Promise<Scene> {
  const data = await Bun.file(file).json();
  if (data?.model !== "scene" || typeof data.tile !== "boolean" || !Array.isArray(data.palette))
    throw new Error(file + " is not an editable scene; open a drawing first");
  identify(data.drawing);
  return data;
}

async function writeScene(file: string, data: Scene) {
  await Bun.write(file, JSON.stringify(data, null, 2) + "\n");
}

function drawingSvg(name: string, data: Scene, px = 1024) {
  return renderIcon(name, () => artwork(data), px);
}

function validate(name: string, data: Scene) {
  checkFields(data.drawing);
  new Resvg(drawingSvg(name, data, 24)).render();
}

function historyFile(file: string) {
  return file + ".history";
}

async function remember(file: string, before: Scene) {
  const name = historyFile(file);
  const history = (await Bun.file(name).exists()) ? await Bun.file(name).json() : [];
  history.push(before);
  await Bun.write(name, JSON.stringify(history.slice(-50)));
}

async function mutate(file: string, change: (data: Scene) => void) {
  const data = await readScene(file);
  const before = clone(data);
  change(data);
  identify(data.drawing);
  validate(file, data);
  await remember(file, before);
  await writeScene(file, data);
}

function parseValue(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function indexedPaintValue(data: Scene, value: unknown): unknown {
  if (typeof value === "string") return indexedInk(data, value);
  if (typeof value !== "object" || value === null) return value;
  if ("colors" in value && Array.isArray(value.colors))
    return { ...value, colors: value.colors.map((ink) => indexedInk(data, String(ink))) };
  if (!("stops" in value) || !Array.isArray(value.stops)) return value;
  return {
    ...value,
    stops: value.stops.map((stop) =>
      Array.isArray(stop) && typeof stop[1] === "string"
        ? [stop[0], indexedInk(data, stop[1])]
        : stop,
    ),
  };
}

function setProperty(data: Scene, id: string, path: string, value: unknown) {
  const parts = path.split(".");
  if (path === "paint") value = indexedPaintValue(data, value);
  if (parts.some((part) => !part)) throw new Error("Invalid property path " + path);
  const node = find(data.drawing, id);
  const roots = editableRoots[node.kind];
  if (!roots.includes(parts[0])) {
    const choices = roots.length ? "edit " + roots.join(", ") : "it has no editable properties";
    throw new Error(`${id} is a ${node.kind} node without ${parts[0]}; ${choices}`);
  }

  let target: Record<string, unknown> | unknown[] = node;
  for (const [index, part] of parts.slice(0, -1).entries()) {
    const next = (target as Record<string, unknown>)[part];
    if (next === undefined) {
      const container: Record<string, unknown> | unknown[] = /^\d+$/.test(parts[index + 1])
        ? []
        : {};
      (target as Record<string, unknown>)[part] = container;
      target = container;
    } else {
      if (typeof next !== "object" || next === null) throw new Error(part + " is not an object");
      target = next as Record<string, unknown> | unknown[];
    }
  }
  (target as Record<string, unknown>)[parts.at(-1)!] = value;
}

function replaceNode(node: Drawing, id: string, replacement: Drawing): boolean {
  if (node.kind === "group") {
    const children = node.children as Drawing[];
    const index = children.findIndex((child) => child.id === id);
    if (index >= 0) {
      children[index] = replacement;
      return true;
    }
    return children.some((child) => replaceNode(child, id, replacement));
  }
  if (node.kind === "paint") return false;
  if (node.child.id === id) {
    (node as { child: Drawing }).child = replacement;
    return true;
  }
  return replaceNode(node.child, id, replacement);
}

function freshId(drawing: Drawing) {
  const used = new Set(entries(drawing).map(({ node }) => node.id));
  let next = 1;
  while (used.has("n" + next)) next++;
  return "n" + next;
}

function transformNode(
  data: Scene,
  id: string,
  transform: {
    x: number;
    y: number;
    scale: number | readonly [number, number];
    angle: number;
    pivot?: [number, number];
  },
) {
  const node = find(data.drawing, id);
  if (node.kind === "move") {
    Object.assign(node.transform, transform);
    return id;
  }
  const wrapperId = freshId(data.drawing);
  const replacement: Drawing = { kind: "move", child: node, transform, id: wrapperId };
  if (data.drawing.id === id) {
    (data as { drawing: Drawing }).drawing = replacement;
    return wrapperId;
  }
  if (!replaceNode(data.drawing, id, replacement))
    throw new Error("Could not place a transform around " + id);
  return wrapperId;
}

function reorderNode(node: Drawing, id: string, index: number): boolean {
  if (node.kind !== "group") {
    return node.kind !== "paint" && reorderNode(node.child, id, index);
  }
  const children = node.children as Drawing[];
  const from = children.findIndex((child) => child.id === id);
  if (from >= 0) {
    if (!Number.isInteger(index) || index < 0 || index >= children.length)
      throw new Error("Invalid group index " + index);
    const [child] = children.splice(from, 1);
    children.splice(index, 0, child);
    return true;
  }
  return children.some((child) => reorderNode(child, id, index));
}

type Removal = { found: false } | { found: true; node: Drawing | null };

function removeNode(node: Drawing, id: string): Removal {
  if (node.id === id) return { found: true, node: null };
  if (node.kind === "paint") return { found: false };

  if (node.kind !== "group") {
    const result = removeNode(node.child, id);
    if (!result.found) return result;
    if (!result.node) return { found: true, node: null };
    return { found: true, node: { ...node, child: result.node } };
  }

  let found = false;
  const children: Drawing[] = [];
  for (const child of node.children) {
    const result = removeNode(child, id);
    if (!result.found) {
      children.push(child);
      continue;
    }
    found = true;
    if (result.node) children.push(result.node);
  }
  if (!found) return { found: false };
  return { found: true, node: children.length ? { ...node, children } : null };
}

async function proofPair(reference: Buffer, svg: string, background: string, tile: boolean) {
  const rendered = new Resvg(svg, { fitTo: { mode: "width", value: size } }).render().asPng();
  const panel = tile ? rendered : await sharp(rendered).flatten({ background }).png().toBuffer();
  const pair = await sharp(reference)
    .ensureAlpha()
    .extend({ right: size, background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .composite([{ input: panel, left: size, top: 0 }])
    .webp({ lossless: true })
    .toBuffer();
  return "data:image/webp;base64," + pair.toString("base64");
}

function option(args: string[], name: string) {
  const index = args.indexOf(name);
  if (index < 0) return undefined;
  const value = args[index + 1];
  if (!value || value.startsWith("--")) throw new Error("Missing value for " + name);
  return value;
}

function defaultOut(file: string, suffix: string) {
  return file.replace(/\.json$/, "") + suffix;
}

async function openDrawing(args: string[]) {
  const [id, explicitOut] = args.filter((arg) => !arg.startsWith("--"));
  if (!isDrawingId(id)) throw new Error("Choose a reference drawing id");
  const out = explicitOut ?? join("out/editor", id + ".json");
  if ((await Bun.file(out).exists()) && !args.includes("--replace"))
    throw new Error(out + " already exists; pass --replace to open a fresh copy");
  const data = editable(await loadLayers(id));
  identify(data.drawing);
  mkdirSync(dirname(out), { recursive: true });
  await writeScene(out, data);
  console.log(out + " · " + entries(data.drawing).length + " addressable nodes");
}

async function inspectDrawing(args: string[]) {
  const data = await readScene(args[0]);
  console.log(inspect(data));
}

function gridOverlay(source: string) {
  const lines = [];
  for (const at of [10, 20, 30, 40, 50, 60, 70, 80, 90]) {
    lines.push(
      `<path d="M${at} 0V100M0 ${at}H100" stroke="#ff00aa" stroke-width="0.14" opacity="0.38"/>`,
      `<text x="${at}" y="3.4" font-size="2.8" fill="#ff00aa" font-family="monospace" text-anchor="middle" opacity="0.75">${at}</text>`,
      `<text x="1" y="${at + 3}" font-size="2.8" fill="#ff00aa" font-family="monospace" opacity="0.75">${at}</text>`,
    );
  }
  return source.replace("</svg>", lines.join("") + "</svg>");
}

async function renderDrawing(args: string[]) {
  const [file] = args;
  const data = await readScene(file);
  const px = Number(option(args, "--size") ?? 1024);
  if (!Number.isInteger(px) || px < 1) throw new Error("--size must be a positive integer");
  let svg = drawingSvg(file, data, px);
  if (args.includes("--grid")) svg = gridOverlay(svg);
  const svgFile = option(args, "--svg") ?? defaultOut(file, ".svg");
  const pngFile = option(args, "--png") ?? defaultOut(file, ".png");
  await Bun.write(svgFile, svg);
  const png = new Resvg(svg, { fitTo: { mode: "width", value: px } }).render().asPng();
  await Bun.write(pngFile, png);
  console.log(svgFile + "\n" + pngFile);
}

function canvas(value: number) {
  return (value * 100) / size;
}

function coordinate(value: number) {
  return canvas(value).toFixed(1);
}

function signed(value: number) {
  const text = Math.abs(value).toFixed(1);
  return (value < 0 ? "-" : "+") + text;
}

function inkStatsText(label: string, stats: InkStats) {
  if (!stats.box || !stats.center) return label + ": no matching ink";
  const [x, y, width, height] = stats.box;
  const [cx, cy] = stats.center;
  return (
    `${label}: box ${coordinate(x)},${coordinate(y)} size ${coordinate(width)} x ${coordinate(height)}` +
    `; center ${coordinate(cx)},${coordinate(cy)}; coverage ${(stats.coverage * 100).toFixed(1)}%`
  );
}

function inkDeltaText(reference: InkStats, render: InkStats) {
  if (!reference.box || !render.box || !reference.center || !render.center) return undefined;
  const width = canvas(render.box[2] - reference.box[2]);
  const height = canvas(render.box[3] - reference.box[3]);
  const x = canvas(render.center[0] - reference.center[0]);
  const y = canvas(render.center[1] - reference.center[1]);
  return `delta: size ${signed(width)} x ${signed(height)}; center ${signed(x)},${signed(y)}`;
}

function centralInkComponents(parts: readonly InkComponent[]) {
  const central = parts
    .filter((part) => !part.touchesEdge && part.count >= 8)
    .sort((a, b) => b.count - a.count);
  const source = central.length ? central : [...parts].sort((a, b) => b.count - a.count);
  return source.slice(0, 3);
}

function inkComponentText(part: InkComponent) {
  const [x, y, width, height] = part.box;
  const [cx, cy] = part.center;
  return (
    `box ${coordinate(x)},${coordinate(y)} size ${coordinate(width)} x ${coordinate(height)}` +
    `; center ${coordinate(cx)},${coordinate(cy)}`
  );
}

function pairedInkComponents(reference: readonly InkComponent[], render: readonly InkComponent[]) {
  const pairs: { original?: InkComponent; result?: InkComponent }[] = [];
  const remaining = centralInkComponents(render);

  for (const original of centralInkComponents(reference)) {
    let nearest = -1;
    let nearestDistance = Infinity;
    for (const [index, result] of remaining.entries()) {
      const distance =
        (result.center[0] - original.center[0]) ** 2 + (result.center[1] - original.center[1]) ** 2;
      if (distance < nearestDistance) {
        nearest = index;
        nearestDistance = distance;
      }
    }
    const result = nearest >= 0 ? remaining.splice(nearest, 1)[0] : undefined;
    pairs.push({ original, result });
  }

  for (const result of remaining) pairs.push({ result });
  return pairs;
}

function inkComponentLines(reference: readonly InkComponent[], render: readonly InkComponent[]) {
  const pairs = pairedInkComponents(reference, render);
  if (pairs.length < 2) return [];
  const lines: string[] = [];

  for (const [index, pair] of pairs.entries()) {
    const { original, result } = pair;
    if (original && result) {
      lines.push(
        `component ${index + 1}: reference ${inkComponentText(original)} · render ${inkComponentText(result)}`,
      );
    } else {
      const side = original ? "reference" : "render";
      lines.push(
        `component ${index + 1}: only in ${side} ${inkComponentText((original ?? result)!)}`,
      );
    }
  }
  return lines;
}

async function compareOutline(id: string, file: string, data: Scene) {
  const { reference, background } = await referencePanel(id);
  const match = await drawingOutline(reference, drawingSvg(id, data), background, data.tile);
  const out = defaultOut(file, "-outline.png");
  await sharp(outlinePicture(match), { raw: { width: size, height: size, channels: 4 } })
    .png()
    .toFile(out);

  if (match.gap === null) return ["outline: too few clear edges to measure", out];
  const distances = `missing ${match.missing.toFixed(2)}; extra ${match.extra.toFixed(2)}`;
  return [
    `outline gap ${match.gap.toFixed(2)} units: ${distances}; 95% within ${match.far!.toFixed(2)}`,
    out,
  ];
}

async function compareDrawing(args: string[]) {
  const [id, file] = args;
  const data = await readScene(file);
  const svg = drawingSvg(id, data);
  const { reference, background } = await referencePanel(id);
  const { strip, error } = await compare(reference, svg, background);
  const out = option(args, "--out") ?? defaultOut(file, "-comparison.png");
  await Bun.write(out, strip);
  const lines = ["Mean absolute RGB error " + error.toFixed(2)];
  lines.push(...(await compareOutline(id, file, data)));

  const ink = option(args, "--ink");
  if (ink) {
    const tolerance = Number(option(args, "--tolerance") ?? 64);
    const inkOut = option(args, "--ink-out") ?? defaultOut(file, "-ink.png");
    const proof = await compareInk(reference, svg, background, ink, tolerance);
    await Bun.write(inkOut, proof.strip);
    const centralOverlap =
      proof.centralIou !== undefined && Math.abs(proof.centralIou - proof.iou) > 0.0005
        ? `; central overlap ${(proof.centralIou * 100).toFixed(1)}%`
        : "";
    lines.push(
      `ink ${ink}: overlap ${(proof.iou * 100).toFixed(1)}%${centralOverlap}; coverage ${(proof.reference.coverage * 100).toFixed(1)}% -> ${(proof.render.coverage * 100).toFixed(1)}%`,
      inkStatsText("reference", proof.reference),
      inkStatsText("render", proof.render),
    );
    if (proof.centralContour?.count)
      lines.push(
        `contour mismatch: mean ${proof.centralContour.mean.toFixed(1)}; p90 ${proof.centralContour.p90.toFixed(1)}; max ${proof.centralContour.max.toFixed(1)}`,
      );
    const delta = inkDeltaText(proof.reference, proof.render);
    if (delta) lines.push(delta);
    lines.push(...inkComponentLines(proof.referenceComponents, proof.renderComponents));
    lines.push(inkOut);
  }
  lines.push(out);
  console.log(lines.join("\n"));
}

async function changeDrawing(args: string[]) {
  const [file, id, path, raw] = args;
  if (!path || raw === undefined)
    throw new Error("set needs a file, node id, property path and value");
  await mutate(file, (data) => setProperty(data, id, path, parseValue(raw)));
  console.log(id + " " + path + " = " + raw);
}

async function paletteDrawing(args: string[]) {
  const [file, indexText, color] = args;
  const index = Number(indexText);
  if (!Number.isInteger(index) || !/^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/i.test(color ?? ""))
    throw new Error("palette needs a file, numeric color index and #rrggbb or #rrggbbaa color");
  await mutate(file, (data) => {
    if (index < 0 || index >= data.palette.length)
      throw new Error("Unknown palette color " + index);
    data.palette[index] = normalizeColor(color);
  });
  console.log("palette " + index + " = " + color);
}

async function addDrawing(args: string[]) {
  const [file, parentId, source, position] = args;
  if (!source) throw new Error("add needs a file, parent group id and node JSON");
  const text = source.startsWith("@") ? await Bun.file(source.slice(1)).text() : source;
  const node = JSON.parse(text) as Drawing;
  await mutate(file, (data) => {
    const parent = find(data.drawing, parentId);
    if (parent.kind !== "group") throw new Error(parentId + " is not a group");
    const children = parent.children as Drawing[];
    const index = position === undefined ? children.length : Number(position);
    if (!Number.isInteger(index) || index < 0 || index > children.length)
      throw new Error("Invalid insertion index " + position);
    children.splice(index, 0, indexedNode(data, node));
  });
  console.log("added under " + parentId);
}

function parseScale(text: string) {
  const parts = text.replace(/^\[|\]$/g, "").split(",");
  const values = parts.map(Number);
  if (![1, 2].includes(values.length) || values.some((value) => !Number.isFinite(value)))
    throw new Error("scale must be a number or sx,sy");
  return values.length === 1 ? values[0] : ([values[0], values[1]] as const);
}

async function transformDrawing(args: string[]) {
  const [file, id, xText, yText, scaleText, angleText, pivotX, pivotY] = args;
  const values = [xText, yText, angleText].map(Number);
  if (!id || !scaleText || values.some((value) => !Number.isFinite(value)))
    throw new Error("transform needs a file, node id, x, y, scale and angle");
  const scale = parseScale(scaleText);
  const pivot = [pivotX, pivotY].map(Number);
  const hasPivot = pivotX !== undefined;
  if (
    hasPivot !== (pivotY !== undefined) ||
    (hasPivot && pivot.some((value) => !Number.isFinite(value)))
  )
    throw new Error("transform pivot needs both x and y");
  let transformed = id;
  await mutate(file, (data) => {
    transformed = transformNode(data, id, {
      x: values[0],
      y: values[1],
      scale,
      angle: values[2],
      ...(pivotX === undefined ? {} : { pivot: pivot as [number, number] }),
    });
  });
  console.log("transformed " + id + (transformed === id ? "" : " as " + transformed));
}

type FitValues = {
  x: number;
  y: number;
  scaleX: number;
  scaleY: number;
  angle: number;
};

type FitParameter = keyof FitValues;

function scalePair(scale: number | readonly [number, number] | undefined) {
  if (Array.isArray(scale)) return [scale[0], scale[1]] as const;
  const value = scale ?? 1;
  return [value, value] as const;
}

function fitStart(node: Drawing): FitValues & { pivot?: [number, number] } {
  if (node.kind !== "move") return { x: 0, y: 0, scaleX: 1, scaleY: 1, angle: 0, pivot: [50, 50] };
  const [scaleX, scaleY] = scalePair(node.transform.scale);
  return {
    x: node.transform.x ?? 0,
    y: node.transform.y ?? 0,
    scaleX,
    scaleY,
    angle: node.transform.angle ?? 0,
    pivot: node.transform.pivot ? [...node.transform.pivot] : undefined,
  };
}

function fitTransform(values: FitValues, uniform: boolean, pivot: [number, number] | undefined) {
  const scale: number | readonly [number, number] = uniform
    ? values.scaleX
    : [values.scaleX, values.scaleY];
  return {
    x: values.x,
    y: values.y,
    scale,
    angle: values.angle,
    ...(pivot ? { pivot } : {}),
  };
}

function frozenParameters(args: string[]) {
  const raw = option(args, "--freeze");
  const frozen = new Set<FitParameter>();
  if (!raw) return frozen;
  for (const name of raw.split(",")) {
    if (name === "scale") {
      frozen.add("scaleX");
      frozen.add("scaleY");
    } else if (["x", "y", "angle"].includes(name)) {
      frozen.add(name as FitParameter);
    } else {
      throw new Error("--freeze accepts x, y, scale and angle");
    }
  }
  return frozen;
}

async function coordinateFit(
  start: FitValues,
  uniform: boolean,
  frozen: ReadonlySet<FitParameter>,
  evaluate: (values: FitValues) => Promise<number>,
  rounds: number,
) {
  const minimum: Record<FitParameter, number> = {
    x: 0.05,
    y: 0.05,
    scaleX: 0.001,
    scaleY: 0.001,
    angle: 0.05,
  };
  const step: Record<FitParameter, number> = {
    x: 2,
    y: 2,
    scaleX: 0.04,
    scaleY: 0.04,
    angle: 2,
  };
  const parameters = (
    uniform
      ? (["x", "y", "scaleX", "angle"] as const)
      : (["x", "y", "scaleX", "scaleY", "angle"] as const)
  ).filter((parameter) => !frozen.has(parameter));
  if (!parameters.length) throw new Error("fit has no unfrozen transform parameters");
  const vectorStart = parameters.map((parameter) => start[parameter]);

  async function evaluateVector(vector: readonly number[]) {
    const values = { ...start };
    parameters.forEach((parameter, index) => {
      values[parameter] = vector[index];
    });
    if (uniform) values.scaleY = values.scaleX;
    if (
      !values.scaleX ||
      !values.scaleY ||
      Math.sign(values.scaleX) !== Math.sign(start.scaleX) ||
      Math.sign(values.scaleY) !== Math.sign(start.scaleY)
    )
      return Infinity;
    return evaluate(values);
  }

  const fit = await coordinateSearch(
    vectorStart,
    evaluateVector,
    parameters.map((parameter) => step[parameter]),
    parameters.map((parameter) => minimum[parameter]),
    rounds,
  );
  const values = { ...start };
  parameters.forEach((parameter, index) => {
    values[parameter] = fit.values[index];
  });
  if (uniform) values.scaleY = values.scaleX;
  return { values, score: fit.score, initialScore: fit.initialScore };
}

function roundedFit(values: FitValues): FitValues {
  const round = (value: number) => Math.round(value * 10000) / 10000;
  return {
    x: round(values.x),
    y: round(values.y),
    scaleX: round(values.scaleX),
    scaleY: round(values.scaleY),
    angle: round(values.angle),
  };
}

async function fitDrawing(args: string[]) {
  const [id, file, targetId] = args;
  if (!isDrawingId(id) || !file || !targetId)
    throw new Error("fit needs a reference drawing id, file and node id");
  const original = await readScene(file);
  const working = clone(original);
  const target = find(working.drawing, targetId);
  const start = fitStart(target);
  const uniform = args.includes("--uniform");
  if (uniform) start.scaleY = start.scaleX;
  const pivot = start.pivot;
  const region = regionOption(args);
  const initialTransform = fitTransform(start, uniform, pivot);
  const fittedId = transformNode(working, targetId, initialTransform);

  const { reference, background } = await referencePanel(id);
  const originalPixels = await pixels(reference, background);
  const rounds = Number(option(args, "--rounds") ?? 24);
  if (!Number.isInteger(rounds) || rounds < 1 || rounds > 100)
    throw new Error("--rounds must be an integer from 1 to 100");

  async function evaluate(values: FitValues) {
    const trial = clone(working);
    const move = find(trial.drawing, fittedId);
    if (move.kind !== "move") throw new Error(fittedId + " is not a transform");
    Object.assign(move.transform, fitTransform(values, uniform, pivot));
    const result = await renderPixels(drawingSvg(id, trial), background);
    return rgbError(originalPixels, result, region);
  }

  const fit = await coordinateFit(start, uniform, frozenParameters(args), evaluate, rounds);
  const values = roundedFit(fit.values);
  const finalScore = await evaluate(values);
  const finalTransform = fitTransform(values, uniform, pivot);
  await mutate(file, (data) => {
    transformNode(data, targetId, finalTransform);
  });

  console.log(
    `fitted ${targetId}${fittedId === targetId ? "" : " as " + fittedId} · RGB error ${fit.initialScore.toFixed(2)} -> ${finalScore.toFixed(2)}`,
  );
}

const pathNumber = /-?(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?/gi;

function pathNumbers(d: string) {
  return [...d.matchAll(pathNumber)].map((match) => Number(match[0]));
}

function replacePathNumbers(d: string, values: readonly number[]) {
  let index = 0;
  const replaced = d.replace(pathNumber, () => String(values[index++]));
  if (index !== values.length) throw new Error("Path number count changed while fitting");
  return replaced;
}

type FittedShape = Exclude<Shape, { kind: "rect" | "tile" }>;

function requireFittedShape(shape: Shape | undefined, owner: string): FittedShape {
  if (!shape || shape.kind === "rect" || shape.kind === "tile")
    throw new Error(owner + " is not a path, taper, blob, polygon or ellipse shape");
  return shape;
}

function readFittedShape(node: Drawing, id: string, hole: number | undefined) {
  if (hole === undefined)
    return requireFittedShape(node.kind === "paint" ? node.shape : undefined, id);
  if (node.kind !== "cutout") throw new Error(id + " is not a cutout, so it has no holes");
  return requireFittedShape(node.holes[hole], `hole ${hole} of ${id}`);
}

function writeFittedShape(node: Drawing, hole: number | undefined, shape: FittedShape) {
  if (node.kind === "paint") Object.assign(node, { shape });
  if (node.kind === "cutout")
    Object.assign(node, { holes: node.holes.map((old, index) => (index === hole ? shape : old)) });
}

// A circle has one radius here, so fitting cannot turn it into an ellipse.
function shapeNumbers(shape: FittedShape): number[] {
  if (shape.kind === "path") return pathNumbers(shape.d);
  if ("points" in shape) return shape.points.flat();
  const { cx, cy, rx, ry } = shape;
  return rx === ry ? [cx, cy, rx] : [cx, cy, rx, ry];
}

function withShapeNumbers(shape: FittedShape, values: readonly number[]): FittedShape {
  if (shape.kind === "path") return { ...shape, d: replacePathNumbers(shape.d, values) };
  if (shape.kind === "ellipse") {
    const [cx, cy, rx, ry = rx] = values;
    return { ...shape, cx, cy, rx, ry };
  }
  if (shape.kind === "blob") {
    const points = shape.points.map((_, index): Point => [
      values[index * 2],
      values[index * 2 + 1],
    ]);
    return { ...shape, points };
  }
  const points = shape.points.map((_, index): TaperPoint | CornerPoint => [
    values[index * 3],
    values[index * 3 + 1],
    values[index * 3 + 2],
  ]);
  return { ...shape, points };
}

function hasNegativeSize(shape: FittedShape) {
  if (shape.kind === "ellipse") return shape.rx < 0 || shape.ry < 0;
  if (shape.kind === "path" || shape.kind === "blob") return false;
  return shape.points.some(([, , size]) => size < 0);
}

function holeOption(args: string[]) {
  const raw = option(args, "--hole");
  if (raw === undefined) return undefined;
  const hole = Number(raw);
  if (!Number.isInteger(hole) || hole < 0) throw new Error("--hole must be a hole index from 0");
  return hole;
}

function regionOption(args: string[]): Region | undefined {
  const raw = option(args, "--region");
  if (raw === undefined) return undefined;

  const values = raw.split(",").map(Number);
  const [x, y, width, height] = values;
  const inside = x >= 0 && y >= 0 && x + width <= 100 && y + height <= 100;
  if (values.length !== 4 || !values.every(Number.isFinite) || !inside || width < 1 || height < 1)
    throw new Error("--region needs x,y,width,height inside the 100-unit canvas");
  return { x, y, width, height };
}

function selectedPathNumbers(args: string[], count: number) {
  const raw = option(args, "--indexes");
  if (!raw) return Array.from({ length: count }, (_, index) => index);
  const selected = [...new Set(raw.split(",").map(Number))].sort((a, b) => a - b);
  if (
    !selected.length ||
    selected.some((index) => !Number.isInteger(index) || index < 0 || index >= count)
  )
    throw new Error("--indexes must list path number indexes from 0 to " + (count - 1));
  return selected;
}

async function enlargeDrawing(args: string[]) {
  const [id, file] = args;
  if (!isDrawingId(id) || !file) throw new Error("enlarge needs a reference drawing id and file");
  const data = await readScene(file);
  const region = regionOption(args) ?? { x: 0, y: 0, width: 100, height: 100 };
  const out = option(args, "--out") ?? defaultOut(file, "-enlarged.png");
  await Bun.write(out, await enlarge(artwork(data), await referencePanel(id), region));
  console.log(out);
}

async function fitPathDrawing(args: string[]) {
  const [id, file, targetId] = args;
  if (!isDrawingId(id) || !file || !targetId)
    throw new Error("fit-path needs a reference drawing id, file and node id");
  const original = await readScene(file);
  const working = clone(original);
  const hole = holeOption(args);
  const region = regionOption(args);
  const shape = readFittedShape(find(working.drawing, targetId), targetId, hole);
  const numbers = shapeNumbers(shape);
  if (!numbers.length) throw new Error(targetId + " has no numeric path coordinates");
  if (!option(args, "--indexes") && shape.kind === "path" && /[Aa]/.test(shape.d))
    throw new Error("fit-path needs --indexes for an arc path so its flags stay fixed");
  const selected = selectedPathNumbers(args, numbers.length);
  const start = selected.map((index) => numbers[index]);

  const { reference, background } = await referencePanel(id);
  const originalPixels = await pixels(reference, background);
  const rounds = Number(option(args, "--rounds") ?? 16);
  const step = Number(option(args, "--step") ?? 2);
  if (!Number.isInteger(rounds) || rounds < 1 || rounds > 100)
    throw new Error("--rounds must be an integer from 1 to 100");
  if (!Number.isFinite(step) || step <= 0 || step > 10)
    throw new Error("--step must be positive and no larger than 10");

  async function evaluate(vector: readonly number[]) {
    const trial = clone(working);
    const fitted = [...numbers];
    selected.forEach((index, position) => {
      fitted[index] = vector[position];
    });
    const trialShape = withShapeNumbers(shape, fitted);
    if (hasNegativeSize(trialShape)) return Infinity;

    writeFittedShape(find(trial.drawing, targetId), hole, trialShape);
    const result = await renderPixels(drawingSvg(id, trial), background);
    return rgbError(originalPixels, result, region);
  }

  const fit = await coordinateSearch(
    start,
    evaluate,
    selected.map(() => step),
    selected.map(() => 0.05),
    rounds,
  );
  const vector = fit.values.map((value) => Math.round(value * 1000) / 1000);
  const finalScore = await evaluate(vector);
  const fitted = [...numbers];
  selected.forEach((index, position) => {
    fitted[index] = vector[position];
  });

  await mutate(file, (data) => {
    writeFittedShape(find(data.drawing, targetId), hole, withShapeNumbers(shape, fitted));
  });
  console.log(
    `fitted path ${targetId} · RGB error ${fit.initialScore.toFixed(2)} -> ${finalScore.toFixed(2)}`,
  );
}

function identityTransform(node: Drawing) {
  if (node.kind !== "move") return true;
  const [scaleX, scaleY] = scalePair(node.transform.scale);
  return (
    !node.transform.x && !node.transform.y && !node.transform.angle && scaleX === 1 && scaleY === 1
  );
}

function transformedOwners(node: Drawing, id: string, owners: string[] = []): string[] | undefined {
  const chain =
    node.kind === "move" && !identityTransform(node) && node.id ? [...owners, node.id] : owners;
  if (node.id === id) return chain;
  if (node.kind === "paint") return undefined;

  if (node.kind !== "group") return transformedOwners(node.child, id, chain);
  for (const child of node.children) {
    const found = transformedOwners(child, id, chain);
    if (found) return found;
  }
}

function validateTraceTarget(node: Drawing, id: string) {
  if (node.kind === "paint") return;
  if (node.kind !== "group" && node.kind !== "move" && node.kind !== "cutout")
    throw new Error("trace-shape cannot replace a " + node.kind + " subtree such as " + id);
  if (node.kind !== "group") validateTraceTarget(node.child, id);
  else for (const child of node.children) validateTraceTarget(child, id);
}

function uniformTraceInk(data: Scene, node: Drawing, id: string) {
  validateTraceTarget(node, id);
  const paints = new Map<string, string>();

  function visit(part: Drawing) {
    if (part.kind === "paint") {
      if (typeof part.paint !== "string" || !/^\d+$/.test(part.paint))
        throw new Error(id + " does not use one solid palette color; pass --ink explicitly");
      const ink = data.palette[Number(part.paint)];
      if (!/^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/i.test(ink ?? ""))
        throw new Error(id + " uses unknown palette color " + part.paint);
      if (ink.length === 9) throw new Error("trace-shape needs opaque colors");
      paints.set(ink, part.paint);
    } else if (part.kind === "group") for (const child of part.children) visit(child);
    else visit(part.child);
  }

  visit(node);
  if (paints.size !== 1)
    throw new Error(id + " uses " + paints.size + " ink colors; trace a smaller subtree");
  const [ink, paint] = [...paints.entries()][0];
  return { ink, paint };
}

function explicitTraceInk(value: string) {
  const ink = value
    .split(",")
    .map((part) => normalizeColor(part.trim()))
    .join(",");
  for (const part of ink.split(",")) {
    if (!/^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/i.test(part))
      throw new Error("--ink needs #rrggbb colors, optionally joined by commas");
    if (part.length === 9) throw new Error("trace-shape needs opaque colors");
  }
  return ink;
}

function traceMaterial(data: Scene, node: Drawing, id: string, explicit?: string) {
  validateTraceTarget(node, id);
  const uniform = node.kind !== "paint" || !explicit ? uniformTraceInk(data, node, id) : undefined;
  return {
    ink: explicit ?? uniform!.ink,
    paint: node.kind === "paint" ? undefined : uniform!.paint,
  };
}

function requireCanvasCoordinates(data: Scene, id: string) {
  const owners = transformedOwners(data.drawing, id);
  if (owners?.length)
    throw new Error(
      "trace-shape draws in canvas coordinates; reset transform " + owners.join(", ") + " first",
    );
}

function channelMask(data: Buffer, threshold: number) {
  if (!Number.isFinite(threshold) || threshold < 0 || threshold > 255)
    throw new Error("--min-channel must be between 0 and 255");
  const mask = new Uint8Array(size * size);
  for (let pixel = 0; pixel < size * size; pixel++) {
    const at = pixel * 3;
    mask[pixel] = Math.max(data[at], data[at + 1], data[at + 2]) >= threshold ? 1 : 0;
  }
  return mask;
}

async function fitOutlineDrawing(args: string[]) {
  const [id, file] = args;
  if (!isDrawingId(id) || !file)
    throw new Error("fit-outline needs a reference drawing id and file");
  const tries = Number(option(args, "--tries") ?? 5000);
  if (!Number.isInteger(tries) || tries < 1) throw new Error("--tries must be a positive integer");

  const panel = await referencePanel(id);
  const fit = await fitOutline(id, await readScene(file), panel, tries);
  await mutate(file, (data) => {
    (data as { drawing: Drawing }).drawing = fit.scene.drawing;
  });
  const score = `${fit.before.toFixed(2)} -> ${fit.after.toFixed(2)}`;
  console.log(`fitted ${id} · outline score ${score} · ${fit.tries} tries`);
}

async function fitPaintDrawing(args: string[]) {
  const [id, file] = args;
  if (!isDrawingId(id) || !file) throw new Error("fit-paint needs a reference drawing id and file");
  const panel = await referencePanel(id);
  const fit = await fitPaint(id, await readScene(file), panel);
  await mutate(file, (data) => {
    data.palette = fit.scene.palette;
    (data as { drawing: Drawing }).drawing = fit.scene.drawing;
  });
  const flat = (color: number | null) => (color === null ? "unmeasured" : color.toFixed(2));
  console.log(
    `painted ${id} · ${fit.painted} slots · flat colour ${flat(fit.before.color)} -> ${flat(fit.after.color)} · RGB error ${fit.before.rgb.toFixed(2)} -> ${fit.after.rgb.toFixed(2)}`,
  );
}

async function solvePaintDrawing(args: string[]) {
  const [id, file] = args;
  if (!isDrawingId(id) || !file)
    throw new Error("solve-paint needs a reference drawing id and file");
  const only = option(args, "--node")?.split(",");
  const margin = option(args, "--margin");
  const panel = await referencePanel(id);
  const fit = await solvePaint(id, await readScene(file), panel, {
    only: only ? new Set(only) : undefined,
    margin: margin === undefined ? undefined : Number(margin),
  });
  await mutate(file, (data) => {
    data.palette = fit.scene.palette;
    (data as { drawing: Drawing }).drawing = fit.scene.drawing;
  });
  for (const row of fit.report)
    console.log(
      `  ${(row.node as { id?: string }).id ?? "?"}: ${row.before} -> ${row.after} · rmse ${row.rmse.toFixed(1)} (flat ${row.flatRmse.toFixed(1)})`,
    );
  const flat = (color: number | null) => (color === null ? "unmeasured" : color.toFixed(2));
  console.log(
    `solved ${id} · ${fit.report.length} paints · flat colour ${flat(fit.before.color)} -> ${flat(fit.after.color)} · RGB error ${fit.before.rgb.toFixed(2)} -> ${fit.after.rgb.toFixed(2)}` +
      (fit.refused ? " · refused, kept original" : ""),
  );
}

async function solveRevealDrawing(args: string[]) {
  const [id, file] = args;
  const nodeId = option(args, "--node");
  if (!isDrawingId(id) || !file || !nodeId)
    throw new Error("solve-reveal needs a reference drawing id, file and --node");
  const radii = option(args, "--radii")?.split(",").map(Number);
  const panel = await referencePanel(id);
  const fit = await solveReveal(id, await readScene(file), panel, nodeId, radii);
  if (!fit.refused)
    await mutate(file, (data) => {
      data.palette = fit.scene.palette;
      (data as { drawing: Drawing }).drawing = fit.scene.drawing;
    });
  const flat = (color: number | null) => (color === null ? "unmeasured" : color.toFixed(2));
  console.log(
    `revealed ${id} · ${nodeId} · field rmse ${fit.baseline.toFixed(1)} -> ${fit.rmse.toFixed(1)}` +
      (fit.radius !== null
        ? ` · radius ${fit.radius} · under ${fit.under} · over ${fit.over ?? "kept"}`
        : "") +
      ` · flat colour ${flat(fit.before.color)} -> ${flat(fit.after.color)} · RGB error ${fit.before.rgb.toFixed(2)} -> ${fit.after.rgb.toFixed(2)}` +
      (fit.refused ? " · refused, kept original" : ""),
  );
}

async function solveCornersDrawing(args: string[]) {
  const [id, file] = args;
  const nodeId = option(args, "--node");
  if (!isDrawingId(id) || !file || !nodeId)
    throw new Error("solve-corners needs a reference drawing id, file and --node");
  const minTurn = option(args, "--angle");
  const maxCut = option(args, "--cut");
  const panel = await referencePanel(id);
  const fit = await solveCorners(id, await readScene(file), panel, nodeId, {
    minTurn: minTurn === undefined ? undefined : (Number(minTurn) * Math.PI) / 180,
    maxCut: maxCut === undefined ? undefined : Number(maxCut),
  });
  if (!fit.refused)
    await mutate(file, (data) => {
      data.palette = fit.scene.palette;
      (data as { drawing: Drawing }).drawing = fit.scene.drawing;
    });
  for (const join of fit.joins) {
    const at = `(${join.vertex[0].toFixed(1)},${join.vertex[1].toFixed(1)})`;
    const turn = `${Math.round((join.turn * 180) / Math.PI)}°`;
    const detail = join.cuts
      ? `cuts ${join.cuts[0]}/${join.cuts[1]} · region ${join.before.toFixed(2)} -> ${join.after.toFixed(2)}`
      : (join.note ?? "kept sharp");
    console.log(`  ${at} ${turn} · ${detail}`);
  }
  console.log(
    `cornered ${id} · ${nodeId} · ${fit.joins.filter((join) => join.cuts).length} of ${fit.joins.length} joins rounded` +
      ` · RGB error ${fit.before.rgb.toFixed(2)} -> ${fit.after.rgb.toFixed(2)}` +
      (fit.refused ? " · refused, kept original" : ""),
  );
}

async function traceShapeDrawing(args: string[]) {
  const [id, file, targetId] = args;
  if (!isDrawingId(id) || !file || !targetId)
    throw new Error("trace-shape needs a reference drawing id, file and node id");
  const original = await readScene(file);
  const target = find(original.drawing, targetId);
  const explicitInk = option(args, "--ink");
  const minimumChannel = option(args, "--min-channel");
  if (explicitInk && minimumChannel) throw new Error("Use either --ink or --min-channel");
  const material =
    minimumChannel && target.kind === "paint"
      ? { ink: "", paint: undefined }
      : traceMaterial(
          original,
          target,
          targetId,
          explicitInk ? explicitTraceInk(explicitInk) : undefined,
        );
  requireCanvasCoordinates(original, targetId);

  const { reference, background } = await referencePanel(id);
  const originalPixels = await pixels(reference, background);
  const tolerance = Number(option(args, "--tolerance") ?? 64);
  const component = Number(option(args, "--component") ?? 1) - 1;
  const ladderOption = option(args, "--ladder");
  const traceOptions = {
    component,
    within: Number(option(args, "--within") ?? 0.3),
    includeEdges: args.includes("--include-edges"),
    fill: args.includes("--fill-holes"),
    arcs: args.includes("--arcs"),
    ladder: ladderOption === "auto" ? ("auto" as const) : ladderOption?.split(",").map(Number),
  };
  const traced = minimumChannel
    ? traceMask(channelMask(originalPixels, Number(minimumChannel)), traceOptions)
    : traceInk(originalPixels, material.ink, { ...traceOptions, tolerance });

  const beforePixels = await renderPixels(drawingSvg(id, original), background);
  const beforeError = rgbError(originalPixels, beforePixels);
  await mutate(file, (data) => {
    const node = find(data.drawing, targetId);
    requireCanvasCoordinates(data, targetId);
    const shape: Shape = { kind: "path", d: traced.d };
    if (node.kind === "paint") {
      (node as { shape: Shape }).shape = shape;
      delete (node as { line?: unknown }).line;
      return;
    }

    const replacement = traceMaterial(
      data,
      node,
      targetId,
      explicitInk ? explicitTraceInk(explicitInk) : undefined,
    );
    const paint: Drawing = { kind: "paint", shape, paint: replacement.paint!, id: targetId };
    if (data.drawing.id === targetId) {
      (data as { drawing: Drawing }).drawing = paint;
      return;
    }
    if (!replaceNode(data.drawing, targetId, paint))
      throw new Error("Could not replace " + targetId);
  });
  const updated = await readScene(file);
  const afterPixels = await renderPixels(drawingSvg(id, updated), background);
  const afterError = rgbError(originalPixels, afterPixels);
  console.log(
    `traced ${targetId} · ${traced.curves} curves · RGB error ${beforeError.toFixed(2)} -> ${afterError.toFixed(2)} · component ${component + 1} of ${traced.components.length}`,
  );
}

async function traceFlatDrawing(args: string[]) {
  const [id, file] = args;
  if (!isDrawingId(id) || !file)
    throw new Error("trace-flat needs a reference drawing id and file");
  const original = await readScene(file);
  if (original.tile)
    throw new Error("trace-flat replaces the whole drawing, so it cannot keep a tile");

  const { reference, background } = await referencePanel(id);
  const within = Number(option(args, "--within") ?? 0.2);
  const traced = traceFlat(await pixels(reference, background), within);
  await mutate(file, (data) => {
    data.palette = [traced.ink];
    data.drawing = traced.drawing;
    identify(data.drawing);
  });
  console.log(`traced ${traced.curves} curves in ${traced.ink}`);
}

async function reorderDrawing(args: string[]) {
  const [file, id, indexText] = args;
  const index = Number(indexText);
  if (!id || !Number.isInteger(index))
    throw new Error("reorder needs a file, node id and group index");
  await mutate(file, (data) => {
    if (data.drawing.id === id || !reorderNode(data.drawing, id, index))
      throw new Error(id + " is not the child of a group");
  });
  console.log("moved " + id + " to index " + index);
}

async function renameDrawing(args: string[]) {
  const [file, id, name] = args;
  if (!id || !/^[a-z][a-z0-9-]*$/.test(name ?? ""))
    throw new Error("rename needs a file, node id and a lowercase name such as left-eye");
  await mutate(file, (data) => {
    Object.assign(find(data.drawing, id), { id: name });
  });
  console.log("renamed " + id + " to " + name);
}

async function removeDrawing(args: string[]) {
  const [file, id] = args;
  if (!id) throw new Error("remove needs a file and node id");
  await mutate(file, (data) => {
    if (data.drawing.id === id) throw new Error("Cannot remove root node " + id);
    const result = removeNode(data.drawing, id);
    if (!result.found) throw new Error("Unknown node " + id);
    if (!result.node) throw new Error("Cannot remove " + id + " without emptying the scene");
    (data as { drawing: Drawing }).drawing = result.node;
  });
  console.log("removed " + id);
}

async function undoDrawing(args: string[]) {
  const [file] = args;
  const name = historyFile(file);
  const history = (await Bun.file(name).exists()) ? await Bun.file(name).json() : [];
  if (!history.length) throw new Error("No editor history for " + file);
  const data = history.pop();
  validate(file, data);
  await Bun.write(name, JSON.stringify(history));
  await writeScene(file, data);
  console.log("undid one edit · " + history.length + " left");
}

async function recutReference(file: string) {
  const image = sharp(await Bun.file(file).bytes());
  const { width, height } = await image.metadata();
  if (width !== size || height !== size)
    throw new Error(`A reference must be ${size} by ${size} pixels, not ${width} by ${height}`);
  const png = await image.png().toBuffer();
  return proofReference("data:image/png;base64," + png.toString("base64"));
}

async function publishDrawing(args: string[]) {
  const [file, id] = args;
  const recut = option(args, "--reference");
  if (!isDrawingId(id)) throw new Error("publish needs a reference drawing id");
  const opened = await readScene(file);
  const data = compactPalette(opened);
  validate(id, data);
  const svg = drawingSvg(id, data);
  const { reference, background } = await (recut ? recutReference(recut) : referencePanel(id));

  const limits = await loadLimits();
  // The stored limit was measured from the old reference.
  if (recut) delete limits[id];
  const outline = await drawingOutline(reference, svg, background, data.tile);
  if (isOverLimit(outline, limits[id])) {
    const distances = ({ gap, far, soft, color }: OutlineDistances) =>
      `gap ${gap?.toFixed(3) ?? "unmeasured"}, 95% within ${far?.toFixed(3) ?? "unmeasured"}, ` +
      `soft ${soft?.toFixed(2) ?? "unmeasured"}, colour ${color?.mean != null && color?.far != null ? color.mean.toFixed(1) + "/" + color.far.toFixed(1) : "unmeasured"}`;
    throw new Error(
      `${id} has an outline (${distances(outline)}) over its limit (${distances(limits[id])}); improve the shape before publishing`,
    );
  }

  if (data !== opened) await writeScene(file, data);
  const { error } = await compare(reference, svg, background);
  const proof = await proofPair(reference, svg, background, data.tile);
  await saveLayers(id, data);
  await saveProof(id, proof);
  await saveLimits({ ...limits, [id]: tightenLimit(outline, limits[id]) });
  console.log("published " + id + " · mean absolute RGB error " + error.toFixed(2));
}

function usage() {
  console.log(`Agent scene editor

  bun src/editor.ts open <id> [file] [--replace]
  bun src/editor.ts inspect <file>
  bun src/editor.ts render <file> [--size px] [--grid] [--svg out.svg] [--png out.png]
  bun src/editor.ts compare <id> <file> [--out comparison.png] [--ink #rrggbb[,#rrggbb]] [--tolerance n] [--ink-out ink.png]
  bun src/editor.ts enlarge <id> <file> [--region x,y,width,height] [--out enlarged.png]
  bun src/editor.ts set <file> <node> <property.path> <json-or-string>
  bun src/editor.ts palette <file> <index> <#rrggbb|#rrggbbaa>
  bun src/editor.ts add <file> <group> <node-json|@file> [index]
  bun src/editor.ts transform <file> <node> <x> <y> <scale|sx,sy> <angle> [pivot-x pivot-y]
  bun src/editor.ts fit <id> <file> <node> [--uniform] [--freeze x,y,scale,angle] [--region x,y,width,height] [--rounds n]
  bun src/editor.ts fit-path <id> <file> <node> [--hole index] [--indexes n,n] [--region x,y,width,height] [--step n] [--rounds n]
  bun src/editor.ts fit-outline <id> <file> [--tries n]
  bun src/editor.ts fit-paint <id> <file>
  bun src/editor.ts solve-paint <id> <file> [--node n[,n]] [--margin n]
  bun src/editor.ts solve-reveal <id> <file> --node n [--radii r1,r2,...]
  bun src/editor.ts solve-corners <id> <file> --node n [--angle deg] [--cut units]
  bun src/editor.ts trace-shape <id> <file> <node> [--component rank] [--fill-holes] [--include-edges] [--ink #rrggbb[,#rrggbb]] [--tolerance n] [--within units] [--arcs] [--ladder r1,r2,...]
  bun src/editor.ts trace-flat <id> <file> [--within units]
  bun src/editor.ts reorder <file> <node> <index>
  bun src/editor.ts rename <file> <node> <name>
  bun src/editor.ts remove <file> <node>
  bun src/editor.ts undo <file>
  bun src/editor.ts publish <file> <id> [--reference crop.png]

Open converts a recipe, surface or traced master to an editable scene when needed.
Use inspect for stable node addresses, render/compare after each change, and
publish only the scene that should become the gallery master.`);
}

const [command, ...args] = process.argv.slice(2);
try {
  if (command === "open") await openDrawing(args);
  else if (command === "inspect") await inspectDrawing(args);
  else if (command === "render") await renderDrawing(args);
  else if (command === "compare") await compareDrawing(args);
  else if (command === "enlarge") await enlargeDrawing(args);
  else if (command === "set") await changeDrawing(args);
  else if (command === "palette") await paletteDrawing(args);
  else if (command === "add") await addDrawing(args);
  else if (command === "transform") await transformDrawing(args);
  else if (command === "fit") await fitDrawing(args);
  else if (command === "fit-path") await fitPathDrawing(args);
  else if (command === "fit-outline") await fitOutlineDrawing(args);
  else if (command === "fit-paint") await fitPaintDrawing(args);
  else if (command === "solve-paint") await solvePaintDrawing(args);
  else if (command === "solve-reveal") await solveRevealDrawing(args);
  else if (command === "solve-corners") await solveCornersDrawing(args);
  else if (command === "trace-shape") await traceShapeDrawing(args);
  else if (command === "trace-flat") await traceFlatDrawing(args);
  else if (command === "reorder") await reorderDrawing(args);
  else if (command === "rename") await renameDrawing(args);
  else if (command === "remove") await removeDrawing(args);
  else if (command === "undo") await undoDrawing(args);
  else if (command === "publish") await publishDrawing(args);
  else usage();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
