import { artwork } from "./layers";
import { renderIcon } from "./svg";
import { Resvg } from "@resvg/resvg-js";
import sharp from "sharp";
import { gzipSync } from "node:zlib";
import { size } from "./compare";
import { sheets } from "./library";

async function preview(base: string, svg: string, tile: boolean) {
  const panels = sharp(base + ".png").extract({
    left: 0,
    top: 0,
    width: tile ? size : size * 2,
    height: size,
  });
  if (tile) {
    const render = new Resvg(svg, { fitTo: { mode: "width", value: size } }).render();
    panels
      .ensureAlpha()
      .extend({ right: size, background: "#00000000" })
      .composite([{ input: render.asPng(), left: size, top: 0 }]);
  }
  return panels.webp({ lossless: true }).toBuffer();
}

for await (const sheet of sheets()) {
  const proofs: Record<string, string> = {};
  const ids = Object.keys(sheet);
  for (const id of ids) {
    const folder = /^\d/.test(id) ? "atlas" : "collection";
    const base = "out/" + folder + "/" + id;
    const expected = await Bun.file(base + ".svg").text();
    const actual = renderIcon(id, () => artwork(sheet[id]), 1024);
    if (expected !== actual) throw new Error("Rebuild the comparison and library for " + id);

    const pair = await preview(base, actual, sheet[id].tile);
    proofs[id] = "data:image/webp;base64," + pair.toString("base64");
  }
  const name = ids[0].slice(0, ids[0].lastIndexOf("-"));
  await Bun.write("proofs/" + name + ".json.gz", gzipSync(JSON.stringify(proofs)));
}
