import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import {
  analyzeInk,
  centralInkMeasurement,
  compareMasks,
  distanceToInkSquared,
  dilateMask,
  measureMaskComponents,
  pixels,
  renderPixels,
  rgbError,
  size,
} from "./compare";
import type { Drawing } from "./drawing";
import { artwork, sceneLayers, type Layers } from "./layers";
import { sheets } from "./library";
import { proofReference } from "./proof-image";
import { proofSheets } from "./proof-store";
import type { Scene } from "./scene";
import { renderIcon } from "./svg";

// Four proof pixels is about two canvas units: enough for raster drift,
// but not neighboring materials.
const referenceSearchPixels = 4;

type Entry = { id: string; master: Layers; proof: string };

type AuditRow = {
  id: string;
  ink: string;
  defect: number;
  rgbError: number;
  materialError: number | null;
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

function visibleInk(palette: readonly string[], index: string) {
  const ink = palette[Number(index)];
  const match = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(ink);
  if (!match) return undefined;
  if (match[2] && parseInt(match[2], 16) < 0x80) return undefined;
  return "#" + match[1].toLowerCase();
}

function paintMaterial(paint: Drawing & { kind: "paint" }, palette: readonly string[]) {
  if (typeof paint.paint === "string") return visibleInk(palette, paint.paint);
  const stops = [...paint.paint.stops].sort((a, b) => a[0] - b[0]);
  const colors = stops
    .map(([, index]) => visibleInk(palette, index))
    .filter((ink) => ink !== undefined);
  if (!colors.length) return undefined;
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

function translucentPaint(paint: Drawing & { kind: "paint" }, palette: readonly string[]) {
  const indexes =
    typeof paint.paint === "string" ? [paint.paint] : paint.paint.stops.map(([, index]) => index);
  return indexes.some((index) => {
    const match = /^#[0-9a-f]{6}([0-9a-f]{2})$/i.exec(palette[Number(index)]);
    return match && parseInt(match[1], 16) < 0xff;
  });
}

function translucentMaterials(node: Drawing, palette: readonly string[], inks = new Set<string>()) {
  if (node.kind === "paint") {
    const ink = paintMaterial(node, palette);
    if (ink && translucentPaint(node, palette)) inks.add(ink);
  }

  if (node.kind === "group")
    for (const child of node.children) translucentMaterials(child, palette, inks);
  else if (node.kind !== "paint") translucentMaterials(node.child, palette, inks);
  return inks;
}

function backdropMaterials(node: Drawing, palette: readonly string[]) {
  const backdrop = new Set<string>();
  const foreground = new Set<string>();

  const visit = (part: Drawing) => {
    if (part.kind === "paint") {
      const ink = paintMaterial(part, palette);
      if (ink) {
        const broadRectangle =
          part.shape.kind === "rect" && part.shape.width * part.shape.height >= 5000;
        (broadRectangle ? backdrop : foreground).add(ink);
      }
      return;
    }
    if (part.kind === "group") for (const child of part.children) visit(child);
    else visit(part.child);
  };
  visit(node);
  for (const ink of foreground) backdrop.delete(ink);
  return backdrop;
}

function replaceMaterial(scene: Scene, ink: string) {
  const replacement = "#ff00ff";
  const replaced = structuredClone(scene);
  const index = String(replaced.palette.length);
  replaced.palette.push(replacement);
  let count = 0;

  const visit = (node: Drawing) => {
    if (node.kind === "paint" && paintMaterial(node, scene.palette) === ink) {
      (node as { paint: string }).paint = index;
      count++;
      return;
    }
    if (node.kind === "group") for (const child of node.children) visit(child);
    else if (node.kind !== "paint") visit(node.child);
  };
  visit(replaced.drawing);
  return { scene: replaced, count };
}

function visibleDifferenceMask(before: Buffer, after: Buffer) {
  const mask = new Uint8Array(size * size);
  for (let pixel = 0; pixel < mask.length; pixel++) {
    const at = pixel * 3;
    const difference =
      Math.abs(before[at] - after[at]) +
      Math.abs(before[at + 1] - after[at + 1]) +
      Math.abs(before[at + 2] - after[at + 2]);
    mask[pixel] = difference >= 24 ? 1 : 0;
  }
  return mask;
}

function maskMeasurement(mask: Uint8Array) {
  const parts = measureMaskComponents(mask).components.filter((part) => part.count >= 8);
  return {
    parts: parts.length,
    coverage: parts.reduce((total, part) => total + part.count, 0) / (size * size),
  };
}

function maskedRgbError(original: Buffer, rendered: Buffer, mask: Uint8Array) {
  let total = 0;
  let count = 0;
  for (let pixel = 0; pixel < mask.length; pixel++) {
    if (!mask[pixel]) continue;
    count++;
    for (let channel = 0; channel < 3; channel++)
      total += Math.abs(original[pixel * 3 + channel] - rendered[pixel * 3 + channel]);
  }
  return count ? total / (count * 3) : null;
}

function localizedInkMasks(
  referenceMeasured: ReturnType<typeof measureMaskComponents>,
  renderMeasured: ReturnType<typeof measureMaskComponents>,
) {
  const beforeMask = maskCoverage(referenceMeasured.mask) ? referenceMeasured.mask : undefined;
  const afterMask = maskCoverage(renderMeasured.mask) ? renderMeasured.mask : undefined;
  if (!beforeMask && !afterMask) return undefined;
  const empty = new Uint8Array(size * size);
  const render = afterMask ?? empty;
  let reference = beforeMask ?? empty;

  if (beforeMask && afterMask) {
    const neighborhood = dilateMask(afterMask, referenceSearchPixels);
    reference = new Uint8Array(size * size);
    for (let pixel = 0; pixel < reference.length; pixel++)
      reference[pixel] = beforeMask[pixel] && neighborhood[pixel] ? 1 : 0;
  }

  return { reference, render };
}

type MaterialSpec = { ink: string; tolerance: number };

function assignedInkMasks(data: Buffer, materials: MaterialSpec[]) {
  const masks = new Map(materials.map(({ ink }) => [ink, new Uint8Array(size * size)]));

  for (let pixel = 0; pixel < size * size; pixel++) {
    const at = pixel * 3;
    const point = [data[at], data[at + 1], data[at + 2]];
    let bestInk = "";
    let bestDistance = Infinity;
    let bestTolerance = 0;

    for (const { ink, tolerance } of materials) {
      const distance = distanceToInkSquared(point, ink);
      if (distance >= bestDistance) continue;
      bestInk = ink;
      bestDistance = distance;
      bestTolerance = tolerance;
    }

    if (bestDistance <= bestTolerance * bestTolerance) masks.get(bestInk)![pixel] = 1;
  }

  return masks;
}

function maskCoverage(mask: Uint8Array) {
  let count = 0;
  for (const pixel of mask) count += pixel;
  return count / (size * size);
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

  const materials = [...paintMaterials(scene.drawing, scene.palette)].map((ink) => ({
    ink,
    ...adaptiveInkAnalysis(original, rendered, ink),
  }));
  const materialSpecs = materials.map(({ ink, tolerance }) => ({ ink, tolerance }));
  const referenceMasks = assignedInkMasks(original, materialSpecs);
  const translucent = translucentMaterials(scene.drawing, scene.palette);
  const backdrop = backdropMaterials(scene.drawing, scene.palette);

  for (const { ink, tolerance } of materials) {
    if (translucent.has(ink) || backdrop.has(ink)) continue;
    const replacement = replaceMaterial(scene, ink);
    if (!replacement.count) continue;
    const altered = await renderPixels(
      renderIcon(id, () => artwork(replacement.scene), 1024),
      background,
    );
    const renderMask = visibleDifferenceMask(rendered, altered);
    const referenceMeasured = measureMaskComponents(referenceMasks.get(ink)!);
    const renderMeasured = measureMaskComponents(renderMask);
    const masks = localizedInkMasks(referenceMeasured, renderMeasured);
    if (!masks) continue;
    const before = maskMeasurement(masks.reference);
    const after = maskMeasurement(masks.render);
    if (Math.max(before.coverage, after.coverage) < 0.002) continue;
    const beforeCentral = centralInkMeasurement(referenceMeasured);
    const afterCentral = centralInkMeasurement(renderMeasured);
    const beforeTotal = maskCoverage(referenceMasks.get(ink)!);
    const afterTotal = maskCoverage(renderMask);
    const referenceSupport = before.coverage * size * size;
    const renderSupport = after.coverage * size * size;
    if (referenceSupport < 24 || renderSupport < 24) continue;
    if (
      beforeTotal > 0.2 &&
      afterTotal > 0.2 &&
      beforeCentral.coverage / beforeTotal < 0.1 &&
      afterCentral.coverage / afterTotal < 0.1
    )
      continue;

    const comparison = compareMasks(masks.reference, masks.render);
    const overlap = comparison.iou;
    const contourMean = comparison.contour?.mean ?? null;
    const contourRank = contourMean ?? 5;
    rows.push({
      id,
      ink,
      defect: contourRank + 5 * (1 - overlap),
      rgbError: error,
      materialError: maskedRgbError(original, rendered, masks.render),
      overlap,
      contourMean,
      contourP90: comparison.contour?.p90 ?? null,
      contourMax: comparison.contour?.max ?? null,
      tolerance,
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
  const material = row.materialError === null ? "absent" : row.materialError.toFixed(1);
  return (
    `${row.defect.toFixed(1)} ${row.id} ${row.ink}` +
    ` · overlap ${percent(row.overlap)} · contour ${contour}` +
    ` · tol ${row.tolerance} · coverage ${percent(row.referenceCoverage)} -> ${percent(row.renderCoverage)}` +
    ` · parts ${row.referenceParts}->${row.renderParts} · material RGB ${material} · RGB ${row.rgbError.toFixed(1)}`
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
