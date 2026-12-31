import { expect, test } from "bun:test";
import { outlineMatch } from "./outline";
import { size } from "./raster";

function canvas(fill: number) {
  return new Uint8Array(size * size * 3).fill(fill);
}

function paint(
  rgb: Uint8Array,
  left: number,
  top: number,
  width: number,
  height: number,
  ink: number,
) {
  for (let y = top; y < top + height; y++)
    rgb.fill(ink, (y * size + left) * 3, (y * size + left + width) * 3);
  return rgb;
}

test("the colour score reads flat areas and ignores the edge between them", () => {
  const original = paint(canvas(250), 0, 0, size, size, 250);
  const displaced = paint(canvas(250), 0, 0, size / 2, size, 60);
  paint(original, 0, 0, size / 2 - 20, size, 60);

  const match = outlineMatch(original, { rgb: displaced });
  expect(match.gap!).toBeGreaterThan(1);
  expect(match.color!.mean).toBeLessThan(15);

  expect(outlineMatch(original, { rgb: canvas(130) }).color!.mean).toBeGreaterThan(80);
});

test("a blurred feature counts as a soft edge even when present", () => {
  // One clear seam keeps the audit on the 90-step lane, so the weak square
  // is only visible through the soft measure.
  const frame = (rgb: Uint8Array) => {
    paint(rgb, 0, 0, size / 2, size, 40);
    return paint(rgb, size / 2, 0, size / 2, size, 200);
  };
  const box = {
    left: Math.round(size * 0.65),
    top: Math.round(size * 0.3),
    side: Math.round(size * 0.2),
  };
  const original = paint(frame(canvas(0)), box.left, box.top, box.side, box.side, 150);
  const present = paint(frame(canvas(0)), box.left, box.top, box.side, box.side, 150);
  const absent = frame(canvas(0));

  const missing = outlineMatch(original, { rgb: absent });
  expect(missing.gap!).toBeLessThan(0.5);
  expect(missing.soft!).toBeGreaterThan(1.5);
  expect(outlineMatch(original, { rgb: present }).soft!).toBeLessThan(0.5);
});
