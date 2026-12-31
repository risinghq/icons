import { Resvg } from "@resvg/resvg-js";
import { pixels, rgbError } from "./compare";
import { tileOutline, type Drawing, type Shape } from "./drawing";
import { artwork, type Layers } from "./layers";
import { outlineMatch } from "./outline";
import { jointTurns, pathTokens } from "./path-joints";
import { size } from "./raster";
import { renderIcon } from "./svg";

type Scene = Extract<Layers, { model: "scene" }>;

// A handle moves one or more numbers of a shape together, by a shared amount.
type Handle = { step: number; move: (amount: number) => void };
type Slot = {
  axis: "x" | "y" | "size" | "fixed";
  read: () => number;
  write: (value: number) => void;
};

const argumentAxes: Record<string, Slot["axis"][]> = {
  M: ["x", "y"],
  L: ["x", "y"],
  T: ["x", "y"],
  H: ["x"],
  V: ["y"],
  Q: ["x", "y", "x", "y"],
  S: ["x", "y", "x", "y"],
  C: ["x", "y", "x", "y", "x", "y"],
  A: ["size", "size", "fixed", "fixed", "fixed", "x", "y"],
};

// Each round halves the steps, down to a quarter of a comparison pixel.
const firstStep = 2;
const smallestStep = 0.12;

// The mean pulls every edge in, and the far distance pulls in the worst part.
// Color holds the faint parts in place, because they have no clear outline.
const farWeight = 0.35;
const colorWeight = 0.04;

// A joint that starts out smooth pays for every radian it bends past the slack,
// because a pinched corner can score well at this pixel size.
const kinkWeight = 1;
const smoothTurn = 0.2;

// What a move must gain for each unit it travels. Without it, pixel noise drags
// small parts away from where they were drawn.
const gainPerUnit = 0.01;

const round = (value: number) => Math.round(value * 1000) / 1000;

// Only absolute commands can move one point without moving the rest.
function pathSlots(shape: { d: string }): Slot[] {
  const tokens = () => pathTokens(shape.d);
  const slots: Slot[] = [];
  let axes: Slot["axis"][] | undefined;
  let position = 0;

  for (const [index, token] of tokens().entries()) {
    if (token === "Z" || token === "z") continue;
    if (/[a-zA-Z]/.test(token)) {
      axes = argumentAxes[token];
      position = 0;
      if (!axes) return [];
      continue;
    }
    if (!axes) return [];
    slots.push({
      axis: axes[position++ % axes.length],
      read: () => Number(tokens()[index]),
      write: (value) => {
        shape.d = tokens()
          .with(index, String(round(value)))
          .join(" ");
      },
    });
  }
  return slots;
}

function shapeSlots(shape: Shape): Slot[] {
  const property = (owner: object, key: string | number, axis: Slot["axis"]): Slot => {
    const values = owner as Record<string | number, number>;
    return {
      axis,
      read: () => values[key],
      write: (value) => {
        values[key] = axis === "size" ? Math.max(0, round(value)) : round(value);
      },
    };
  };

  if (shape.kind === "path") return pathSlots(shape);
  if (shape.kind === "taper")
    return shape.points.flatMap((point) => [
      property(point, 0, "x"),
      property(point, 1, "y"),
      property(point, 2, "size"),
    ]);
  if (shape.kind === "ellipse")
    return [
      property(shape, "cx", "x"),
      property(shape, "cy", "y"),
      property(shape, "rx", "size"),
      property(shape, "ry", "size"),
    ];
  return [
    property(shape, "x", "x"),
    property(shape, "y", "y"),
    property(shape, "width", "size"),
    property(shape, "height", "size"),
    property(shape, "rx", "size"),
  ];
}

function together(slots: Slot[], step = firstStep): Handle {
  return {
    step,
    move: (amount) => slots.forEach((slot) => slot.write(slot.read() + amount)),
  };
}

function stretch(slots: Slot[]): Handle {
  const values = slots.map((slot) => slot.read());
  const middle = (Math.min(...values) + Math.max(...values)) / 2;
  const reach = Math.max(...values) - middle || 1;
  return {
    step: firstStep,
    move: (amount) =>
      slots.forEach((slot) => {
        slot.write(slot.read() + ((slot.read() - middle) / reach) * amount);
      }),
  };
}

// A background has no outline of its own, so nothing would hold it in place.
function coversCanvas(shape: Shape) {
  return shape.kind === "rect" && shape.width >= 95 && shape.height >= 95;
}

// Equal coordinates share one handle, so an edge that was straight stays so and
// a circle keeps one radius.
function shapeHandles(shape: Shape): Handle[] {
  if (coversCanvas(shape)) return [];
  const slots = shapeSlots(shape).filter(({ axis }) => axis !== "fixed");
  const alongX = slots.filter(({ axis }) => axis === "x");
  const alongY = slots.filter(({ axis }) => axis === "y");
  if (!alongX.length || !alongY.length) return [];

  const whole = [together(alongX), together(alongY)];
  if (alongX.length > 1) whole.push(stretch(alongX), stretch(alongY));

  const aligned = Map.groupBy(slots, (slot) => slot.axis + slot.read());
  return [...whole, ...[...aligned.values()].map((group) => together(group, firstStep / 2))];
}

function isTile(boundary: Shape) {
  return boundary.kind === "path" && tileOutline.kind === "path" && boundary.d === tileOutline.d;
}

function sceneShapes(drawing: Drawing): Shape[] {
  if (drawing.kind === "group") return drawing.children.flatMap(sceneShapes);
  if (drawing.kind === "paint") return [drawing.shape];
  const inner = sceneShapes(drawing.child);
  if (drawing.kind === "cutout") return [...inner, ...drawing.holes];
  if (drawing.kind === "clip" && !isTile(drawing.boundary)) return [...inner, drawing.boundary];
  return inner;
}

function lineHandles(drawing: Drawing): Handle[] {
  if (drawing.kind === "group") return drawing.children.flatMap(lineHandles);
  if (drawing.kind !== "paint") return lineHandles(drawing.child);
  const line = drawing.line as { width: number } | undefined;
  if (!line) return [];
  const width: Slot = {
    axis: "size",
    read: () => line.width,
    write: (value) => {
      line.width = Math.max(0.1, round(value));
    },
  };
  return [together([width], firstStep / 2)];
}

// A fill and its rim or shade are often copies of one shape, so copies move as
// one. Otherwise the rim comes off the part it belongs to.
function sceneHandles(drawing: Drawing): Handle[] {
  const copies = Map.groupBy(sceneShapes(drawing), (shape) => JSON.stringify(shape));
  const shapes = [...copies.values()].flatMap((same) => {
    const [first, ...rest] = same.map(shapeHandles);
    return first.map(({ step, move }, index) => ({
      step,
      move: (amount: number) => {
        move(amount);
        for (const handles of rest) handles[index].move(amount);
      },
    }));
  });
  return [...shapes, ...lineHandles(drawing)];
}

const fitOptions = {
  font: { loadSystemFonts: false },
  fitTo: { mode: "width" as const, value: size },
};

// Skips the PNG round trip of the published comparison, because a fit renders
// thousands of tries. The two differ only in how they round a blended pixel.
function opaquePixels(svg: string, background: string) {
  const rgba = new Resvg(svg, { ...fitOptions, background }).render().pixels;
  const rgb = Buffer.alloc(size * size * 3);
  for (let pixel = 0; pixel < size * size; pixel++)
    rgba.copy(rgb, pixel * 3, pixel * 4, pixel * 4 + 3);
  return rgb;
}

function tileCoverage(svg: string) {
  const rgba = new Resvg(svg, fitOptions).render().pixels;
  return Uint8Array.from({ length: size * size }, (_, pixel) => rgba[pixel * 4 + 3]);
}

function pathData(drawing: Drawing): string[] {
  const inPath = (shape: Shape) => (shape.kind === "path" ? [shape.d] : []);
  if (drawing.kind === "group") return drawing.children.flatMap(pathData);
  if (drawing.kind === "paint") return inPath(drawing.shape);
  const holes = drawing.kind === "cutout" ? drawing.holes.flatMap(inPath) : [];
  return [...pathData(drawing.child), ...holes];
}

function kinkMeasure(drawing: Drawing) {
  const turns = () => pathData(drawing).flatMap(jointTurns);
  const allowed = turns().map((turn) =>
    turn < smoothTurn ? Math.max(turn, smoothTurn / 2) : Infinity,
  );
  return () =>
    turns().reduce((sum, turn, joint) => sum + Math.max(0, turn - (allowed[joint] ?? Infinity)), 0);
}

export type OutlineFit = { scene: Scene; before: number; after: number; tries: number };

// Moves each part of a scene, then each of its lines, to where the outline sits
// closest to the reference. It keeps the parts, their names and their colors.
export async function fitOutline(
  id: string,
  scene: Scene,
  { reference, background }: { reference: Buffer; background: string },
  mostTries = 4000,
): Promise<OutlineFit> {
  const working = structuredClone(scene);
  const original = await pixels(reference, background);
  let tries = 0;

  const drawn = () => renderIcon(id, () => artwork(working), 1024);
  const tile = working.tile ? tileCoverage(drawn()) : undefined;

  const kinks = kinkMeasure(working.drawing);

  function distance() {
    tries++;
    const rgb = opaquePixels(drawn(), background);
    const { missing, extra, far } = outlineMatch(original, { rgb, tile });
    const mean = Math.max(missing, extra) + (missing + extra) / 2;
    return (
      mean + (far ?? 0) * farWeight + rgbError(original, rgb) * colorWeight + kinks() * kinkWeight
    );
  }

  const handles = sceneHandles(working.drawing);
  const before = distance();
  let best = before;
  let kept = structuredClone(working.drawing);

  function tryMove(handle: Handle, amount: number) {
    handle.move(amount);
    const moved = distance();
    if (moved < best - gainPerUnit * Math.abs(amount)) {
      best = moved;
      kept = structuredClone(working.drawing);
      return true;
    }
    restore(working.drawing, kept);
    return false;
  }

  for (let share = 1; share * firstStep >= smallestStep; share /= 2) {
    for (const handle of handles) {
      for (const direction of [1, -1]) {
        let moved = false;
        while (tries < mostTries && tryMove(handle, direction * handle.step * share)) moved = true;
        if (moved) break;
      }
    }
  }
  return { scene: working, before, after: best, tries };
}

// Writes the saved numbers back in place, because the handles hold the nodes.
function restore(target: object, saved: object) {
  const to = target as Record<string, unknown>;
  for (const [key, value] of Object.entries(saved)) {
    if (value && typeof value === "object") restore(to[key] as object, value);
    else to[key] = value;
  }
}
