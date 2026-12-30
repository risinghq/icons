import { gunzipSync, gzipSync } from "node:zlib";
import type { Layers } from "./layers";

export function isDrawingId(id: string) {
  return /^(?:\d+|(?:app|logo)\d+(?:-\d+)?p?)-\d+$/.test(id);
}

function archive(id: string) {
  if (!isDrawingId(id)) throw new Error("Invalid drawing ID");
  return import.meta.dir + "/../library/" + id.slice(0, id.lastIndexOf("-")) + ".json.gz";
}

export async function loadLayers(id: string): Promise<Layers> {
  const packed = await Bun.file(archive(id)).bytes();
  const data = JSON.parse(gunzipSync(packed).toString());
  if (!Object.hasOwn(data, id)) throw new Error("Unknown drawing " + id);
  return data[id];
}

export async function* sheets() {
  for (const file of new Bun.Glob("*.json.gz").scanSync({ cwd: import.meta.dir + "/../library" })) {
    const packed = await Bun.file(import.meta.dir + "/../library/" + file).bytes();
    yield JSON.parse(gunzipSync(packed).toString()) as Record<string, Layers>;
  }
}

async function pack(folder: string) {
  const index: { id: string }[] = await Bun.file(folder + "/results.json").json();
  const groups = new Map<string, Record<string, Layers>>();
  for (const { id } of index) {
    if (!isDrawingId(id)) continue;
    const dest = archive(id);
    const sheet = groups.get(dest) ?? {};
    if (sheet[id]) throw new Error("Duplicate drawing " + id);
    sheet[id] = await Bun.file(folder + "/" + id + ".json").json();
    groups.set(dest, sheet);
  }
  for (const [dest, sheet] of groups)
    await Bun.write(dest, gzipSync(JSON.stringify(sheet), { level: 9 }));
  console.log(groups.size, "sheets packed from", folder);
}
if (import.meta.main) {
  await pack("out/atlas");
  await pack("out/collection");
}
