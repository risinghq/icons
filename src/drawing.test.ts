import { expect, test } from "bun:test";
import { Resvg } from "@resvg/resvg-js";
import {
  cutout,
  ellipse,
  fill,
  glow,
  group,
  icon,
  linear,
  move,
  rect,
  repeat,
  shadow,
  soften,
  taper,
} from "./drawing";
import { renderIcon } from "./svg";

function sample(source: string) {
  const { pixels, width } = new Resvg(source).render();
  return (x: number, y: number) => {
    const start = (y * width + x) * 4;
    return Array.from(pixels.subarray(start, start + 4));
  };
}

test("repeated motifs share their own lighting and render deterministically", () => {
  const warm = shadow(fill(rect(10, 12, 20, 20), linear("#ff0000", "#ff8800")), { dy: 6, blur: 1 });
  const cool = shadow(fill(rect(60, 12, 20, 20), linear("#0000ff", "#0088ff")), {
    dy: -6,
    blur: 1,
  });
  const pair = icon(() => repeat(2, group(warm, cool)));
  const source = renderIcon("pair", pair, 100);
  expect(renderIcon("pair", pair, 100)).toBe(source);

  const pixel = sample(source);
  expect(pixel(20, 20)[0]).toBe(255);
  expect(pixel(70, 20)[2]).toBe(255);
  expect(pixel(80, 80)[0]).toBe(255);
  expect(pixel(30, 80)[2]).toBe(255);
  expect(pixel(20, 35)[3]).toBeGreaterThan(40);
  expect(pixel(70, 35)[3]).toBe(0);
  expect(pixel(70, 9)[3]).toBeGreaterThan(40);
  expect(pixel(20, 9)[3]).toBe(0);
});

test("a transformed cutout removes alpha on both layers", () => {
  const mark = group(fill(rect(0, 0, 60, 60), "red"), fill(rect(10, 10, 40, 40), "blue"));
  const ring = cutout(mark, ellipse(30, 30, 10));
  const pixel = sample(
    renderIcon("ring", () => move(ring, { pivot: [30, 30], angle: 90, x: 25 }), 100),
  );
  expect(pixel(55, 30)[3]).toBe(0);
  expect(pixel(70, 30)).toEqual([0, 0, 255, 255]);
  expect(pixel(80, 30)).toEqual([255, 0, 0, 255]);
});

test("a taper narrows along its centerline and rounds both ends", () => {
  const wedge = fill(taper([20, 50, 24], [50, 50, 14], [80, 50, 4]), "red");
  const pixel = sample(renderIcon("wedge", () => wedge, 100));
  const height = (x: number) =>
    Array.from({ length: 100 }, (_, y) => pixel(x, y)[3]).filter((alpha) => alpha > 127).length;

  expect(height(20)).toBeWithin(23, 26);
  expect(height(50)).toBeWithin(13, 16);
  expect(height(80)).toBeWithin(3, 6);
  expect(pixel(10, 50)[3]).toBe(255);
  expect(pixel(9, 39)[3]).toBe(0);
  expect(pixel(84, 50)[3]).toBe(0);
  expect(() => renderIcon("bad", () => fill(taper([0, 0, 4], [9, 9, -1]), "red"), 32)).toThrow(
    "taper width must not be negative",
  );
});

test("a softened bar fades out instead of being cut off", () => {
  const bar = soften(fill(rect(20, 44, 60, 12), "red"), 3);
  const pixel = sample(renderIcon("bar", () => bar, 100));
  const alpha = [50, 55, 58, 60].map((y) => pixel(50, y)[3]);
  expect(alpha).toEqual(alpha.toSorted((a, b) => b - a));
  expect(alpha[3]).toBeGreaterThan(0);
});

test("invalid recipe values identify the drawing and property", () => {
  const dot = ellipse(20, 20, 10);
  expect(() => renderIcon("petals", () => repeat(0, fill(dot, "red")), 32)).toThrow(
    /petals.*repeat count/,
  );
  expect(() => renderIcon("sun", () => fill(ellipse(NaN, 0, 4), "red"), 32)).toThrow(
    /sun.*ellipse.cx/,
  );
  expect(() =>
    renderIcon("sky", () => fill(dot, glow([0, 0], 1, [0.9, "red"], [0.2, "blue"])), 32),
  ).toThrow(/sky.*gradient stop/);
});

test("a shared mask covers negative coordinates at different scales", () => {
  const ring = cutout(fill(ellipse(-300, 0, 80), "red"), ellipse(-300, 0, 30));
  const pair = icon(() =>
    group(
      move(ring, { pivot: [0, 0], scale: 0.2, x: 80, y: 50 }),
      move(ring, { pivot: [0, 0], scale: 0.25, x: 145, y: 50 }),
    ),
  );
  const pixel = sample(renderIcon("rings", pair, 100));
  for (const x of [20, 70]) {
    expect(pixel(x, 50)[3]).toBe(0);
    expect(pixel(x - 12, 50)[3]).toBe(255);
    expect(pixel(x + 12, 50)[3]).toBe(255);
  }
});
