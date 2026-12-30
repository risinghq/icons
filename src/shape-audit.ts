import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { analyzeInk, centralInkMeasurement, pixels, renderPixels, rgbError } from "./compare";
import type { Drawing } from "./drawing";
import { artwork, sceneLayers, type Layers } from "./layers";
import { sheets } from "./library";
import { proofReference } from "./proof-image";
import { proofSheets } from "./proof-store";
import { renderIcon } from "./svg";

type Entry = { id: string; master: Layers; proof: string };

type AuditRow = {
  id: string;
  ink: string;
  defect: number;
  rgbError: number;
  overlap: number;
  contourMean: number | null;
  contourP90: number | null;
  contourMax: number | null;
  tolerance: number;
  referenceCoverage: number;
  renderCoverage: number;
  referenceParts: number;
  renderParts: number;
};

function opaqueInk(palette: readonly string[], index: string) {
  const ink = palette[Number(index)];
  return /^#[0-9a-f]{6}$/i.test(ink) ? ink.toLowerCase() : undefined;
}

function paintMaterial(paint: Drawing & { kind: "paint" }, palette: readonly string[]) {
  if (typeof paint.paint === "string") return opaqueInk(palette, paint.paint);
  const stops = [...paint.paint.stops].sort((a, b) => a[0] - b[0]);
  const colors = stops.map(([, index]) => opaqueInk(palette, index));
  if (colors.some((ink) => ink === undefined)) return undefined;
  return [...new Set(colors)].join(",");
}

function paintMaterials(node: Drawing, palette: readonly string[], inks = new Set<string>()) {
  if (node.kind === "paint") {
    const ink = paintMaterial(node, palette);
    if (ink) inks.add(ink);
  }

  if (node.kind === "group")
    for (const child of node.children) paintMaterials(child, palette, inks);
  else if (node.kind !== "paint") paintMaterials(node.child, palette, inks);
  return inks;
}

function inkCoverage(analysis: ReturnType<typeof analyzeInk>) {
  return Math.max(analysis.match.before.stats.coverage, analysis.match.after.stats.coverage);
}

function adaptiveInkAnalysis(original: Buffer, rendered: Buffer, ink: string) {
  const tolerances = ink.includes(",") ? [32, 48] : [32, 48, 64];
  const analyses = tolerances.map((tolerance) => ({
    tolerance,
    analysis: analyzeInk(original, rendered, ink, tolerance),
  }));
  let selected = analyses[0];
  for (const candidate of analyses.slice(1)) {
    const before = inkCoverage(selected.analysis);
    const after = inkCoverage(candidate.analysis);
    if (after - before > 0.005 && after / Math.max(before, 0.0001) > 1.35) break;
    selected = candidate;
  }
  return selected;
}

async function auditEntry({ id, master, proof }: Entry) {
  const { reference, background } = await proofReference(proof);
  const original = await pixels(reference, background);
  const rendered = await renderPixels(
    renderIcon(id, () => artwork(master), 1024),
    background,
  );
  const error = rgbError(original, rendered);
  const scene = sceneLayers(master);
  const rows: AuditRow[] = [];

  for (const ink of paintMaterials(scene.drawing, scene.palette)) {
    const selected = adaptiveInkAnalysis(original, rendered, ink);
    const analysis = selected.analysis;
    if (analysis.central === undefined) continue;
    const before = centralInkMeasurement(analysis.referenceMeasured);
    const after = centralInkMeasurement(analysis.renderMeasured);
    if (Math.max(before.coverage, after.coverage) < 0.002) continue;
    const beforeTotal = analysis.match.before.stats.coverage;
    const afterTotal = analysis.match.after.stats.coverage;
    if (
      beforeTotal > 0.2 &&
      afterTotal > 0.2 &&
      before.coverage / beforeTotal < 0.1 &&
      after.coverage / afterTotal < 0.1
    )
      continue;

    const overlap = analysis.central.iou;
    const contourMean = analysis.contour?.mean ?? null;
    const contourRank = contourMean ?? 5;
    rows.push({
      id,
      ink,
      defect: contourRank + 5 * (1 - overlap),
      rgbError: error,
      overlap,
      contourMean,
      contourP90: analysis.contour?.p90 ?? null,
      contourMax: analysis.contour?.max ?? null,
      tolerance: selected.tolerance,
      referenceCoverage: before.coverage,
      renderCoverage: after.coverage,
      referenceParts: before.parts,
      renderParts: after.parts,
    });
  }
  return rows;
}

async function auditEntries(entries: Entry[], workers = 4) {
  const rows: AuditRow[][] = [];
  let next = 0;
  await Promise.all(
    Array.from({ length: workers }, async () => {
      while (next < entries.length) {
        const index = next++;
        rows[index] = await auditEntry(entries[index]);
      }
    }),
  );
  return rows.flat();
}

function option(args: string[], name: string) {
  const index = args.indexOf(name);
  if (index < 0) return undefined;
  const value = args[index + 1];
  if (!value || value.startsWith("--")) throw new Error("Missing value for " + name);
  return value;
}

function percent(value: number) {
  return (value * 100).toFixed(1) + "%";
}

function rowText(row: AuditRow) {
  const contour = row.contourMean === null ? "absent" : row.contourMean.toFixed(1);
  return (
    `${row.defect.toFixed(1)} ${row.id} ${row.ink}` +
    ` · overlap ${percent(row.overlap)} · contour ${contour}` +
    ` · tol ${row.tolerance} · coverage ${percent(row.referenceCoverage)} -> ${percent(row.renderCoverage)}` +
    ` · parts ${row.referenceParts}->${row.renderParts} · RGB ${row.rgbError.toFixed(1)}`
  );
}

async function main() {
  const args = process.argv.slice(2);
  const proofs = new Map<string, string>();
  for await (const sheet of proofSheets())
    for (const [id, proof] of Object.entries(sheet)) proofs.set(id, proof);

  const selected = option(args, "--ids")?.split(",");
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

  const rows = (await auditEntries(entries)).sort((a, b) => b.defect - a.defect);
  const limit = Number(option(args, "--limit") ?? 25);
  if (!Number.isInteger(limit) || limit < 1) throw new Error("--limit must be a positive integer");
  const out = option(args, "--out") ?? "out/shape-audit.json";
  mkdirSync(dirname(out), { recursive: true });
  await Bun.write(out, JSON.stringify(rows, null, 2) + "\n");

  console.log(
    `shape audit: ${rows.length} measurable ink shapes in ${entries.length} drawings; worst first`,
  );
  for (const row of rows.slice(0, limit)) console.log(rowText(row));
  console.log(out);
}

if (import.meta.main) await main();
