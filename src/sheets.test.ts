import { expect, test } from "bun:test";
import { pixels, size } from "./compare";
import { proofReference } from "./proof-image";
import { proofSheets } from "./proof-store";

type Ends = [first: number, last: number];

const mostOffCenter = 1;
const edgeStep = 60;

// A tile that is dark at its rim blends into the black sheet, so its first
// visible pixel lies deeper than any crop error and says nothing about the crop.
const deepestEdge = 5;

function median(values: number[]) {
  return values.toSorted((a, b) => a - b)[values.length >> 1];
}

function offset(ends: Ends[]) {
  if (!ends.length) return undefined;
  const unitsPerPixel = 100 / size;
  const before = median(ends.map(([first]) => first)) * unitsPerPixel;
  const after = median(ends.map(([, last]) => size - 1 - last)) * unitsPerPixel;
  return Math.max(before, after) > deepestEdge ? undefined : (before - after) / 2;
}

// How far the middle of a tile sits from the middle of its crop, across and
// down, in canvas units. The crop's upper left corner shows the sheet behind it.
async function tileOffsets(proof: string) {
  const { reference, background } = await proofReference(proof);
  const rgb = await pixels(reference, background);
  const isTile = (x: number, y: number) => {
    const at = (y * size + x) * 3;
    const steps = [0, 1, 2].map((channel) => Math.abs(rgb[at + channel] - rgb[channel]));
    return steps[0] + steps[1] + steps[2] > edgeStep;
  };

  const across: Ends[] = [];
  const down: Ends[] = [];
  const line = Array.from({ length: size }, (_, index) => index);
  for (let at = Math.round(size * 0.35); at < size * 0.65; at++) {
    const columns = line.filter((x) => isTile(x, at));
    const rows = line.filter((y) => isTile(at, y));
    if (columns.length) across.push([columns[0], columns.at(-1)!]);
    if (rows.length) down.push([rows[0], rows.at(-1)!]);
  }
  return [offset(across), offset(down)].filter((value) => value !== undefined);
}

test("every tile on sheet 10 sits in the middle of its crop", async () => {
  const offCenter: string[] = [];
  let measured = 0;
  for await (const sheet of proofSheets())
    for (const [id, proof] of Object.entries(sheet)) {
      if (!id.startsWith("10-")) continue;
      const offsets = await tileOffsets(proof);
      if (offsets.length === 2) measured++;
      if (offsets.some((value) => Math.abs(value) > mostOffCenter))
        offCenter.push(`${id} ${offsets.map((value) => value.toFixed(1)).join(", ")}`);
    }
  expect(offCenter).toEqual([]);
  expect(measured).toBeGreaterThan(100);
}, 60000);
