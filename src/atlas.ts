import { study } from "./references";
import { sourceFor } from "./sources";
import { writeProofs } from "./proof";
import { compare } from "./compare";
import { crops } from "./sheets";

import { names, loadIcon } from "./catalog";

const folder = process.argv[2];
const entries = await writeProofs(folder);
const originals = names.filter((name) => !entries.some((entry) => entry.id === name));
for (const name of originals) {
  await Bun.write("out/atlas/" + name + ".svg", (await loadIcon(name))(1024));
}

for await (const { id, sheet, source, format } of crops(folder)) {
  const { drawing, background, layers } = await study(source, format, id);
  const { strip, error } = await compare(source, drawing, background);
  const name = "out/atlas/" + id;
  await Bun.write(name + ".json", JSON.stringify(layers, null, 2));
  await Bun.write(name + ".svg", drawing);
  await Bun.write(name + ".png", strip);
  entries.push({
    id,
    source: sourceFor(id),
    group: String(sheet),
    error: Number(error.toFixed(2)),
  });
}

await Bun.write("out/atlas/results.json", JSON.stringify(entries, null, 2));
// Local file links can navigate instead of downloading in Chromium.
const downloads: Record<string, string> = {};
for (const id of [...originals, ...entries.map((entry) => entry.id)]) {
  if (/^\d+-\d+$/.test(id))
    downloads[id + ".json"] = await Bun.file("out/atlas/" + id + ".json").text();
  downloads[id + ".svg"] = await Bun.file("out/atlas/" + id + ".svg").text();
}
await Bun.write("out/atlas/downloads.js", "const drawings = " + JSON.stringify(downloads) + ";");

const template = await Bun.file(import.meta.dir + "/review.html").text();
await Bun.write("out/atlas/review.css", Bun.file(import.meta.dir + "/review.css"));
await Bun.write(
  "out/atlas/index.html",
  template
    .replace(/\/\* originals \*\/\s*\[\]/, () =>
      JSON.stringify(originals).replaceAll("<", "\\u003c"),
    )
    .replace(/\/\* results \*\/\s*\[\]/, JSON.stringify(entries)),
);
console.log(entries.length, "comparisons in out/atlas/index.html");
