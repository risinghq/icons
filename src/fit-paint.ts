import { Resvg } from "@resvg/resvg-js";
import { pixels, rgbError } from "./compare";
import type { Drawing, Paint } from "./drawing";
import { artwork, type Layers } from "./layers";
import { outlineMatch } from "./outline";
import { size } from "./raster";
import { renderIcon } from "./svg";

type Scene = Extract<Layers, { model: "scene" }>;

// fit-paint answers "what should each colour slot be" rather than searching.
// Every paint node renders alone for its coverage, the topmost node owns each
// pixel, and every slot is a least-squares unknown solved from the reference.
const alphaFloor = 128;
// An unsampled slot drifts toward its old colour instead of dividing by zero.
const priorWeight = 2;

export function paintNodes(root: Drawing): Drawing[] {
  if (root.kind === "paint") return [root];
  if (root.kind === "group") return root.children.flatMap(paintNodes);
  return paintNodes(root.child);
}

// The node drawn alone, inside its transforms, clips, masks and blur.
export function isolate(node: Drawing, target: Drawing): Drawing | undefined {
  if (node === target) return node;
  if (node.kind === "group") {
    const children = node.children
      .map((child) => isolate(child, target))
      .filter((child): child is Drawing => child !== undefined);
    return children.length ? { ...node, children } : undefined;
  }
  if (node.kind === "paint") return undefined;
  const child = isolate(node.child, target);
  return child ? { ...node, child } : undefined;
}

export function replacePaint(node: Drawing, target: Drawing, paint: Paint): Drawing {
  if (node === target) return { ...node, paint } as Drawing;
  if (node.kind === "group")
    return { ...node, children: node.children.map((child) => replacePaint(child, target, paint)) };
  if (node.kind === "paint") return node;
  return { ...node, child: replacePaint(node.child, target, paint) };
}

export function rasterize(id: string, scene: Scene, drawing: Drawing) {
  const svg = renderIcon(id, () => artwork({ ...scene, drawing }), size);
  return new Resvg(svg, { fitTo: { mode: "width", value: size } }).render().pixels;
}

export function alphaMask(rgba: Uint8Array) {
  const mask = new Uint8Array(size * size);
  for (let pixel = 0; pixel < mask.length; pixel++)
    mask[pixel] = rgba[pixel * 4 + 3] > alphaFloor ? 1 : 0;
  return mask;
}

export function rgbOf(rgba: Uint8Array) {
  const rgb = Buffer.alloc(size * size * 3);
  for (let pixel = 0; pixel < size * size; pixel++)
    for (let channel = 0; channel < 3; channel++)
      rgb[pixel * 3 + channel] = rgba[pixel * 4 + channel];
  return rgb;
}

// Black-to-white probes turn the paint's own blend into readable coordinates:
// a linear or radial ramp reads as t, and the two corner mixes read as u then
// v however the shape is transformed. The probe colors are palette indexes,
// since a scene accepts nothing else.
export function probePaints(paint: Paint, [dark, light]: [string, string]): Paint[] {
  if (typeof paint === "string") return [];
  const ramp = [
    [0, dark],
    [1, light],
  ] as const;
  if (paint.kind === "linear") return [{ ...paint, stops: ramp }];
  if (paint.kind === "radial") return [{ ...paint, stops: ramp }];
  return [
    { kind: "corners", colors: [dark, light, dark, light] },
    { kind: "corners", colors: [dark, dark, light, light] },
  ];
}

export function parameterMap(rgba: Uint8Array) {
  const map = new Float32Array(size * size);
  for (let pixel = 0; pixel < map.length; pixel++)
    map[pixel] = (rgba[pixel * 4] + rgba[pixel * 4 + 1] + rgba[pixel * 4 + 2]) / (3 * 255);
  return map;
}

function slotCount(paint: Paint) {
  if (typeof paint === "string") return 1;
  return "colors" in paint ? paint.colors.length : paint.stops.length;
}

export function slotInks(paint: Paint, palette: readonly string[]) {
  const inks =
    typeof paint === "string"
      ? [paint]
      : "colors" in paint
        ? [...paint.colors]
        : paint.stops.map(([, ink]) => ink);
  return inks.map((ink) => (/^\d+$/.test(ink) ? palette[Number(ink)] : ink));
}

export function stopWeights(offsets: readonly number[], t: number, weights: Float64Array) {
  weights.fill(0);
  if (t <= offsets[0]) {
    weights[0] = 1;
    return;
  }
  const last = offsets.length - 1;
  if (t >= offsets[last]) {
    weights[last] = 1;
    return;
  }
  const segment = offsets.findIndex((offset) => offset > t) - 1;
  const share = (t - offsets[segment]) / (offsets[segment + 1] - offsets[segment]);
  weights[segment] = 1 - share;
  weights[segment + 1] = share;
}

// Nodes that share a paint keep sharing it: one solve colours them all.
export function paintKey(paint: Paint) {
  if (typeof paint === "string") return "flat " + paint;
  if ("colors" in paint) return "corners " + paint.colors.join(",");
  return `${paint.kind} ${JSON.stringify(paint.stops)} ${"center" in paint ? JSON.stringify([paint.center, paint.radius]) : ""} ${"angle" in paint ? paint.angle : ""}`;
}

type Group = {
  count: number;
  old: string[];
  matrix: number[][];
  totals: number[][];
};

function solve(group: Group): [number, number, number][] {
  const n = group.old.length;
  const solved: number[][] = Array.from({ length: n }, () => [0, 0, 0]);
  for (let channel = 0; channel < 3; channel++) {
    const a = group.matrix.map((row, j) => [...row, group.totals[j][channel]]);
    for (let j = 0; j < n; j++) for (let l = j + 1; l < n; l++) a[l][j] = a[j][l];
    for (let j = 0; j < n; j++) a[j][j] += priorWeight;

    for (let column = 0; column < n; column++) {
      let pivot = column;
      for (let row = column + 1; row < n; row++)
        if (Math.abs(a[row][column]) > Math.abs(a[pivot][column])) pivot = row;
      [a[column], a[pivot]] = [a[pivot], a[column]];

      const scale = a[column][column] || 1;
      for (let row = column + 1; row < n; row++) {
        const factor = a[row][column] / scale;
        for (let cell = column; cell <= n; cell++) a[row][cell] -= factor * a[column][cell];
      }
    }

    for (let row = n - 1; row >= 0; row--) {
      let sum = a[row][n];
      for (let column = row + 1; column < n; column++)
        sum -= a[row][column] * solved[column][channel];
      solved[row][channel] = sum / (a[row][row] || 1);
    }
  }
  return solved as [number, number, number][];
}

export function hexOf([r, g, b]: [number, number, number]) {
  const byte = (value: number) =>
    Math.max(0, Math.min(255, Math.round(value)))
      .toString(16)
      .padStart(2, "0");
  return "#" + byte(r) + byte(g) + byte(b);
}

function flatScore(original: Buffer, rgb: Buffer, tile: Uint8Array | undefined) {
  return outlineMatch(original, { rgb, tile }).color?.mean ?? null;
}

export async function fitPaint(
  id: string,
  scene: Scene,
  { reference, background }: { reference: Buffer; background: string },
) {
  const working = structuredClone(scene);
  const original = await pixels(reference, background);
  const before = rasterize(id, working, working.drawing);
  const beforeRgb = rgbOf(before);

  const nodes = paintNodes(working.drawing);
  const isolated = nodes.map((node) => isolate(working.drawing, node)!);
  const masks = isolated.map((tree) => alphaMask(rasterize(id, working, tree)));

  // The topmost node at each pixel owns it.
  const owner = new Int32Array(size * size).fill(-1);
  masks.forEach((mask, at) => {
    for (let pixel = 0; pixel < mask.length; pixel++) if (mask[pixel]) owner[pixel] = at;
  });

  const probeInks: [string, string] = ["#000000", "#ffffff"].map((ink) => {
    const at = working.palette.indexOf(ink);
    if (at >= 0) return String(at);
    working.palette.push(ink);
    return String(working.palette.length - 1);
  }) as [string, string];

  const groups = new Map<string, Group>();
  for (const [at, node] of nodes.entries()) {
    if (node.kind !== "paint") continue;
    const { paint } = node;
    const slots = slotCount(paint);
    const key = paintKey(paint);
    let group = groups.get(key);
    if (!group) {
      group = {
        count: 0,
        old: slotInks(paint, working.palette),
        matrix: Array.from({ length: slots }, () => Array.from<number>({ length: slots }).fill(0)),
        totals: Array.from({ length: slots }, () => [0, 0, 0]),
      };
      groups.set(key, group);
    }

    const probes = probePaints(paint, probeInks).map((probe) =>
      parameterMap(rasterize(id, working, replacePaint(isolated[at], node, probe))),
    );
    const offsets =
      typeof paint === "object" && "stops" in paint ? paint.stops.map(([o]) => o) : [];
    const weights = new Float64Array(slots);

    for (let pixel = 0; pixel < size * size; pixel++) {
      if (owner[pixel] !== at) continue;
      if (typeof paint === "string") weights[0] = 1;
      else if ("colors" in paint) {
        const [u, v] = [probes[0][pixel], probes[1][pixel]];
        weights.set([(1 - u) * (1 - v), u * (1 - v), (1 - u) * v, u * v]);
      } else stopWeights(offsets, probes[0][pixel], weights);

      group.count++;
      for (let j = 0; j < slots; j++) {
        if (!weights[j]) continue;
        for (let l = j; l < slots; l++) group.matrix[j][l] += weights[j] * weights[l];
        for (let channel = 0; channel < 3; channel++)
          group.totals[j][channel] += weights[j] * original[pixel * 3 + channel];
      }
    }
  }

  const palette = [...working.palette];
  const paletteIndex = (ink: string) => {
    const at = palette.indexOf(ink);
    if (at >= 0) return String(at);
    palette.push(ink);
    return String(palette.length - 1);
  };

  const solved = new Map<string, string[]>();
  let painted = 0;
  for (const [key, group] of groups) {
    if (!group.count) continue;
    const colors = solve(group).map((channels, slot) => {
      const old = group.old[slot];
      const alpha = /^#[0-9a-f]{8}$/i.test(old) ? old.slice(7) : "";
      if (!Number.isFinite(channels[0])) return old;
      return hexOf(channels) + alpha;
    });
    solved.set(key, colors);
    painted += colors.length;
  }

  const remap = (node: Drawing): Drawing => {
    if (node.kind === "paint") {
      const colors = solved.get(paintKey(node.paint));
      if (!colors) return node;
      if (typeof node.paint === "string") return { ...node, paint: paletteIndex(colors[0]) };
      if ("colors" in node.paint)
        return {
          ...node,
          paint: {
            ...node.paint,
            colors: colors.map(paletteIndex) as unknown as typeof node.paint.colors,
          },
        };
      return {
        ...node,
        paint: {
          ...node.paint,
          stops: node.paint.stops.map(
            ([offset], slot) => [offset, paletteIndex(colors[slot])] as [number, string],
          ),
        },
      };
    }
    if (node.kind === "group") return { ...node, children: node.children.map(remap) };
    return { ...node, child: remap(node.child) };
  };
  working.palette = palette;
  working.drawing = remap(working.drawing);

  const after = rasterize(id, working, working.drawing);
  const afterRgb = rgbOf(after);
  const tile = (rgba: Uint8Array) => (scene.tile ? alphaMask(rgba) : undefined);
  return {
    scene: working,
    painted,
    before: {
      rgb: rgbError(original, beforeRgb),
      color: flatScore(original, beforeRgb, tile(before)),
    },
    after: {
      rgb: rgbError(original, afterRgb),
      color: flatScore(original, afterRgb, tile(after)),
    },
  };
}
