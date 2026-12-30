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
