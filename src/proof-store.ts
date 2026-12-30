import { gunzipSync, gzipSync } from "node:zlib";
import { isDrawingId } from "./library";

function root() {
  return process.env.ICONS_PROOFS ?? import.meta.dir + "/../proofs";
}

function archive(id: string) {
  if (!isDrawingId(id)) throw new Error("Invalid drawing ID");
  return root() + "/" + id.slice(0, id.lastIndexOf("-")) + ".json.gz";
}

async function readSheet(id: string) {
  const packed = await Bun.file(archive(id)).bytes();
  const data = JSON.parse(gunzipSync(packed).toString()) as Record<string, string>;
  if (!Object.hasOwn(data, id)) throw new Error("Unknown proof " + id);
  return data;
}

export async function loadProof(id: string) {
  return (await readSheet(id))[id];
}

export async function saveProof(id: string, proof: string) {
  const file = archive(id);
  const data = await readSheet(id);
  data[id] = proof;
  await Bun.write(file, gzipSync(JSON.stringify(data), { level: 9 }));
}

export async function saveProofSheet(name: string, proofs: Record<string, string>) {
  await Bun.write(root() + "/" + name + ".json.gz", gzipSync(JSON.stringify(proofs)));
}

export async function* proofSheets() {
  for (const file of new Bun.Glob("*.json.gz").scanSync({ cwd: root() })) {
    const packed = await Bun.file(root() + "/" + file).bytes();
    yield JSON.parse(gunzipSync(packed).toString()) as Record<string, string>;
  }
}
