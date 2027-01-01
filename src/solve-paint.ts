import { pixels, rgbError } from "./compare";
import type { Drawing, Paint } from "./drawing";
import {
  alphaMask,
  hexOf,
  isolate,
  paintKey,
  paintNodes,
  parameterMap,
  rasterize,
  replacePaint,
  rgbOf,
  stopWeights,
} from "./fit-paint";
import type { Layers } from "./layers";
import { outlineMatch } from "./outline";
import { size } from "./raster";

type Scene = Extract<Layers, { model: "scene" }>;
type Channels = [number, number, number];

// solve-paint reads the reference's colour field and solves every paint node
// at once, back to front. The composite model is the truth: a node's colour
// contribution at a pixel is its alpha there times what every layer above it
// lets through. For each node we un-blend the reference against the already
// solved layers below — recovering the node's required SOURCE field, not the
// blended appearance — then choose flat / linear / radial / corners by
// residual, solve the colours, and composite the result into the background.
// The kind is chosen by the field, not by which kind the node already had.

// A shadow wrapper darkens the composite as a fixed black layer below its
// node: its coverage is the full render's alpha minus the graphic's own.
function stripShadows(tree: Drawing): Drawing {
  if (tree.kind === "shadow") return stripShadows(tree.child);
  if (tree.kind === "group") return { ...tree, children: tree.children.map(stripShadows) };
  if (tree.kind === "paint") return tree;
  return { ...tree, child: stripShadows(tree.child) };
}

const fewestPixels = 24;
const mostStops = 4;
const leastStopGap = 0.07;
const residualBuckets = 32;
const priorWeight = 2;
const alphaFloor = 0.04;
// A pixel another layer covers carries that layer's colour too — the un-blend
// can't separate it, so kind choice reads only uncovered field.
const coverCeiling = 0.12;

type Samples = {
  u: Float32Array;
  v: Float32Array;
  w: Float32Array;
  rgb: Float32Array;
  count: number;
};

type Candidate = { name: string; rmse: number; paint?: Paint };

// Least squares over per-pixel slot weights — the same normal equations as
// fit-paint's colour solve, plus a per-sample weight.
function weightedSolve(
  samples: Samples,
  slots: number,
  weights: (pixel: number, out: Float64Array) => void,
): Channels[] {
  const matrix = Array.from({ length: slots }, () => Array.from({ length: slots }, () => 0));
  const totals = Array.from({ length: slots }, () => [0, 0, 0]);
  const weightsAt = new Float64Array(slots);
  for (let pixel = 0; pixel < samples.count; pixel++) {
    weights(pixel, weightsAt);
    const w = samples.w[pixel];
    for (let j = 0; j < slots; j++) {
      if (!weightsAt[j]) continue;
      const wj = weightsAt[j] * w;
      for (let l = j; l < slots; l++) matrix[j][l] += wj * weightsAt[l];
      for (let channel = 0; channel < 3; channel++)
        totals[j][channel] += wj * samples.rgb[pixel * 3 + channel];
    }
  }

  const solved: Channels[] = Array.from({ length: slots }, () => [0, 0, 0]);
  for (let channel = 0; channel < 3; channel++) {
    const a = matrix.map((row, j) => [...row, totals[j][channel]]);
    for (let j = 0; j < slots; j++) for (let l = j + 1; l < slots; l++) a[l][j] = a[j][l];
    for (let j = 0; j < slots; j++) a[j][j] += priorWeight;

    for (let column = 0; column < slots; column++) {
      let pivot = column;
      for (let row = column + 1; row < slots; row++)
        if (Math.abs(a[row][column]) > Math.abs(a[pivot][column])) pivot = row;
      [a[column], a[pivot]] = [a[pivot], a[column]];
      const scale = a[column][column] || 1;
      for (let row = column + 1; row < slots; row++) {
        const factor = a[row][column] / scale;
        for (let cell = column; cell <= slots; cell++) a[row][cell] -= factor * a[column][cell];
      }
    }
    for (let row = slots - 1; row >= 0; row--) {
      let sum = a[row][slots];
      for (let column = row + 1; column < slots; column++)
        sum -= a[row][column] * solved[column][channel];
      solved[row][channel] = sum / (a[row][row] || 1);
    }
  }
  return solved;
}

function rampRmse(
  samples: Samples,
  t: Float32Array,
  offsets: readonly number[],
  colors: Channels[],
) {
  const weights = new Float64Array(offsets.length);
  let squared = 0;
  let total = 0;
  for (let pixel = 0; pixel < samples.count; pixel++) {
    stopWeights(offsets, Math.min(1, Math.max(0, t[pixel])), weights);
    for (let channel = 0; channel < 3; channel++) {
      let predicted = 0;
      for (let slot = 0; slot < offsets.length; slot++)
        predicted += weights[slot] * colors[slot][channel];
      const error = predicted - samples.rgb[pixel * 3 + channel];
      squared += samples.w[pixel] * error * error;
    }
    total += samples.w[pixel];
  }
  return Math.sqrt(squared / (total * 3 || 1));
}

function fitRamp(samples: Samples, t: Float32Array, offsets: readonly number[]) {
  const slotWeights = new Float64Array(offsets.length);
  const colors = weightedSolve(samples, offsets.length, (pixel, out) => {
    stopWeights(offsets, Math.min(1, Math.max(0, t[pixel])), slotWeights);
    out.set(slotWeights);
  });
  return { colors, rmse: rampRmse(samples, t, offsets, colors) };
}

// Start from a two-stop ramp and insert a stop at the worst residual bucket
// until more stops stop paying.
function greedyRamp(samples: Samples, t: Float32Array, cap = mostStops) {
  let offsets = [0, 1];
  let fit = fitRamp(samples, t, offsets);

  while (offsets.length < cap) {
    const buckets = Array.from({ length: residualBuckets }, () => ({ error: 0, weight: 0 }));
    const slotWeights = new Float64Array(offsets.length);
    for (let pixel = 0; pixel < samples.count; pixel++) {
      const at = Math.min(1, Math.max(0, t[pixel]));
      stopWeights(offsets, at, slotWeights);
      let squared = 0;
      for (let channel = 0; channel < 3; channel++) {
        let predicted = 0;
        for (let slot = 0; slot < offsets.length; slot++)
          predicted += slotWeights[slot] * fit.colors[slot][channel];
        const error = predicted - samples.rgb[pixel * 3 + channel];
        squared += error * error;
      }

      const bucket = Math.min(residualBuckets - 1, Math.floor(at * residualBuckets));
      buckets[bucket].error += samples.w[pixel] * squared;
      buckets[bucket].weight += samples.w[pixel];
    }

    const ranked = buckets
      .map((bucket, at) => ({ mean: bucket.error / (bucket.weight || 1), at }))
      .sort((a, b) => b.mean - a.mean);
    let improved = false;
    for (const { at } of ranked) {
      const offset = (at + 0.5) / residualBuckets;
      if (offset <= 0 || offset >= 1) continue;
      if (offsets.some((existing) => Math.abs(existing - offset) < leastStopGap)) continue;
      const attempt = [...offsets, offset].sort((a, b) => a - b);
      const attemptFit = fitRamp(samples, t, attempt);
      if (attemptFit.rmse >= fit.rmse * 0.995) continue;
      offsets = attempt;
      fit = attemptFit;
      improved = true;
      break;
    }
    if (!improved) break;
  }
  return { offsets, colors: fit.colors, rmse: fit.rmse };
}

function flatCandidate(samples: Samples): Candidate {
  const [mean] = weightedSolve(samples, 1, (_p, out) => {
    out[0] = 1;
  });
  let squared = 0;
  let total = 0;
  for (let pixel = 0; pixel < samples.count; pixel++) {
    for (let channel = 0; channel < 3; channel++) {
      const error = mean[channel] - samples.rgb[pixel * 3 + channel];
      squared += samples.w[pixel] * error * error;
    }
    total += samples.w[pixel];
  }
  return {
    name: "flat",
    rmse: Math.sqrt(squared / (total * 3 || 1)),
    paint: hexOf(mean),
  };
}

// The ramp direction is the axis of most explained colour variance: for each
// channel c the cross-covariance v_c between position and colour, then d
// maximises sum_c (v_c . d)^2 / (d' A d) over position covariance A.
function linearCandidate(samples: Samples): Candidate {
  let meanU = 0;
  let meanV = 0;
  const meanC = [0, 0, 0];
  let total = 0;
  for (let pixel = 0; pixel < samples.count; pixel++) {
    const w = samples.w[pixel];
    meanU += w * samples.u[pixel];
    meanV += w * samples.v[pixel];
    for (let channel = 0; channel < 3; channel++)
      meanC[channel] += w * samples.rgb[pixel * 3 + channel];
    total += w;
  }
  if (total <= 0) return { name: "linear", rmse: Infinity };
  meanU /= total;
  meanV /= total;
  for (let channel = 0; channel < 3; channel++) meanC[channel] /= total;

  let aUU = 0;
  let aUV = 0;
  let aVV = 0;
  const cross = [
    [0, 0],
    [0, 0],
    [0, 0],
  ];
  for (let pixel = 0; pixel < samples.count; pixel++) {
    const w = samples.w[pixel];
    const du = samples.u[pixel] - meanU;
    const dv = samples.v[pixel] - meanV;
    aUU += w * du * du;
    aUV += w * du * dv;
    aVV += w * dv * dv;

    for (let channel = 0; channel < 3; channel++) {
      const dc = samples.rgb[pixel * 3 + channel] - meanC[channel];
      cross[channel][0] += w * du * dc;
      cross[channel][1] += w * dv * dc;
    }
  }
  if (!aUU && !aVV) return { name: "linear", rmse: Infinity };

  const score = (sin: number, cos: number) => {
    const base = aUU * sin * sin + 2 * aUV * sin * cos + aVV * cos * cos;
    if (base <= 0) return 0;
    let explained = 0;
    for (const [cu, cv] of cross) {
      const along = cu * sin + cv * cos;
      explained += (along * along) / base;
    }
    return explained;
  };
  let best = { score: -1, sin: 0, cos: 1 };
  for (let degree = 0; degree < 180; degree++) {
    const radian = (degree * Math.PI) / 180;
    const at = { sin: Math.sin(radian), cos: Math.cos(radian) };
    const value = score(at.sin, at.cos);
    if (value > best.score) best = { score: value, ...at };
  }

  const t = new Float32Array(samples.count);
  for (let pixel = 0; pixel < samples.count; pixel++)
    t[pixel] = (samples.u[pixel] - 0.5) * best.sin + (samples.v[pixel] - 0.5) * best.cos + 0.5;
  const ramp = greedyRamp(samples, t);
  const angle = (Math.atan2(best.sin, best.cos) * 180) / Math.PI;
  return {
    name: "linear",
    rmse: ramp.rmse,
    paint: {
      kind: "linear",
      angle: Math.round(angle * 10) / 10,
      stops: ramp.offsets.map((offset, at) => [offset, hexOf(ramp.colors[at])] as [number, string]),
    },
  };
}

// The centre is found by searching a grid over the shape's box: at each
// candidate the radial coordinate is distance from it, and the cheapest ramp
// that explains the samples wins.
function radialCandidate(samples: Samples, refine: boolean): Candidate {
  let least = {
    rmse: Infinity,
    cx: 0.5,
    cy: 0.5,
    radius: 1,
    offsets: [0, 1],
    colors: [] as Channels[],
  };
  const tryCenter = (cx: number, cy: number, cap: number) => {
    const t = new Float32Array(samples.count);
    let radius = 0;
    for (let pixel = 0; pixel < samples.count; pixel++) {
      const distance = Math.hypot(samples.u[pixel] - cx, samples.v[pixel] - cy);
      t[pixel] = distance;
      if (distance > radius) radius = distance;
    }
    if (radius <= 0) return;
    for (let pixel = 0; pixel < samples.count; pixel++) t[pixel] /= radius;
    const ramp = greedyRamp(samples, t, cap);
    if (ramp.rmse < least.rmse)
      least = { rmse: ramp.rmse, cx, cy, radius, offsets: ramp.offsets, colors: ramp.colors };
  };

  for (let cx = -0.25; cx <= 1.25; cx += 0.125)
    for (let cy = -0.25; cy <= 1.25; cy += 0.125) tryCenter(cx, cy, 2);

  if (refine && least.colors.length) {
    const around = least;
    for (let cx = around.cx - 0.12; cx <= around.cx + 0.12; cx += 0.03)
      for (let cy = around.cy - 0.12; cy <= around.cy + 0.12; cy += 0.03)
        tryCenter(cx, cy, mostStops);
  }

  if (!least.colors.length) return { name: "radial", rmse: Infinity };
  return {
    name: "radial",
    rmse: least.rmse,
    paint: {
      kind: "radial",
      center: [Math.round(least.cx * 1000) / 1000, Math.round(least.cy * 1000) / 1000],
      radius: Math.round(least.radius * 1000) / 1000,
      stops: least.offsets.map(
        (offset, at) => [offset, hexOf(least.colors[at])] as [number, string],
      ),
    },
  };
}

// The node's own paint re-fit on the same field: authored structure counts as
// a candidate, so a hand-placed gradient is not flipped for a marginal gain.
function originalCandidate(samples: Samples, paint: Paint): Candidate {
  if (typeof paint === "string") return flatCandidate(samples);
  if ("colors" in paint) {
    const fit = cornersCandidate(samples);
    return { ...fit, paint };
  }
  const t = new Float32Array(samples.count);
  for (let pixel = 0; pixel < samples.count; pixel++)
    t[pixel] = oldT(paint, samples.u[pixel], samples.v[pixel]);
  const offsets = paint.stops.map(([offset]) => offset);
  const ramp = fitRamp(samples, t, offsets);
  return {
    name: paint.kind,
    rmse: ramp.rmse,
    paint: {
      ...paint,
      stops: offsets.map((offset, at) => [offset, hexOf(ramp.colors[at])] as [number, string]),
    },
  };
}

function cornersCandidate(samples: Samples): Candidate {
  const colors = weightedSolve(samples, 4, (pixel, out) => {
    const u = samples.u[pixel];
    const v = samples.v[pixel];
    out.set([(1 - u) * (1 - v), u * (1 - v), (1 - u) * v, u * v]);
  });

  let squared = 0;
  let total = 0;
  for (let pixel = 0; pixel < samples.count; pixel++) {
    const u = samples.u[pixel];
    const v = samples.v[pixel];
    const weights = [(1 - u) * (1 - v), u * (1 - v), (1 - u) * v, u * v];
    for (let channel = 0; channel < 3; channel++) {
      let predicted = 0;
      for (let corner = 0; corner < 4; corner++)
        predicted += weights[corner] * colors[corner][channel];
      const error = predicted - samples.rgb[pixel * 3 + channel];
      squared += samples.w[pixel] * error * error;
    }

    total += samples.w[pixel];
  }
  return {
    name: "corners",
    rmse: Math.sqrt(squared / (total * 3 || 1)),
    paint: {
      kind: "corners",
      colors: colors.map(hexOf) as unknown as [string, string, string, string],
    },
  };
}

// A gradient keeps the alpha ramp it already had: each new stop's offset reads
// the old ramp's alpha at that offset, so a fading glow keeps fading. The same
// ramp evaluated per pixel is the paint-alpha factor in the composite model.
function alphaRamp(old: Paint, palette: readonly string[]) {
  if (typeof old === "string") {
    const ink = /^\d+$/.test(old) ? palette[Number(old)] : old;
    const alpha = /^#[0-9a-f]{8}$/i.test(ink) ? parseInt(ink.slice(7), 16) / 255 : 1;
    return {
      at: () => alpha,
      suffix: () =>
        alpha >= 0.996
          ? ""
          : Math.max(1, Math.round(alpha * 255))
              .toString(16)
              .padStart(2, "0"),
    };
  }
  if ("colors" in old) return { at: () => 1, suffix: () => "" };
  const offsets = old.stops.map(([offset]) => offset);
  const alphas = old.stops.map(([, ink]) => {
    const resolved = /^\d+$/.test(ink) ? palette[Number(ink)] : ink;
    return /^#[0-9a-f]{8}$/i.test(resolved) ? parseInt(resolved.slice(7), 16) / 255 : 1;
  });
  const weights = new Float64Array(offsets.length);
  return {
    at: (t: number) => {
      stopWeights(offsets, Math.min(1, Math.max(0, t)), weights);
      let alpha = 0;
      for (let slot = 0; slot < offsets.length; slot++) alpha += weights[slot] * alphas[slot];
      return alpha;
    },
    suffix: (t: number) => {
      const alpha = alphaRampFn(offsets, alphas, t);
      return alpha >= 0.996
        ? ""
        : Math.max(1, Math.round(alpha * 255))
            .toString(16)
            .padStart(2, "0");
    },
  };
}

function alphaRampFn(offsets: readonly number[], alphas: readonly number[], t: number) {
  const weights = new Float64Array(offsets.length);
  stopWeights(offsets, Math.min(1, Math.max(0, t)), weights);
  let alpha = 0;
  for (let slot = 0; slot < offsets.length; slot++) alpha += weights[slot] * alphas[slot];
  return alpha;
}

// The old paint's t-coordinate at a pixel, for evaluating its alpha ramp.
// Linear/radial read the probe maps through the old geometry; anything else
// has no meaningful t and returns 0.
function oldT(paint: Paint, u: number, v: number) {
  if (typeof paint === "string" || "colors" in paint) return 0;
  if (paint.kind === "linear") {
    const radian = ((paint.angle ?? 0) * Math.PI) / 180;
    return (u - 0.5) * Math.sin(radian) + (v - 0.5) * Math.cos(radian) + 0.5;
  }
  const [cx, cy] = paint.center;
  return Math.hypot(u - cx, v - cy) / paint.radius;
}

function applyAlphas(
  paint: Paint,
  suffix: (t: number) => string,
  addInk: (ink: string) => string,
): Paint {
  if (typeof paint === "string") return addInk(paint + suffix(0));
  if ("colors" in paint)
    return {
      ...paint,
      colors: paint.colors.map((color) => addInk(color)) as unknown as typeof paint.colors,
    };
  return {
    ...paint,
    stops: paint.stops.map(([offset, color]) => [offset, addInk(color + suffix(offset))]),
  };
}

// Predict a solved paint's rgb at a pixel (u,v in its shape's box).
function predicted(paint: Paint, colors: Map<string, Channels>, u: number, v: number): Channels {
  const at = (ink: string): Channels => colors.get(ink) ?? [0, 0, 0];
  if (typeof paint === "string") return at(paint);
  if ("colors" in paint) {
    const [tl, tr, bl, br] = paint.colors.map(at);
    const w = [(1 - u) * (1 - v), u * (1 - v), (1 - u) * v, u * v];
    return [0, 1, 2].map(
      (c) => w[0] * tl[c] + w[1] * tr[c] + w[2] * bl[c] + w[3] * br[c],
    ) as Channels;
  }
  const t = oldT(paint, u, v);
  const weights = new Float64Array(paint.stops.length);
  stopWeights(
    paint.stops.map(([o]) => o),
    Math.min(1, Math.max(0, t)),
    weights,
  );
  const out: Channels = [0, 0, 0];
  paint.stops.forEach(([, ink], slot) => {
    const color = at(ink);
    for (let channel = 0; channel < 3; channel++) out[channel] += weights[slot] * color[channel];
  });
  return out;
}

function hexChannels(ink: string): Channels {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(ink);
  return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : [0, 0, 0];
}

// The colour a node's old paint carried at each of the new paint's slots —
// ramps read the old ramp at the new stop's offset, so a resampled gradient's
// unsampled slots stay near the old ramp rather than drifting.
function oldSlotChannels(old: Paint, template: Paint, palette: readonly string[]) {
  const ink = (slot: string) => hexChannels(palette[Number(slot)] ?? slot);
  const inks =
    typeof old === "string"
      ? [ink(old)]
      : "colors" in old
        ? old.colors.map(ink)
        : old.stops.map(([, slot]) => ink(slot));
  const rampInk = (t: number) => {
    if (typeof old !== "object" || !("stops" in old))
      return inks[Math.min(inks.length - 1, Math.max(0, (t * inks.length) | 0))];
    const stops = old.stops;
    let lo = stops[0];
    let hi = stops[stops.length - 1];
    for (let s = 0; s + 1 < stops.length; s++)
      if (t >= stops[s][0] && t <= stops[s + 1][0]) {
        lo = stops[s];
        hi = stops[s + 1];
        break;
      }
    const span = hi[0] - lo[0];
    const f = span > 0 ? (t - lo[0]) / span : 0;
    const a = inks[stops.indexOf(lo)];
    const b = inks[stops.indexOf(hi)];
    return [
      a[0] + (b[0] - a[0]) * f,
      a[1] + (b[1] - a[1]) * f,
      a[2] + (b[2] - a[2]) * f,
    ] as Channels;
  };

  if (typeof template === "string") return [inks[0]];
  if ("colors" in template) return [0, 1, 2, 3].map((at) => inks[Math.min(at, inks.length - 1)]);
  return template.stops.map(([offset]) => rampInk(offset));
}

export type SolvedNode = {
  node: Drawing;
  before: string;
  after: string;
  rmse: number;
  flatRmse: number;
};

export async function solvePaint(
  id: string,
  scene: Scene,
  { reference, background }: { reference: Buffer; background: string },
  { only, margin = 2 }: { only?: Set<string>; margin?: number } = {},
) {
  const working = structuredClone(scene);
  const original = await pixels(reference, background);
  const before = rasterize(id, working, working.drawing);

  const nodes = paintNodes(working.drawing).filter(
    (node) => node.kind === "paint" && (!only || only.has((node as { id?: string }).id ?? "")),
  );
  const isolated = nodes.map((node) => isolate(working.drawing, node)!);

  const probeInks: [string, string] = ["#000000", "#ffffff"].map((ink) => {
    const at = working.palette.indexOf(ink);
    if (at >= 0) return String(at);
    working.palette.push(ink);
    return String(working.palette.length - 1);
  }) as [string, string];
  const uProbe: Paint = {
    kind: "corners",
    colors: [probeInks[0], probeInks[1], probeInks[0], probeInks[1]],
  };
  const vProbe: Paint = {
    kind: "corners",
    colors: [probeInks[0], probeInks[0], probeInks[1], probeInks[1]],
  };

  // Per node: u/v parameter maps on the shadowless render (probe paints are
  // opaque, so the channel reads shape × clip × blur), plus the full render
  // whose extra alpha is the node's shadow layer.
  const maps = nodes.map((node, at) => {
    const bare = stripShadows(isolated[at]);
    const uRgba = rasterize(id, working, replacePaint(bare, node, uProbe));
    const vRgba = rasterize(id, working, replacePaint(bare, node, vProbe));
    const fullRgba = rasterize(id, working, replacePaint(isolated[at], node, uProbe));
    return { u: parameterMap(uRgba), v: parameterMap(vRgba), rgba: uRgba, fullRgba };
  });

  const palette = [...working.palette];
  const paletteIndex = (ink: string) => {
    const at = palette.indexOf(ink);
    if (at >= 0) return String(at);
    palette.push(ink);
    return String(palette.length - 1);
  };

  // Each node's effective alpha at a pixel: coverage × its existing paint's
  // alpha ramp at that pixel (the ramp is preserved on the new stops).
  const oldPaintAlpha = nodes.map((node) =>
    node.kind === "paint" ? alphaRamp(node.paint, palette) : null,
  );
  const effAlpha = maps.map(({ u, v, rgba }, at) => {
    const out = new Float32Array(size * size);
    for (let pixel = 0; pixel < out.length; pixel++) {
      const cov = rgba[pixel * 4 + 3] / 255;
      if (cov <= 0) continue;
      const ramp = oldPaintAlpha[at]!;
      const paint = nodes[at].kind === "paint" ? nodes[at].paint : "";
      out[pixel] = cov * ramp.at(oldT(paint, u[pixel], v[pixel]));
    }
    return out;
  });
  // The shadow's own alpha where the graphic doesn't already cover the pixel:
  // composite α = g + s(1-g) → s = (full - g) / (1 - g).
  const shadowAlpha = maps.map(({ rgba, fullRgba }) => {
    const out = new Float32Array(size * size);
    for (let pixel = 0; pixel < out.length; pixel++) {
      const g = rgba[pixel * 4 + 3] / 255;
      const full = fullRgba[pixel * 4 + 3] / 255;
      if (g < 0.995) out[pixel] = Math.min(1, Math.max(0, (full - g) / (1 - g + 1e-4)));
    }
    return out;
  });

  // Bottom-to-top composite order: each node's shadow layer, then its paint.
  // What the layers above let through: 1 - Π_above(1 - α).
  const layerAlpha = nodes.flatMap((_n, at) => [shadowAlpha[at], effAlpha[at]]);
  const aboveCover = maps.map((_m, at) => {
    const out = new Float32Array(size * size);
    for (let pixel = 0; pixel < out.length; pixel++) {
      let pass = 1;
      for (let above = at * 2 + 2; above < layerAlpha.length; above++)
        pass *= 1 - layerAlpha[above][pixel];
      out[pixel] = 1 - pass;
    }
    return out;
  });

  // Phase A chooses each node's paint model — kind, direction or centre, and
  // stop offsets — on its un-blended field: required source = (ref -
  // back·(1-α)) / α. The back is the CURRENT drawing's composite below the
  // node — each isolated render is premultiplied, shadow and all — so the
  // baseline is honest and errors do not cascade between nodes.
  // The un-blend divides by α, so a pixel's noise variance scales 1/α² —
  // inverse-variance weighting is α² × the share the layers above let through.
  const below: Float32Array[] = [];
  {
    const back = new Float32Array(size * size * 3);
    const bg = hexChannels(background);
    for (let pixel = 0; pixel < size * size; pixel++) back.set(bg, pixel * 3);
    for (const tree of isolated) {
      below.push(back.slice());
      const rgba = rasterize(id, working, tree);
      for (let pixel = 0; pixel < size * size; pixel++) {
        const a = rgba[pixel * 4 + 3] / 255;
        for (let channel = 0; channel < 3; channel++)
          back[pixel * 3 + channel] =
            back[pixel * 3 + channel] * (1 - a) + rgba[pixel * 4 + channel];
      }
    }
  }

  type Spec = {
    template: Paint;
    slots: number;
    weightAt: (u: number, v: number, out: Float64Array) => void;
  };
  const specs: (Spec | undefined)[] = nodes.map(() => undefined);
  const report: SolvedNode[] = [];

  for (const [at, node] of nodes.entries()) {
    if (node.kind !== "paint") continue;
    // Stroked shapes are partial-alpha almost everywhere — the un-blend divides
    // by alpha and blows up, so there is no stable field to fit.
    if (node.line) {
      report.push({
        node,
        before: paintKey(node.paint),
        after: "skipped: stroke nodes have no stable field to fit",
        rmse: NaN,
        flatRmse: NaN,
      });
      continue;
    }
    const { u, v } = maps[at];

    const idx: number[] = [];
    for (let pixel = 0; pixel < size * size; pixel++) {
      const a = effAlpha[at][pixel];
      if (a > alphaFloor && aboveCover[at][pixel] < coverCeiling) idx.push(pixel);
    }
    if (idx.length < fewestPixels) continue;
    const stride = Math.max(1, Math.floor(idx.length / 6000));
    const picked = idx.filter((_p, i) => i % stride === 0);

    const samples: Samples = {
      u: new Float32Array(picked.length),
      v: new Float32Array(picked.length),
      w: new Float32Array(picked.length),
      rgb: new Float32Array(picked.length * 3),
      count: picked.length,
    };
    picked.forEach((pixel, i) => {
      const a = effAlpha[at][pixel];
      const layer = shadowAlpha[at][pixel] + a * (1 - shadowAlpha[at][pixel]);
      samples.u[i] = u[pixel];
      samples.v[i] = v[pixel];
      samples.w[i] = a * a;
      for (let channel = 0; channel < 3; channel++) {
        samples.rgb[i * 3 + channel] =
          (original[pixel * 3 + channel] - below[at][pixel * 3 + channel] * (1 - layer)) / a;
      }
    });

    const flat = flatCandidate(samples);
    // Simplest first: a costlier model must win clearly to replace an earlier
    // one, flat stays unless a gradient beats it by the margin, and the
    // node's authored paint stays within a tenth of the best challenger.
    const candidates = [
      linearCandidate(samples),
      radialCandidate(samples, samples.count > 200),
      cornersCandidate(samples),
    ];
    const own = originalCandidate(samples, node.paint);
    const finite = candidates.filter((candidate) => Number.isFinite(candidate.rmse));
    const lowest = Math.min(...finite.map((candidate) => candidate.rmse), own.rmse);
    let best = finite.find((candidate) => candidate.rmse <= lowest * 1.08) ?? own;
    if (own.rmse <= best.rmse * 1.1) best = own;
    if (flat.rmse <= best.rmse + margin) best = flat;

    const template = best.paint!;
    let spec: Spec;
    if (typeof template === "string") {
      spec = {
        template,
        slots: 1,
        weightAt: (_u, _v, out) => {
          out[0] = 1;
        },
      };
    } else if ("colors" in template) {
      spec = {
        template,
        slots: 4,
        weightAt: (uu, vv, out) => {
          out[0] = (1 - uu) * (1 - vv);
          out[1] = uu * (1 - vv);
          out[2] = (1 - uu) * vv;
          out[3] = uu * vv;
        },
      };
    } else {
      const offsets = template.stops.map(([offset]) => offset);
      spec = {
        template,
        slots: offsets.length,
        weightAt: (uu, vv, out) => {
          stopWeights(offsets, Math.min(1, Math.max(0, oldT(template, uu, vv))), out);
        },
      };
    }
    specs[at] = spec;
    report.push({
      node,
      before: paintKey(node.paint),
      after: paintKey(template),
      rmse: best.rmse,
      flatRmse: flat.rmse,
    });
  }

  // Phase B solves every colour slot in one system: the composite at a pixel
  // is sum_n α_n·passAbove_n·src_n(t) + Π(1-α)·bg, and src_n is linear in its
  // slot colours — so the whole drawing's palette is one least-squares solve.
  // Nodes outside --node keep their paint but still cast their composite.
  const paintOf = (paint: Paint) => {
    const inkChannels = new Map<string, Channels>();
    const inks =
      typeof paint === "string"
        ? [paint]
        : "colors" in paint
          ? [...paint.colors]
          : paint.stops.map(([, ink]) => ink);
    for (const ink of inks) inkChannels.set(ink, hexChannels(palette[Number(ink)] ?? ink));
    return inkChannels;
  };
  const current = nodes.map((node) =>
    node.kind === "paint" ? paintOf(node.paint) : new Map<string, Channels>(),
  );

  const bases: number[] = [];
  let unknowns = 0;
  for (const spec of specs) {
    bases.push(unknowns);
    if (spec) unknowns += spec.slots;
  }
  const matrix = new Float64Array(unknowns * unknowns);
  const totals = [
    new Float64Array(unknowns),
    new Float64Array(unknowns),
    new Float64Array(unknowns),
  ];
  const slotWeights = new Float64Array(8);
  const row: [number, number][] = [];
  const bg = hexChannels(background);
  const target = new Float64Array(3);

  for (let pixel = 0; pixel < size * size; pixel++) {
    row.length = 0;
    let pass = 1;
    // target starts as the reference; the see-through rest and the paints
    // of unsolved nodes move to the target side. A shadow layer is black:
    // it only shrinks the pass.
    for (let channel = 0; channel < 3; channel++) target[channel] = original[pixel * 3 + channel];

    for (let at = nodes.length - 1; at >= 0; at--) {
      const spec = specs[at];
      const node = nodes[at];
      const a = effAlpha[at][pixel];
      const weight = a * pass;
      pass *= 1 - a;
      if (spec) {
        spec.weightAt(maps[at].u[pixel], maps[at].v[pixel], slotWeights);
        for (let slot = 0; slot < spec.slots; slot++)
          if (slotWeights[slot]) row.push([bases[at] + slot, weight * slotWeights[slot]]);
      } else if (node.kind === "paint") {
        const src = predicted(node.paint, current[at], maps[at].u[pixel], maps[at].v[pixel]);
        for (let channel = 0; channel < 3; channel++) target[channel] -= weight * src[channel];
      }
      pass *= 1 - shadowAlpha[at][pixel];
    }
    for (let channel = 0; channel < 3; channel++) target[channel] -= pass * bg[channel];

    for (const [j, wj] of row) for (const [l, wl] of row) matrix[j * unknowns + l] += wj * wl;
    for (let channel = 0; channel < 3; channel++)
      for (const [j, wj] of row) totals[channel][j] += wj * target[channel];
  }

  // Adjacent stops of the same ramp pull toward each other, so a stretch the
  // samples don't constrain interpolates instead of jumping to a ridge. The
  // pull scales with the system's own diagonal — a fixed weight is noise.
  const diagonals = Array.from({ length: unknowns }, (_, j) => matrix[j * unknowns + j])
    .filter((d) => d > 0)
    .sort((a, b) => a - b);
  const median = diagonals[Math.floor(diagonals.length / 2)] || 1;
  const smooth = median * 0.08;
  for (const [at, spec] of specs.entries())
    if (spec && spec.slots > 1 && typeof spec.template === "object" && !("colors" in spec.template))
      for (let s = 0; s + 1 < spec.slots; s++) {
        const j = bases[at] + s;
        const l = j + 1;
        matrix[j * unknowns + j] += smooth;
        matrix[l * unknowns + l] += smooth;
        matrix[j * unknowns + l] -= smooth;
        matrix[l * unknowns + j] -= smooth;
      }

  // A slot the composite never exposes stays at the node's own old colour
  // there — the prior pulls toward that target, not zero, and scales with the
  // system's diagonal like the stop smoothing.
  const prior = median * 0.5;
  const priorTarget = new Float64Array(unknowns * 3);
  for (const [at, spec] of specs.entries()) {
    if (!spec || nodes[at].kind !== "paint") continue;
    oldSlotChannels(nodes[at].paint as Paint, spec.template, palette).forEach((channels, slot) =>
      priorTarget.set(channels, (bases[at] + slot) * 3),
    );
  }

  // Gaussian elimination on the joint system.
  const colours: Channels[] = Array.from({ length: unknowns }, () => [0, 0, 0]);
  for (let channel = 0; channel < 3; channel++) {
    const a = Array.from({ length: unknowns }, (_, j) => [
      ...matrix.subarray(j * unknowns, (j + 1) * unknowns),
      totals[channel][j],
    ]);
    for (let j = 0; j < unknowns; j++) {
      a[j][j] += prior;
      a[j][unknowns] += prior * priorTarget[j * 3 + channel];
    }

    for (let column = 0; column < unknowns; column++) {
      let pivot = column;
      for (let r = column + 1; r < unknowns; r++)
        if (Math.abs(a[r][column]) > Math.abs(a[pivot][column])) pivot = r;
      [a[column], a[pivot]] = [a[pivot], a[column]];
      const scale = a[column][column] || 1;
      for (let r = column + 1; r < unknowns; r++) {
        const factor = a[r][column] / scale;
        for (let cell = column; cell <= unknowns; cell++) a[r][cell] -= factor * a[column][cell];
      }
    }

    for (let r = unknowns - 1; r >= 0; r--) {
      let sum = a[r][unknowns];
      for (let column = r + 1; column < unknowns; column++)
        sum -= a[r][column] * colours[column][channel];
      colours[r][channel] = sum / (a[r][r] || 1);
    }
  }

  const solved = new Map<Drawing, Paint>();
  nodes.forEach((node, at) => {
    const spec = specs[at];
    if (!spec || node.kind !== "paint") return;
    const ramp = oldPaintAlpha[at]!;
    const hexAt = (slot: number) => hexOf(colours[bases[at] + slot]);
    let paint: Paint;
    if (typeof spec.template === "string") paint = hexAt(0);
    else if ("colors" in spec.template)
      paint = {
        ...spec.template,
        colors: [hexAt(0), hexAt(1), hexAt(2), hexAt(3)],
      };
    else
      paint = {
        ...spec.template,
        stops: spec.template.stops.map(([offset], slot) => [offset, hexAt(slot)]),
      };
    solved.set(node, applyAlphas(paint, ramp.suffix, paletteIndex));
  });

  const remap = (node: Drawing): Drawing => {
    if (node.kind === "paint") {
      const paint = solved.get(node);
      return paint ? { ...node, paint } : node;
    }
    if (node.kind === "group") return { ...node, children: node.children.map(remap) };
    return { ...node, child: remap(node.child) };
  };
  working.palette = palette;
  working.drawing = remap(working.drawing);

  const after = rasterize(id, working, working.drawing);
  const tile = (rgba: Uint8Array) => (scene.tile ? alphaMask(rgba) : undefined);
  const beforeMatch = outlineMatch(original, { rgb: rgbOf(before), tile: tile(before) });
  const afterMatch = outlineMatch(original, { rgb: rgbOf(after), tile: tile(after) });
  const beforeScore = {
    rgb: rgbError(original, rgbOf(before)),
    color: beforeMatch.color?.mean ?? null,
  };
  const afterScore = {
    rgb: rgbError(original, rgbOf(after)),
    color: afterMatch.color?.mean ?? null,
  };

  // A solve that leaves the drawing worse than it found it is refused: a
  // node's paint may sit under layers that hide most of its field, and an
  // extrapolated fit writes garbage there. Edge lanes get a small allowance —
  // a fresh field reshuffles which faint ridges coincide — but colour, the
  // lane this solves, must not move backwards. Keep the originals and say so.
  const lane = (a: number | null | undefined, b: number | null | undefined, margin: number) =>
    a !== null && a !== undefined && b !== null && b !== undefined && a > b * margin;
  const regressed =
    lane(afterMatch.gap, beforeMatch.gap, 1.02) ||
    lane(afterMatch.far, beforeMatch.far, 1.02) ||
    lane(afterMatch.soft, beforeMatch.soft, 1.02) ||
    lane(afterMatch.color?.mean, beforeMatch.color?.mean, 1.005) ||
    lane(afterMatch.color?.far, beforeMatch.color?.far, 1.005) ||
    (afterMatch.color === null && afterScore.rgb > beforeScore.rgb);
  if (regressed) {
    for (const row of report) row.after = row.before;
    return { scene, report, before: beforeScore, after: beforeScore, refused: true };
  }
  return { scene: working, report, before: beforeScore, after: afterScore };
}
