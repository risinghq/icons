import { gunzipSync, gzipSync } from "node:zlib";
import type { Layers } from "./layers";

export function isDrawingId(id: string) {
  return /^(?:\d+|(?:app|logo)\d+(?:-\d+)?p?)-\d+$/.test(id);
}

function root() {
  return process.env.ICONS_LIBRARY ?? import.meta.dir + "/../library";
}

export function outlineLimitsFile() {
  return root() + "/outline-limits.json";
}

function archive(id: string) {
  if (!isDrawingId(id)) throw new Error("Invalid drawing ID");
  return root() + "/" + id.slice(0, id.lastIndexOf("-")) + ".json.gz";
}

export async function findLayers(id: string): Promise<Layers | undefined> {
  const file = Bun.file(archive(id));
  if (!(await file.exists())) return undefined;
  const data = JSON.parse(gunzipSync(await file.bytes()).toString());
  return data[id];
}

export async function loadLayers(id: string): Promise<Layers> {
  const layers = await findLayers(id);
  if (!layers) throw new Error("Unknown drawing " + id);
  return layers;
}

export async function saveLayers(id: string, layers: Layers) {
  const file = archive(id);
  const packed = await Bun.file(file).bytes();
  const data = JSON.parse(gunzipSync(packed).toString());
  if (!Object.hasOwn(data, id)) throw new Error("Unknown drawing " + id);
  data[id] = layers;
  await Bun.write(file, gzipSync(JSON.stringify(data), { level: 9 }));
}

export async function* sheets() {
  for (const file of new Bun.Glob("*.json.gz").scanSync({ cwd: root() })) {
    const packed = await Bun.file(root() + "/" + file).bytes();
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
