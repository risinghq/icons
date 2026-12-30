import { gunzipSync } from "node:zlib";
import sharp from "sharp";
import { compare, size } from "./compare";
import { test, expect } from "bun:test";
import { sheets, loadLayers } from "./library";
import { renderIcon } from "./svg";
import { artwork } from "./layers";
import { Resvg } from "@resvg/resvg-js";
import { bird, birds } from "./flock";

test("all reference paths ship with editable colors and visible output", async () => {
  const ids = new Set<string>();
  for await (const sheet of sheets()) {
    for (const [id, layers] of Object.entries(sheet)) {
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
  ["app7-5", 4],
  ["app11-1", 9],
  ["app4p-7", 3],
  ["app17p-4", 2],
] as const)
  test(id + " matches the gallery and preserves source detail", async () => {
    const layers = await loadLayers(id);
    const svg = renderIcon(id, () => artwork(layers), 1024);
    const packed = await Bun.file(
      import.meta.dir + "/../proofs/" + id.split("-")[0] + ".json.gz",
    ).bytes();
    const pair = JSON.parse(gunzipSync(packed).toString())[id];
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
