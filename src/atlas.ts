import { writeProofs, draw } from "./proof";
import { compare } from "./compare";
import { crops } from "./sheets";
import { trace } from "./trace";

const folder = process.argv[2];
const entries = await writeProofs(folder);
for (const name of ["bloom", "spark", "mist"]) {
  await Bun.write("out/atlas/" + name + ".svg", await draw(name));
}

for await (const { id, sheet, source, format } of crops(folder)) {
  const { drawing, background } = await trace(source, format);
  const { strip, error } = await compare(source, drawing, background);
  const name = "out/atlas/" + id;
  await Bun.write(name + ".svg", drawing);
  await Bun.write(name + ".png", strip);
  entries.push({ id, group: String(sheet), error: Number(error.toFixed(2)) });
}

await Bun.write("out/atlas/results.json", JSON.stringify(entries, null, 2));
const template = await Bun.file(import.meta.dir + "/review.html").text();
await Bun.write("out/atlas/review.css", Bun.file(import.meta.dir + "/review.css"));
await Bun.write(
  "out/atlas/index.html",
  template.replace(/\/\* results \*\/\s*\[\]/, JSON.stringify(entries)),
);
console.log(entries.length, "comparisons in out/atlas/index.html");
