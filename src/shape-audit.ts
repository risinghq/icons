import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { drawingOutline } from "./compare";
import { artwork, type Layers } from "./layers";
import { sheets } from "./library";
import type { OutlineMatch } from "./outline";
import { loadLimits, saveLimits, tightenLimit } from "./outline-limits";
import { proofReference } from "./proof-image";
import { proofSheets } from "./proof-store";
import { renderIcon } from "./svg";

type Entry = { id: string; master: Layers; proof: string };
type AuditRow = { id: string } & Pick<
  OutlineMatch,
  "gap" | "far" | "missing" | "extra" | "soft" | "color"
>;

function option(args: string[], name: string) {
  const index = args.indexOf(name);
  if (index < 0) return undefined;
  const value = args[index + 1];
  if (!value || value.startsWith("--")) throw new Error("Missing value for " + name);
  return value;
}

async function libraryEntries(selected: string[] | undefined) {
  const proofs = new Map<string, string>();
  for await (const sheet of proofSheets())
    for (const [id, proof] of Object.entries(sheet)) proofs.set(id, proof);

  const entries: Entry[] = [];
  for await (const sheet of sheets()) {
    for (const [id, master] of Object.entries(sheet)) {
      if (selected && !selected.includes(id)) continue;
      const proof = proofs.get(id);
      if (!proof) throw new Error("Missing proof for " + id);
      entries.push({ id, master, proof });
    }
  }

  if (selected && entries.length !== selected.length)
    throw new Error("Unknown drawing in " + selected.join(","));
  return entries;
}

async function auditEntry({ id, master, proof }: Entry): Promise<AuditRow> {
  const { reference, background } = await proofReference(proof);
  const svg = renderIcon(id, () => artwork(master), 1024);
  const match = await drawingOutline(reference, svg, background, master.tile);
  const { gap, far, missing, extra, soft, color } = match;
  return { id, gap, far, missing, extra, soft, color };
}

export async function auditLibrary(selected?: string[]) {
  const rows: AuditRow[] = [];
  for (const entry of await libraryEntries(selected)) rows.push(await auditEntry(entry));
  return rows;
}

async function tightenLimits(rows: AuditRow[]) {
  const limits = await loadLimits();
  for (const row of rows) limits[row.id] = tightenLimit(row, limits[row.id]);
  await saveLimits(limits);
}

function rowText({ id, gap, far, missing, extra, soft, color }: AuditRow) {
  const means = `missing ${missing.toFixed(2)} · extra ${extra.toFixed(2)}`;
  const faint = soft === null ? "unmeasured" : soft.toFixed(2);
  const paint = color ? `${color.mean.toFixed(1)}/${color.far.toFixed(1)}` : "unmeasured";
  return `${far!.toFixed(2)} ${id} · gap ${gap!.toFixed(2)} · ${means} · soft ${faint} · colour ${paint}`;
}

async function main() {
  const args = process.argv.slice(2);
  const limit = Number(option(args, "--limit") ?? 25);
  if (!Number.isInteger(limit) || limit < 1) throw new Error("--limit must be a positive integer");
  const out = option(args, "--out") ?? "out/shape-audit.json";
  const rows = await auditLibrary(option(args, "--ids")?.split(","));
  if (args.includes("--tighten")) await tightenLimits(rows);

  const measured = rows
    .filter((row) => row.gap !== null)
    .sort((a, b) => b.far! - a.far! || b.gap! - a.gap! || a.id.localeCompare(b.id));
  const unmeasured = rows.filter((row) => row.gap === null);

  mkdirSync(dirname(out), { recursive: true });
  await Bun.write(out, JSON.stringify([...measured, ...unmeasured], null, 2) + "\n");

  console.log(
    `shape audit: distance that holds 95% of each outline, in canvas units, ${measured.length} drawings, worst first`,
  );
  for (const row of measured.slice(0, limit)) console.log(rowText(row));
  if (unmeasured.length)
    console.log("too few clear edges to measure: " + unmeasured.map((row) => row.id).join(", "));
  console.log(out);
}

if (import.meta.main) await main();
