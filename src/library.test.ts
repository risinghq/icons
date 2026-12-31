import sharp from "sharp";
import { compare, size } from "./compare";
import { test, expect } from "bun:test";
import { sheets, loadLayers } from "./library";
import { loadProof } from "./proof-store";
import { renderIcon } from "./svg";
import { artwork } from "./layers";
import { Resvg } from "@resvg/resvg-js";
import { bird, birds } from "./flock";

test("all reference paths ship with editable colors and visible output", async () => {
  const ids = new Set<string>();
  for await (const sheet of sheets()) {
    for (const [id, layers] of Object.entries(sheet)) {
      expect("model" in layers && layers.model === "scene", id).toBe(true);
      expect(layers.palette.length, id).toBeGreaterThan(0);
      const svg = renderIcon(id, () => artwork(layers), 24);
      const image = new Resvg(svg).render();
      expect(
        image.pixels.some((value, index) => index % 4 === 3 && value > 128),
        id,
      ).toBe(true);
      ids.add(id);
    }
  }
  expect(ids.size).toBe(355);
  expect(ids.has("app11-4-3")).toBe(true);
  expect(ids.has("logo8p-8")).toBe(true);
  expect((await loadLayers("app11-1")).tile).toBe(true);
}, 30000);

test("bird silhouettes keep identical coverage when reversed", () => {
  for (const name of birds)
    for (const size of [16, 24, 32]) {
      const mask = (ink: string) =>
        new Resvg(renderIcon(name, bird(name), size, ink))
          .render()
          .pixels.filter((_, i) => i % 4 === 3);
      expect(mask("#000")).toEqual(mask("#fff"));
    }
});

for (const [id, limit] of [
  ["10-67", 13],
  ["app1-4", 4.5],
  ["app7-5", 9.5],
  ["app11-1", 9],
  ["app14-7", 10],
  ["app4p-6", 5],
  ["app4p-7", 5],
  ["app4p-8", 4],
  ["app7-1", 7.5],
  ["app8p-2", 8],
  ["app17p-4", 2],
  ["10-3", 18.5],
  ["10-12", 32.5],
  ["10-16", 41],
  ["10-28", 56],
  ["10-35", 55],
  ["10-43", 39.5],
  ["10-47", 54.5],
  ["10-51", 34],
  ["10-56", 33],
  ["10-71", 26.5],
  ["10-75", 34],
  ["10-79", 46],
  ["10-86", 17.5],
  ["10-88", 25.5],
  ["10-98", 25],
  ["10-114", 26],
  ["10-118", 32.5],
  ["12-8", 40.5],
  ["14-1", 28],
  ["14-5", 23],
  ["14-12", 29.5],
  ["14-23", 17.5],
  ["14-33", 24],
  ["14-41", 20],
  ["app7-4", 36.5],
  ["9-5", 18],
  ["9-7", 32.5],
  ["12-6", 17],
  ["12-7", 19],
  ["14-16", 33],
  ["10-119", 19],
  ["logo3-4", 6],
  ["logo4p-3", 5.5],
  ["logo8p-4", 7],
] as const)
  test(id + " matches the gallery and preserves source detail", async () => {
    const layers = await loadLayers(id);
    const svg = renderIcon(id, () => artwork(layers), 1024);
    const pair = await loadProof(id);
    const proof = sharp(Buffer.from(pair.split(",")[1], "base64"));
    const reference = await proof
      .clone()
      .extract({ left: 0, top: 0, width: size, height: size })
      .png()
      .toBuffer();

    const background = await proof
      .clone()
      .extract({ left: 0, top: 0, width: 1, height: 1 })
      .removeAlpha()
      .raw()
      .toBuffer();
    const { strip, error } = await compare(reference, svg, "#" + background.toString("hex"));
    expect(error).toBeLessThan(limit);
    if (layers.tile) {
      const panel = await proof
        .extract({ left: size, top: 0, width: size, height: size })
        .ensureAlpha()
        .raw()
        .toBuffer();
      const rendered = new Resvg(svg, { fitTo: { mode: "width", value: size } }).render();
      expect(panel[3]).toBe(0);
      const expected = await sharp(rendered.asPng()).ensureAlpha().raw().toBuffer();
      expect(
        panel.every((value, i) => {
          if (i % 4 === 3) return value === expected[i];
          const alpha = panel[(i & ~3) + 3];
          return Math.abs(value - expected[i]) * alpha <= 255;
        }),
      ).toBe(true);
      return;
    }
    const panels = await sharp(strip)
      .extract({ left: 0, top: 0, width: 2 * size, height: size })
      .removeAlpha()
      .raw()
      .toBuffer();
    expect(panels.equals(await proof.removeAlpha().raw().toBuffer())).toBe(true);
  });

async function sample(id: string, ink?: string) {
  const layers = await loadLayers(id);
  const palette = ink ? layers.palette.map(() => ink) : layers.palette;
  const svg = renderIcon(id, () => artwork(layers, palette), 100);
  const pixels = new Resvg(svg).render().pixels;
  return (x: number, y: number) => {
    const start = 4 * (100 * y + x);
    return pixels.subarray(start, start + 4).toString("hex");
  };
}

test("changing ink preserves both eye holes and the solid ghost body", async () => {
  const ghost = await sample("app4p-7", "#33ccff");
  expect(ghost(54, 38)).toBe("00000000");
  expect(ghost(66, 38)).toBe("00000000");
  expect(ghost(50, 68)).toBe("33ccffff");
});

test("the goose retains a gray moon, dark neck and open eye", async () => {
  const goose = await sample("app17p-4");
  expect(goose(24, 44)).toBe("ccccccff");
  expect(goose(56, 70)).toBe("000000ff");
  expect(goose(43, 24)).toBe("00000000");
});

test("the shaded ghost has two separate eyes", async () => {
  const ghost = await sample("app7-5");
  const green = (x: number, y = 42) => parseInt(ghost(x, y).slice(2, 4), 16);
  for (const x of [34, 51]) {
    expect(green(42) - green(x)).toBeGreaterThan(80);
    expect(green(x, 47)).toBeGreaterThan(green(x, 37));
  }
  expect(green(50, 78)).toBeGreaterThan(green(50, 65) + 70);
});
