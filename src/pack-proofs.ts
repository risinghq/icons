import sharp from "sharp";
import { gzipSync } from "node:zlib";
import { size } from "./compare";
import { sheets } from "./library";

for await (const sheet of sheets()) {
  const proofs: Record<string, string> = {};
  const ids = Object.keys(sheet);
  for (const id of ids) {
    const folder = /^\d/.test(id) ? "atlas" : "collection";
    const pair = await sharp("out/" + folder + "/" + id + ".png")
      .extract({ left: 0, top: 0, width: size * 2, height: size })
      .webp({ lossless: true })
      .toBuffer();
    proofs[id] = "data:image/webp;base64," + pair.toString("base64");
  }
  const name = ids[0].slice(0, ids[0].lastIndexOf("-"));
  await Bun.write("proofs/" + name + ".json.gz", gzipSync(JSON.stringify(proofs)));
}
