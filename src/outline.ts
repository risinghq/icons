import { distanceField, size } from "./raster";

// Channel steps across two pixels. A clear edge must find a counterpart, and a
// faint edge may be one, so a contrast difference is not a shape difference.
const clearStep = 90;
const faintShare = 1 / 3;

// A blurred or pale reference spreads each edge over several pixels, so none
// may reach the clear step. The first of these that finds enough edges still
// outlines the drawing.
const softerSteps = [50, 40];

// Sheet crops carry a sliver of their neighbors, and tile corners belong to
// the crop rather than to the drawing.
const margin = 6;
const deepestBackdrop = 24;
const backdropSpread = 30;
const fewestEdgePixels = 60;
const farthestUnits = 20;
const farShare = 0.95;
const unitsPerPixel = 100 / size;

// Colour is judged where neither picture has an edge nearby, so antialiasing
// and edge placement do not leak into the score.
const colorStep = 40;
const colorMargin = 4;

export type Picture = {
  rgb: ArrayLike<number>;
  // Nonzero where the tile covers the canvas. Absent for a mark without a tile.
  tile?: Uint8Array;
};

export type OutlineMatch = {
  // Mean distances in canvas units. Null when the reference has too few edges.
  gap: number | null;
  missing: number;
  extra: number;
  // The distance 95% of the clear edges stay within. One misplaced part raises
  // it, where a mean over the whole outline hides that part.
  far: number | null;
  // Mean distance for edges too faint to be clear, in both directions. A
  // blurred feature still draws a faint edge when present and none when
  // missing, which a clear-edge-only audit cannot see. Null when there are
  // too few faint edges to judge.
  soft: number | null;
  // Mean colour error over pixels away from every edge, and the error 95% of
  // them stay within, on a 0-255 scale. Null when no flat area is measured.
  color: { mean: number; far: number } | null;
  reference: Uint8Array;
  render: Uint8Array;
};

type Gradient = { step: Float32Array; across: Int32Array };

function gradient(rgb: ArrayLike<number>): Gradient {
  const step = new Float32Array(size * size);
  const across = new Int32Array(size * size);

  for (let y = 1; y < size - 1; y++) {
    for (let x = 1; x < size - 1; x++) {
      const pixel = y * size + x;
      for (let channel = 0; channel < 3; channel++) {
        const at = pixel * 3 + channel;
        const dx = rgb[at + 3] - rgb[at - 3];
        const dy = rgb[at + size * 3] - rgb[at - size * 3];
        const strength = Math.sqrt(dx * dx + dy * dy);
        if (strength <= step[pixel]) continue;
        step[pixel] = strength;
        across[pixel] = Math.round(dx / strength) + Math.round(dy / strength) * size;
      }
    }
  }
  return { step, across };
}

function edges({ step, across }: Gradient, inside: Uint8Array, weakest: number) {
  const mask = new Uint8Array(step.length);
  for (let pixel = 0; pixel < mask.length; pixel++) {
    if (!inside[pixel] || step[pixel] < weakest) continue;
    const ridge =
      step[pixel] >= step[pixel - across[pixel]] && step[pixel] > step[pixel + across[pixel]];
    if (ridge) mask[pixel] = 1;
  }
  return mask;
}

// The sheet behind a tile: pixels that match the corner and reach the border.
// The depth limit keeps a tile of the sheet's own color in the comparison.
function sheetBackdrop(rgb: ArrayLike<number>) {
  const backdrop = new Uint8Array(size * size);

  const visit = (x: number, y: number) => {
    const depth = Math.min(x, y, size - 1 - x, size - 1 - y);
    const pixel = y * size + x;
    if (depth < 0 || depth > deepestBackdrop || backdrop[pixel]) return;

    for (let channel = 0; channel < 3; channel++)
      if (Math.abs(rgb[pixel * 3 + channel] - rgb[channel]) > backdropSpread) return;
    backdrop[pixel] = 1;
    queue.push(pixel);
  };

  const queue: number[] = [];
  for (let along = 0; along < size; along++) {
    visit(along, 0);
    visit(along, size - 1);
    visit(0, along);
    visit(size - 1, along);
  }
  for (let at = 0; at < queue.length; at++) {
    const x = queue[at] % size;
    const y = Math.floor(queue[at] / size);
    visit(x + 1, y);
    visit(x - 1, y);
    visit(x, y + 1);
    visit(x, y - 1);
  }
  return backdrop;
}

function comparedArea(referenceRgb: ArrayLike<number>, tile: Uint8Array | undefined) {
  const outside = tile ? sheetBackdrop(referenceRgb) : new Uint8Array(size * size);
  for (let pixel = 0; pixel < outside.length; pixel++) {
    const x = pixel % size;
    const y = Math.floor(pixel / size);
    const border = !x || !y || x === size - 1 || y === size - 1;
    if (border || (tile && !tile[pixel])) outside[pixel] = 1;
  }
  return Uint8Array.from(distanceField(outside), (distance) => Number(distance >= margin));
}

function edgeDistances(from: Uint8Array, to: Uint8Array) {
  const field = distanceField(to);
  const distances: number[] = [];
  for (let pixel = 0; pixel < from.length; pixel++)
    if (from[pixel]) distances.push(Math.min(field[pixel] * unitsPerPixel, farthestUnits));
  return distances.sort((a, b) => a - b);
}

function mean(distances: number[]) {
  return distances.reduce((total, distance) => total + distance, 0) / (distances.length || 1);
}

function farDistance(distances: number[]) {
  return distances[Math.floor((distances.length - 1) * farShare)] ?? 0;
}

function hasEnoughEdges(mask: Uint8Array) {
  return mask.reduce((total, edge) => total + edge, 0) >= fewestEdgePixels;
}

function softEdges(mask: Uint8Array, clear: Uint8Array) {
  const soft = new Uint8Array(mask.length);
  for (let pixel = 0; pixel < mask.length; pixel++)
    if (mask[pixel] && !clear[pixel]) soft[pixel] = 1;
  return soft;
}

function flatArea({ step }: Gradient, area: Uint8Array) {
  const near = Uint8Array.from(step, (strength) => Number(strength > colorStep));
  const field = distanceField(near);
  return Uint8Array.from(field, (distance, pixel) =>
    Number(distance >= colorMargin && !!area[pixel]),
  );
}

function colorDistances(original: ArrayLike<number>, drawn: ArrayLike<number>, inside: Uint8Array) {
  const errors: number[] = [];
  for (let pixel = 0; pixel < inside.length; pixel++) {
    if (!inside[pixel]) continue;
    let error = 0;
    for (let channel = 0; channel < 3; channel++)
      error += Math.abs(original[pixel * 3 + channel] - drawn[pixel * 3 + channel]);
    errors.push(error / 3);
  }
  errors.sort((a, b) => a - b);
  return errors;
}

export function outlineMatch(referenceRgb: ArrayLike<number>, drawing: Picture): OutlineMatch {
  const area = comparedArea(referenceRgb, drawing.tile);
  const before = gradient(referenceRgb);
  const after = gradient(drawing.rgb);
  const step =
    [clearStep, ...softerSteps].find((weakest) => hasEnoughEdges(edges(before, area, weakest))) ??
    clearStep;
  const reference = edges(before, area, step);
  const render = edges(after, area, step);

  const faintStep = step * faintShare;
  const faintReference = edges(before, area, faintStep);
  const faintRender = edges(after, area, faintStep);
  const missingDistances = edgeDistances(reference, faintRender);
  const extraDistances = edgeDistances(render, faintReference);
  const missing = mean(missingDistances);
  const extra = mean(extraDistances);

  const softReference = softEdges(faintReference, reference);
  const softRender = softEdges(faintRender, render);
  const soft =
    softReference.reduce((total, edge) => total + edge, 0) +
      softRender.reduce((total, edge) => total + edge, 0) >=
    fewestEdgePixels
      ? Math.max(
          mean(edgeDistances(softReference, faintRender)),
          mean(edgeDistances(softRender, faintReference)),
        )
      : null;

  const flatBefore = flatArea(before, area);
  const flatAfter = flatArea(after, area);
  for (let pixel = 0; pixel < flatBefore.length; pixel++)
    if (!flatAfter[pixel]) flatBefore[pixel] = 0;
  const colorDist = colorDistances(referenceRgb, drawing.rgb, flatBefore);
  const color = colorDist.length ? { mean: mean(colorDist), far: farDistance(colorDist) } : null;

  const measurable = hasEnoughEdges(reference);
  const gap = measurable ? Math.max(missing, extra) : null;
  const far = measurable
    ? Math.max(farDistance(missingDistances), farDistance(extraDistances))
    : null;
  return { gap, far, missing, extra, soft, color, reference, render };
}

// Red is missing from the drawing, blue is extra in it, and dark is shared.
export function outlinePicture({ reference, render }: OutlineMatch) {
  const nearReference = distanceField(reference);
  const nearRender = distanceField(render);
  const rgba = new Uint8ClampedArray(size * size * 4).fill(255);

  for (let pixel = 0; pixel < size * size; pixel++) {
    if (reference[pixel]) rgba.set(nearRender[pixel] < 2 ? [40, 42, 54] : [220, 38, 38], pixel * 4);
    else if (render[pixel] && nearReference[pixel] >= 2) rgba.set([37, 99, 235], pixel * 4);
  }
  return rgba;
}
