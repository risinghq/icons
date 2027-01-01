import { pixels, rgbError } from "./compare";
import type { Drawing, Paint } from "./drawing";
import { alphaMask, hexOf, isolate, paintNodes, rasterize } from "./fit-paint";
import type { Layers } from "./layers";
import { outlineMatch } from "./outline";
import { size } from "./raster";

type Scene = Extract<Layers, { model: "scene" }>;
type Channels = [number, number, number];
type Fit = { under: number[]; over: number[] | null; rmse: number };

// The pixel terms the whole fit shares: A the blurred coverage, B the
// under-fill's visible basis (1−A)·S, and the spill composite it covers.
type Field = {
  idx: number[];
  cover: Float32Array;
  crisp: Float32Array;
  aboveCover: Float32Array;
  original: Buffer;
  below: Float32Array;
};

// Variant A solves (under, over-flat) jointly: pred = A·O + B·U + spill.
function solvePair(field: Field): Fit {
  const { idx, cover, crisp, aboveCover, original, below } = field;
  const sums = { aa: 0, bb: 0, ab: 0 };
  const ta = [0, 0, 0];
  const tb = [0, 0, 0];
  for (const pixel of idx) {
    const a = cover[pixel];
    const b = (1 - a) * crisp[pixel];
    const w = 1 - aboveCover[pixel];
    sums.aa += w * a * a;
    sums.bb += w * b * b;
    sums.ab += w * a * b;
    for (let channel = 0; channel < 3; channel++) {
      const rhs =
        original[pixel * 3 + channel] - (1 - a) * (1 - crisp[pixel]) * below[pixel * 3 + channel];
      ta[channel] += w * a * rhs;
      tb[channel] += w * b * rhs;
    }
  }

  const den = sums.aa * sums.bb - sums.ab * sums.ab;
  const fit: Fit = { under: [0, 0, 0], over: [0, 0, 0], rmse: Infinity };
  for (let channel = 0; channel < 3; channel++)
    if (sums.bb < sums.aa * 1e-4) {
      // The under-fill is never visible at this radius — pin it to the over.
      fit.over![channel] = ta[channel] / (sums.aa || 1);
      fit.under[channel] = fit.over![channel];
    } else if (Math.abs(den) > 1e-9) {
      fit.over![channel] = (ta[channel] * sums.bb - tb[channel] * sums.ab) / den;
      fit.under[channel] = (tb[channel] * sums.aa - ta[channel] * sums.ab) / den;
    }
  return fit;
}

// Variant B keeps the node's own paint as the over field and solves under
// alone. The field reads the isolated node's colour over its coverage.
function solveUnder(field: Field, ownField: (pixel: number, channel: number) => number): Fit {
  const { idx, cover, crisp, aboveCover, original, below } = field;
  const num = [0, 0, 0];
  let den = 0;
  for (const pixel of idx) {
    const a = cover[pixel];
    const b = (1 - a) * crisp[pixel];
    const w = 1 - aboveCover[pixel];
    den += w * b * b;
    for (let channel = 0; channel < 3; channel++)
      num[channel] +=
        w *
        b *
        (original[pixel * 3 + channel] -
          a * ownField(pixel, channel) -
          (1 - a) * (1 - crisp[pixel]) * below[pixel * 3 + channel]);
  }

  const fit: Fit = { under: [0, 0, 0], over: null, rmse: Infinity };
  if (den > 1e-9)
    for (let channel = 0; channel < 3; channel++) fit.under[channel] = num[channel] / den;
  return fit;
}

function fitRmse(field: Field, fit: Fit, ownField: (pixel: number, channel: number) => number) {
  const { idx, cover, crisp, aboveCover, original, below } = field;
  let total = 0;
  let weight = 0;
  for (const pixel of idx) {
    const a = cover[pixel];
    const b = (1 - a) * crisp[pixel];
    const w = 1 - aboveCover[pixel];
    for (let channel = 0; channel < 3; channel++) {
      const pred =
        a * (fit.over !== null ? fit.over[channel] : ownField(pixel, channel)) +
        b * fit.under[channel] +
        (1 - a) * (1 - crisp[pixel]) * below[pixel * 3 + channel];
      total += w * (pred - original[pixel * 3 + channel]) ** 2;
    }
    weight += w;
  }
  return Math.sqrt(total / (weight * 3));
}

// solve-reveal fits an edge-normal interior ramp that no flat or gradient
// paint can express: a dark under-fill under a blurred bright over-fill of
// the same silhouette. Where the blurred coverage falls off at the edge the
// under-fill shows through, producing the dark band a reference draws around
// its rim. The model at a pixel is
//
//   A·over + (1−A)·(S·under + (1−S)·below)
//
// with A the blurred silhouette's coverage and S the crisp one — linear in
// the two colours, so under and over solve in least squares per channel.
// The blur radius scans a fixed grid and the best residual wins.

const fewestPixels = 24;
const alphaFloor = 0.04;
const coverCeiling = 0.12;
const defaultRadii = [2, 3, 4.5, 6.5, 9];

// Premultiplied rgb composited over the panel background — what a tile-less
// render would show, so the score isn't measured against transparent black.
function compositeOn(rgba: Uint8Array, bg: Channels) {
  const rgb = Buffer.alloc(size * size * 3);
  for (let pixel = 0; pixel < size * size; pixel++) {
    const a = rgba[pixel * 4 + 3] / 255;
    for (let channel = 0; channel < 3; channel++)
      rgb[pixel * 3 + channel] = rgba[pixel * 4 + channel] + (1 - a) * bg[channel];
  }
  return rgb;
}

function hexChannels(ink: string): Channels {
  const value = parseInt(ink.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function findNode(root: Drawing, id: string): Drawing | undefined {
  if (root.id === id) return root;
  if (root.kind === "group") {
    for (const child of root.children) {
      const found = findNode(child, id);
      if (found) return found;
    }
    return undefined;
  }
  return root.kind === "paint" ? undefined : findNode(root.child, id);
}

// Swaps one node for a whole replacement subtree, inside its wrappers.
function replaceNode(node: Drawing, target: Drawing, subtree: Drawing): Drawing {
  if (node === target) return subtree;
  if (node.kind === "group")
    return { ...node, children: node.children.map((child) => replaceNode(child, target, subtree)) };
  if (node.kind === "paint") return node;
  return { ...node, child: replaceNode(node.child, target, subtree) };
}

export type RevealResult = {
  scene: Scene;
  before: { rgb: number; color: number | null };
  after: { rgb: number; color: number | null };
  radius: number | null;
  under: string | null;
  over: string | null;
  rmse: number;
  baseline: number;
  refused: boolean;
};

export async function solveReveal(
  id: string,
  scene: Scene,
  { reference, background }: { reference: Buffer; background: string },
  targetId: string,
  radii: readonly number[] = defaultRadii,
): Promise<RevealResult> {
  const working = structuredClone(scene);
  const original = await pixels(reference, background);
  const bg = hexChannels(background);
  const before = rasterize(id, working, working.drawing);
  const beforeRgb = compositeOn(before, bg);

  const target = findNode(working.drawing, targetId);
  if (!target) throw new Error("Unknown node " + targetId);
  if (target.kind !== "paint")
    throw new Error("solve-reveal needs a paint node, not " + target.kind);
  if (target.line) throw new Error("solve-reveal needs a filled node, not a stroke");
  if (typeof target.paint !== "string" && "colors" in target.paint)
    throw new Error("solve-reveal needs a flat or ramp paint, not corners");

  const probeInk = String(
    working.palette.indexOf("#ffffff") >= 0
      ? working.palette.indexOf("#ffffff")
      : working.palette.push("#ffffff") - 1,
  );

  const palette = [...working.palette];
  const paletteIndex = (ink: string) => {
    const at = palette.indexOf(ink);
    if (at >= 0) return String(at);
    palette.push(ink);
    return String(palette.length - 1);
  };

  const nodes = paintNodes(working.drawing);
  const at = nodes.indexOf(target);
  const isolated = nodes.map((node) => isolate(working.drawing, node)!);

  // The composite below the node, and what the layers above let through.
  const below = new Float32Array(size * size * 3);
  for (let pixel = 0; pixel < size * size; pixel++) below.set(bg, pixel * 3);
  for (let i = 0; i < at; i++) {
    const rgba = rasterize(id, working, isolated[i]);
    for (let pixel = 0; pixel < size * size; pixel++) {
      const a = rgba[pixel * 4 + 3] / 255;
      for (let channel = 0; channel < 3; channel++)
        below[pixel * 3 + channel] =
          below[pixel * 3 + channel] * (1 - a) + rgba[pixel * 4 + channel];
    }
  }
  const aboveCover = new Float32Array(size * size).fill(1);
  for (let i = at + 1; i < nodes.length; i++) {
    const rgba = rasterize(id, working, isolated[i]);
    for (let pixel = 0; pixel < size * size; pixel++)
      aboveCover[pixel] *= 1 - rgba[pixel * 4 + 3] / 255;
  }
  for (let pixel = 0; pixel < size * size; pixel++) aboveCover[pixel] = 1 - aboveCover[pixel];

  // Crisp coverage S and the node's own field for the keep-over variant.
  const crispRgba = rasterize(id, working, isolated[at]);
  const crisp = new Float32Array(size * size);
  for (let pixel = 0; pixel < size * size; pixel++) crisp[pixel] = crispRgba[pixel * 4 + 3] / 255;

  type Fit = { under: number[]; over: number[] | null; rmse: number };
  let best: { radius: number; fit: Fit } | null = null;

  const ownField = (pixel: number, channel: number) =>
    crisp[pixel] > alphaFloor ? crispRgba[pixel * 4 + channel] / crisp[pixel] : 0;

  const fitRadius = (radius: number): { radius: number; fit: Fit } | null => {
    // The mask must match the written structure — the soften is clipped to
    // the silhouette so its edge spill never reaches outside it.
    const blurred = {
      kind: "clip",
      boundary: target.shape,
      child: { kind: "soften", radius, child: { ...target, paint: probeInk } },
    } as Drawing;
    const blurredRgba = rasterize(id, working, replaceNode(isolated[at], target, blurred));
    const cover = new Float32Array(size * size);
    for (let pixel = 0; pixel < size * size; pixel++)
      cover[pixel] = blurredRgba[pixel * 4 + 3] / 255;

    const idx: number[] = [];
    for (let pixel = 0; pixel < size * size; pixel++)
      if (
        (cover[pixel] > alphaFloor || crisp[pixel] > alphaFloor) &&
        aboveCover[pixel] < coverCeiling
      )
        idx.push(pixel);
    if (idx.length < fewestPixels) return null;

    const field: Field = { idx, cover, crisp, aboveCover, original, below };
    let bestHere: Fit | null = null;
    for (const fit of [solvePair(field), solveUnder(field, ownField)]) {
      fit.rmse = fitRmse(field, fit, ownField);
      if (!bestHere || fit.rmse < bestHere.rmse) bestHere = fit;
    }
    return bestHere ? { radius, fit: bestHere } : null;
  };

  for (const radius of radii) {
    const fit = fitRadius(radius);
    if (fit && (!best || fit.fit.rmse < best.fit.rmse)) best = fit;
  }

  // The baseline: how the drawing already renders those same pixels.
  let baseTotal = 0;
  let baseWeight = 0;
  if (best) {
    const blurred = {
      kind: "clip",
      boundary: target.shape,
      child: { kind: "soften", radius: best.radius, child: { ...target, paint: probeInk } },
    } as Drawing;
    const blurredRgba = rasterize(id, working, replaceNode(isolated[at], target, blurred));
    for (let pixel = 0; pixel < size * size; pixel++) {
      const cover = blurredRgba[pixel * 4 + 3] / 255;
      if ((cover > alphaFloor || crisp[pixel] > alphaFloor) && aboveCover[pixel] < coverCeiling) {
        const w = 1 - aboveCover[pixel];
        for (let channel = 0; channel < 3; channel++)
          baseTotal += w * (beforeRgb[pixel * 3 + channel] - original[pixel * 3 + channel]) ** 2;
        baseWeight += w;
      }
    }
  }
  const baseline = baseWeight ? Math.sqrt(baseTotal / (baseWeight * 3)) : Infinity;
  const gain = baseline - (best?.fit.rmse ?? Infinity);

  const tile = (rgba: Uint8Array) => (scene.tile ? alphaMask(rgba) : undefined);
  const beforeMatch = outlineMatch(original, { rgb: beforeRgb, tile: tile(before) });
  const beforeScore = {
    rgb: rgbError(original, beforeRgb),
    color: beforeMatch.color?.mean ?? null,
  };

  // Adopt only a clear win — a reveal that doesn't beat the flat field
  // meaningfully just adds structure. Then the drawing must not regress any
  // outline lane, like solve-paint's acceptance.
  if (!best || gain < Math.max(3, baseline * 0.08)) {
    return {
      scene,
      before: beforeScore,
      after: beforeScore,
      radius: null,
      under: null,
      over: null,
      rmse: best?.fit.rmse ?? NaN,
      baseline,
      refused: true,
    };
  }

  const { radius, fit } = best;
  const underInk = paletteIndex(hexOf(fit.under.map((c) => c) as Channels));
  const overPaint: Paint =
    fit.over !== null ? paletteIndex(hexOf(fit.over as Channels)) : target.paint;
  const pair: Drawing = {
    kind: "group",
    children: [
      { kind: "paint", shape: target.shape, paint: underInk, id: target.id },
      {
        kind: "clip",
        boundary: target.shape,
        child: {
          kind: "soften",
          radius,
          child: {
            kind: "paint",
            shape: target.shape,
            paint: overPaint,
            id: target.id + "-inner",
          },
        },
      },
    ],
  };

  working.palette = palette;
  working.drawing = replaceNode(working.drawing, target, pair);

  const after = rasterize(id, working, working.drawing);
  const afterMatch = outlineMatch(original, {
    rgb: compositeOn(after, bg),
    tile: tile(after),
  });
  const afterScore = {
    rgb: rgbError(original, compositeOn(after, bg)),
    color: afterMatch.color?.mean ?? null,
  };

  const lane = (a: number | null | undefined, b: number | null | undefined, margin: number) =>
    a !== null && a !== undefined && b !== null && b !== undefined && a > b * margin;
  const regressed =
    lane(afterMatch.gap, beforeMatch.gap, 1.02) ||
    lane(afterMatch.far, beforeMatch.far, 1.02) ||
    lane(afterMatch.soft, beforeMatch.soft, 1.02) ||
    lane(afterMatch.color?.mean, beforeMatch.color?.mean, 1.005) ||
    lane(afterMatch.color?.far, beforeMatch.color?.far, 1.005);
  if (regressed)
    return {
      scene,
      before: beforeScore,
      after: beforeScore,
      radius: null,
      under: null,
      over: null,
      rmse: fit.rmse,
      baseline,
      refused: true,
    };

  return {
    scene: working,
    before: beforeScore,
    after: afterScore,
    radius,
    under: palette[Number(underInk)],
    over: typeof overPaint === "string" ? palette[Number(overPaint)] : null,
    rmse: fit.rmse,
    baseline,
    refused: false,
  };
}
