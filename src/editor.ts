import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import sharp from "sharp";
import { Resvg } from "@resvg/resvg-js";
import type { Drawing, Paint, Shape } from "./drawing";
import { artwork, sceneLayers, type Layers } from "./layers";
import { isDrawingId, loadLayers, saveLayers } from "./library";
import { loadProof, saveProof } from "./proof-store";
import { normalizeColor, type Scene } from "./scene";
import { compare, size } from "./compare";
import { renderIcon } from "./svg";

type Entry = { node: Drawing; depth: number };

const editableRoots = new Set([
  "shape",
  "paint",
  "line",
  "transform",
  "boundary",
  "holes",
  "light",
  "radius",
]);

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
      .map(([key, value]) => `${key}=${value}`)
      .join(" ")
  );
}

function inkText(ink: string, palette: readonly string[]) {
  const color = /^\d+$/.test(ink) ? palette[Number(ink)] : undefined;
  return color ? `${ink} (${color})` : ink;
}

function paintText(paint: Paint, palette: readonly string[]) {
  if (typeof paint === "string") return inkText(paint, palette);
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
  if (typeof value !== "object" || value === null || !("stops" in value)) return value;
  if (!Array.isArray(value.stops)) return value;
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
  if (!editableRoots.has(parts[0]))
    throw new Error("Edit one of " + [...editableRoots].join(", ") + "; got " + parts[0]);

  let target: Record<string, unknown> | unknown[] = find(data.drawing, id);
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

function transformNode(
  data: Scene,
  id: string,
  transform: { x: number; y: number; scale: number; angle: number; pivot?: [number, number] },
) {
  const node = find(data.drawing, id);
  if (node.kind === "move") {
    Object.assign(node.transform, transform);
    return;
  }
  const replacement: Drawing = { kind: "move", child: node, transform };
  if (data.drawing.id === id) {
    (data as { drawing: Drawing }).drawing = replacement;
    return;
  }
  if (!replaceNode(data.drawing, id, replacement))
    throw new Error("Could not place a transform around " + id);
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

function proofImage(proof: string) {
  const encoded = proof.split(",")[1];
  if (!encoded) throw new Error("Invalid proof data");
  return sharp(Buffer.from(encoded, "base64"));
}

async function referencePanel(id: string) {
  const pair = proofImage(await loadProof(id));
  const reference = await pair
    .clone()
    .extract({ left: 0, top: 0, width: size, height: size })
    .png()
    .toBuffer();
  const pixel = await pair
    .clone()
    .extract({ left: 0, top: 0, width: 1, height: 1 })
    .removeAlpha()
    .raw()
    .toBuffer();
  return { reference, background: "#" + pixel.toString("hex") };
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

async function compareDrawing(args: string[]) {
  const [id, file] = args;
  const data = await readScene(file);
  const svg = drawingSvg(id, data);
  const { reference, background } = await referencePanel(id);
  const { strip, error } = await compare(reference, svg, background);
  const out = option(args, "--out") ?? defaultOut(file, "-comparison.png");
  await Bun.write(out, strip);
  console.log("Mean absolute RGB error " + error.toFixed(2) + "\n" + out);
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

async function transformDrawing(args: string[]) {
  const [file, id, xText, yText, scaleText, angleText, pivotX, pivotY] = args;
  const values = [xText, yText, scaleText, angleText].map(Number);
  if (!id || values.some((value) => !Number.isFinite(value)))
    throw new Error("transform needs a file, node id, x, y, scale and angle");
  const pivot = [pivotX, pivotY].map(Number);
  const hasPivot = pivotX !== undefined;
  if (
    hasPivot !== (pivotY !== undefined) ||
    (hasPivot && pivot.some((value) => !Number.isFinite(value)))
  )
    throw new Error("transform pivot needs both x and y");
  await mutate(file, (data) =>
    transformNode(data, id, {
      x: values[0],
      y: values[1],
      scale: values[2],
      angle: values[3],
      ...(pivotX === undefined ? {} : { pivot: pivot as [number, number] }),
    }),
  );
  console.log("transformed " + id);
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

async function publishDrawing(args: string[]) {
  const [file, id] = args;
  if (!isDrawingId(id)) throw new Error("publish needs a reference drawing id");
  const data = await readScene(file);
  validate(id, data);
  const svg = drawingSvg(id, data);
  const { reference, background } = await referencePanel(id);
  const { error } = await compare(reference, svg, background);
  const proof = await proofPair(reference, svg, background, data.tile);
  await saveLayers(id, data);
  await saveProof(id, proof);
  console.log("published " + id + " · mean absolute RGB error " + error.toFixed(2));
}

function usage() {
  console.log(`Agent scene editor

  bun src/editor.ts open <id> [file] [--replace]
  bun src/editor.ts inspect <file>
  bun src/editor.ts render <file> [--size px] [--grid] [--svg out.svg] [--png out.png]
  bun src/editor.ts compare <id> <file> [--out comparison.png]
  bun src/editor.ts set <file> <node> <property.path> <json-or-string>
  bun src/editor.ts palette <file> <index> <#rrggbb|#rrggbbaa>
  bun src/editor.ts add <file> <group> <node-json|@file> [index]
  bun src/editor.ts transform <file> <node> <x> <y> <scale> <angle> [pivot-x pivot-y]
  bun src/editor.ts reorder <file> <node> <index>
  bun src/editor.ts remove <file> <node>
  bun src/editor.ts undo <file>
  bun src/editor.ts publish <file> <id>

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
  else if (command === "set") await changeDrawing(args);
  else if (command === "palette") await paletteDrawing(args);
  else if (command === "add") await addDrawing(args);
  else if (command === "transform") await transformDrawing(args);
  else if (command === "reorder") await reorderDrawing(args);
  else if (command === "remove") await removeDrawing(args);
  else if (command === "undo") await undoDrawing(args);
  else if (command === "publish") await publishDrawing(args);
  else usage();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
