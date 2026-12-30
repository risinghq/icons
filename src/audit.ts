import { Resvg } from "@resvg/resvg-js";
import { size } from "./compare";
import { artwork } from "./layers";
import { renderIcon } from "./svg";
import { positions as sheets } from "./sheets";
import { sourceFor } from "./sources";

function pixels(svg: string) {
  return new Resvg(svg, { fitTo: { mode: "width", value: size } }).render().pixels;
}

async function check(id: string) {
  const base = "out/atlas/" + id;
  const exported = await Bun.file(base + ".svg").text();
  const parts = artwork(await Bun.file(base + ".json").json());
  const drawing = renderIcon(id, () => parts, 1024);
  const before = pixels(exported);
  const after = pixels(drawing);
  if (!before.equals(after)) throw new Error("Layer pixels changed for " + id);
}

const entries: { id: string; source?: string }[] = await Bun.file("out/atlas/results.json").json();
const positions = entries.filter((entry) => /^\d+-\d+$/.test(entry.id));
const ids = new Set(positions.map((entry) => entry.id));
if (ids.size !== sheets.length || ids.size !== positions.length)
  throw new Error("Missing or duplicate reference positions");
const counts = new Map<number, number>();
for (const sheet of sheets) {
  const number = (counts.get(sheet) ?? 0) + 1;
  counts.set(sheet, number);
  if (!ids.has(sheet + "-" + number)) throw new Error("Missing position " + sheet + "-" + number);
}
let shared = 0;
for (const { id, source } of positions) {
  if (!source || !ids.has(source) || sourceFor(id) !== source || sourceFor(source) !== source)
    throw new Error("Invalid source for " + id);
  await check(id);
  if (source !== id) shared++;
}
console.log(ids.size, "layer renders match their SVGs,", shared, "linked to larger sources");
