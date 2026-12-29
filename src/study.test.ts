import { test, expect } from "bun:test";
import { features } from "./detail";
import { design, directions, variations, families, type Family } from "./study";
import { renderIcon } from "./svg";

test("each family renders distinct directions and preserves the selected motif", () => {
  for (const family of Object.keys(families) as Family[]) {
    const sheet = directions(family);
    const drawings = sheet.map((study) => renderIcon(family, design(study), 128));
    expect(new Set(drawings).size).toBe(30);
    const parent = sheet[4];
    const options = variations(parent);
    expect(options[0]).toEqual(parent);
    expect(options.every((option) => option.variant === parent.variant)).toBe(true);
    options[0].colors[0] = "#112233";
    expect(parent.colors[0]).not.toBe("#112233");
  }
});

test("corrections simplify a crowded flower only at small sizes", () => {
  const flower = { ...directions("Flower")[0], count: 10 };
  const corrected = design(flower);
  const original = design({ ...flower, optical: false });
  for (const px of [16, 20, 24])
    expect(renderIcon("flower", corrected, px)).not.toEqual(renderIcon("flower", original, px));
  for (const px of [32, 48, 64])
    expect(renderIcon("flower", corrected, px)).toEqual(renderIcon("flower", original, px));
  expect(() => design({ ...flower, count: 0 })).toThrow("Invalid count");
});

test("a gap can close while the number of marks stays the same", () => {
  const ring = Array.from({ length: 9 }, (_, i) => i !== 4);
  expect(features(ring, 3)).toEqual({ islands: 1, holes: 1 });
  expect(features(ring.fill(true), 3)).toEqual({ islands: 1, holes: 0 });
  expect(features([true, false, true, false, false, false, false, false, false], 3)).toEqual({
    islands: 2,
    holes: 0,
  });
});
