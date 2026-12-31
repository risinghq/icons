import { distanceField, size } from "./raster";

// Channel steps across two pixels. A clear edge must find a counterpart, and a
// faint edge may be one, so a contrast difference is not a shape difference.
const clearStep = 90;
const faintStep = 30;

// A blurred or pale reference spreads each edge over several pixels, so none
// may reach the clear step. Its clearest edges still outline the drawing.
const softStep = 50;

// Sheet crops carry a sliver of their neighbors, and tile corners belong to
// the crop rather than to the drawing.
const margin = 6;
const deepestBackdrop = 24;
const fewestEdgePixels = 60;
const farthestUnits = 20;
const unitsPerPixel = 100 / size;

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
        const strength = Math.hypot(dx, dy);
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
      if (Math.abs(rgb[pixel * 3 + channel] - rgb[channel]) > faintStep) return;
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

function meanDistance(from: Uint8Array, to: Uint8Array) {
  const distance = distanceField(to);
  let count = 0;
  let total = 0;
  for (let pixel = 0; pixel < from.length; pixel++) {
    if (!from[pixel]) continue;
    count++;
    total += Math.min(distance[pixel] * unitsPerPixel, farthestUnits);
  }
  return count ? total / count : 0;
}

function hasEnoughEdges(mask: Uint8Array) {
  return mask.reduce((total, edge) => total + edge, 0) >= fewestEdgePixels;
}

export function outlineMatch(referenceRgb: ArrayLike<number>, drawing: Picture): OutlineMatch {
  const area = comparedArea(referenceRgb, drawing.tile);
  const before = gradient(referenceRgb);
  const after = gradient(drawing.rgb);
  const step = hasEnoughEdges(edges(before, area, clearStep)) ? clearStep : softStep;
  const reference = edges(before, area, step);
  const render = edges(after, area, step);

  const missing = meanDistance(reference, edges(after, area, faintStep));
  const extra = meanDistance(render, edges(before, area, faintStep));
  const gap = hasEnoughEdges(reference) ? Math.max(missing, extra) : null;
  return { gap, missing, extra, reference, render };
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
