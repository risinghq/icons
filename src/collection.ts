import { loadIcon } from "./catalog";
import sharp from "sharp";
import { cameraLayers } from "./camera";
import { corner, trace, type Format } from "./trace";
import { compare } from "./compare";
import { renderIcon } from "./svg";
import { artwork, type Layers } from "./layers";

type Crop = [x: number, y: number, width: number, height?: number];
type Sheet = [file: string, mode: Format, crops: Crop[]];

// Coordinates use a 600-unit width, including on the portrait sheets.
function grid(xs: number[], ys: number[], width: number): Crop[] {
  return ys.flatMap((y) => xs.map((x): Crop => [x, y, width]));
}

const sheets: Sheet[] = [
  ["1.jpg", "tile", grid([71, 193.5, 316, 438], [176], 91.5)],
  ["2.jpg", "tile", [[128, 128, 344]]],
  [
    "3.jpg",
    "mono",
    [
      [90, 87, 49],
      [334, 87, 51],
      [92, 184, 46],
      [341, 184, 45],
      [94, 284, 40, 47],
      [336, 287, 56, 48],
    ],
  ],
  ["4.jpg", "tile", [[150, 100, 300]]],
  [
    "4.png",
    "mono",
    [
      [93, 80, 49],
      [292, 81, 46],
      [93, 162, 39],
      [370, 161, 43],
      [92, 234, 44],
      [246, 233, 51, 49],
      [457, 233, 50],
      [92, 312, 45, 50],
      [330, 312, 39, 50],
    ],
  ],
  ["5.png", "tile", [[160, 109, 280]]],
  ["6.jpg", "tile", [[170, 120, 260]]],
  ["7.jpg", "tile", grid([74, 196.5, 319, 441], [128, 246], 85)],
  [
    "8.png",
    "mono",
    [
      [87, 110, 45],
      [290, 110, 47],
      [87, 182, 85, 48],
      [199, 182, 49],
      [386, 182, 44, 48],
      [86, 253, 41],
      [303, 253, 44],
      [89, 318, 63, 49],
      [331, 318, 51],
    ],
  ],
  ["9.png", "mono", grid([92, 245, 404], [141, 231], 120).map(([x, y, w]) => [x, y, w, 48])],
  ["10.jpg", "tile", [[167, 117, 266]]],
  ["11.jpg", "tile", [[167, 101, 266]]],
  ["11-2.png", "mark", [[261, 161, 78]]],
  ["11-4 discarded ideas.jpg", "tile", grid([73, 236.5, 400], [120], 127)],
  ["12.jpg", "tile", [[167, 117, 266]]],
  ["13.jpg", "tile", [[167, 117, 266]]],
  ["14.jpg", "tile", grid([115.5, 250, 385], [143, 275, 407], 100)],
  ["15.png", "tile", [[183, 125, 233]]],
  ["16.jpg", "tile", [[161, 161, 278]]],
  ["17.png", "mark", grid([176, 325], [79, 223], 99)],
];

const lockups: Sheet[] = [
  ["3.jpg", "mono", grid([87, 330], [83, 181, 281], 185).map(([x, y, w]) => [x, y, w, 62])],
  [
    "4.png",
    "mono",
    [
      [92, 79, 170, 54],
      [291, 79, 218, 54],
      [92, 158, 243, 48],
      [368, 158, 141, 48],
      [92, 231, 127, 55],
      [245, 231, 184, 55],
      [92, 311, 194, 54],
      [328, 311, 181, 54],
    ],
  ],
  [
    "8.png",
    "mono",
    [
      [86, 109, 176, 49],
      [287, 109, 229, 49],
      [197, 181, 174, 50],
      [384, 181, 132, 50],
      [86, 252, 193, 46],
      [301, 252, 215, 46],
      [86, 316, 222, 54],
      [329, 316, 187, 54],
    ],
  ],
];

async function crop(source: Buffer, scale: number, [x, y, w, h = w]: Crop) {
  const width = Math.round(w * scale),
    height = Math.round(h * scale);
  const pad = Math.abs(width - height);
  const a = Math.floor(pad / 2),
    b = pad - a;
  return sharp(source)
    .extract({ left: Math.round(x * scale), top: Math.round(y * scale), width, height })
    .extend({
      extendWith: "copy",
      left: w < h ? a : 0,
      right: w < h ? b : 0,
      top: w > h ? a : 0,
      bottom: w > h ? b : 0,
    })
    .png()
    .toBuffer();
}

const recipes: Record<string, string> = {
  "app2-1": "wisp",
  "app7-3": "wisp",
  "app10-1": "fireball",
  "app11-1": "gecko",
  "app12-1": "zap",
  "app14-8": "squid",
  "app17p-1": "eider",
  "app17p-2": "swan",
  "app17p-3": "gull",
  "app17p-4": "goose",
};

const constructed: Record<string, Layers> = { "app1-4": cameraLayers };

async function collect(folder: string) {
  const results = [];
  for (const sheet of [...sheets, ...lockups]) {
    const [file, mode, crops] = sheet;
    const source = Buffer.from(await Bun.file(folder + "/" + file).bytes());
    const scale = (await sharp(source).metadata()).width / 600;
    const prefix =
      (lockups.includes(sheet) ? "logo" : "app") +
      file.split(" ")[0].replace(".jpg", "").replace(".png", "p");

    for (const [index, box] of crops.entries()) {
      const id = prefix + "-" + (index + 1);
      const sample = await crop(source, scale, box);
      const { layers, background } = constructed[id]
        ? { layers: constructed[id], background: await corner(sample) }
        : await trace(sample, mode);
      if (mode === "mono") layers.palette.fill("#ffffff");
      const drawing = renderIcon(id, () => artwork(layers), 1024);
      const { strip, error } = await compare(sample, drawing, background);

      const base = "out/collection/" + id;
      await Bun.write(base + ".json", JSON.stringify(layers));
      await Bun.write(base + ".svg", drawing);
      await Bun.write(base + ".png", strip);

      const recipe = recipes[id];
      const proof = recipe
        ? await compare(sample, (await loadIcon(recipe))(1024), background)
        : undefined;
      if (proof) await Bun.write(base + "-drawn.png", proof.strip);
      results.push({
        id,
        file,
        error: Number(error.toFixed(2)),
        recipe,
        drawn: proof ? Number(proof.error.toFixed(2)) : undefined,
      });
    }
  }

  await Bun.write("out/collection/results.json", JSON.stringify(results, null, 2));
  const rows = results
    .map(
      ({ id, file, error, recipe, drawn }) =>
        `<p>${file} · <a href="${id}.svg">${id}</a> · <a href="${id}.json">Layers</a> · RGB error ${error}</p><img loading="lazy" width="768" height="192" src="${id}.png" alt="${id} comparison">${recipe ? `<p>${recipe} · RGB error ${drawn}</p><img loading="lazy" width="768" height="192" src="${id}-drawn.png" alt="${recipe} drawing">` : ""}`,
    )
    .join("");
  await Bun.write(
    "out/collection/index.html",
    `<!doctype html><meta charset="utf-8"><title>Icon comparisons</title><h1>Reference · Drawing · Overlay · Difference ×4</h1>${rows}`,
  );
  console.log(results.length, "comparisons");
}
if (import.meta.main) await collect(process.argv[2]);
