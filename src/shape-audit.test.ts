import { expect, test } from "bun:test";
import { gzipSync } from "node:zlib";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { outlineMatch } from "./outline";
import { size } from "./raster";

type Square = { x: number; ink: string };

function paintedRect(x: number, y: number, side: number, rx: number, paint: string) {
  return { kind: "paint", shape: { kind: "rect", x, y, width: side, height: side, rx }, paint };
}

function master({ x, ink }: Square, tile = false) {
  return {
    model: "scene",
    tile,
    palette: ["#ffffff", ink],
    drawing: {
      kind: "group",
      children: [paintedRect(0, 0, 100, tile ? 22 : 0, "0"), paintedRect(x, 30, 40, 0, "1")],
    },
  };
}

async function proof(shapes: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="192" height="192">${shapes}</svg>`;
  const png = await sharp(Buffer.from(svg)).png().toBuffer();
  return "data:image/png;base64," + png.toString("base64");
}

function square({ x, ink }: Square) {
  return `<rect x="${x}" y="30" width="40" height="40" fill="${ink}"/>`;
}

test("one misplaced part raises the far distance while the mean gap stays low", async () => {
  const white = new Uint8Array(size * size * 3).fill(255);
  const withSquare = (rgb: Uint8Array, left: number, top: number, side: number) => {
    const drawn = rgb.slice();
    for (let y = top; y < top + side; y++)
      drawn.fill(0, (y * size + left) * 3, (y * size + left + side) * 3);
    return drawn;
  };
  const body = withSquare(white, 20, 20, 120);

  const { gap, far } = outlineMatch(withSquare(body, 160, 160, 12), {
    rgb: withSquare(body, 160, 146, 12),
  });
  expect(gap!).toBeLessThan(0.75);
  expect(far!).toBeGreaterThan(2);
});

test("a very pale reference is still measured", () => {
  const paleSquare = (left: number) => {
    const rgb = new Uint8Array(size * size * 3).fill(255);
    for (let y = 60; y < 130; y++) rgb.fill(210, (y * size + left) * 3, (y * size + left + 70) * 3);
    return rgb;
  };

  expect(outlineMatch(paleSquare(60), { rgb: paleSquare(60) }).far).toBe(0);
  expect(outlineMatch(paleSquare(60), { rgb: paleSquare(68) }).far!).toBeGreaterThan(2);
});

test("the shape audit ranks outline distance and ignores color and crop framing", async () => {
  const cwd = mkdtempSync(join(tmpdir(), "shape-audit-"));
  try {
    const library = join(cwd, "library");
    const proofs = join(cwd, "proofs");
    mkdirSync(library);
    mkdirSync(proofs);

    const sheet = '<rect width="100" height="100" fill="#ffffff"/>';
    const offsetTile =
      '<rect width="100" height="100" fill="#000000"/><rect x="5" width="100" height="100" rx="22" fill="#ffffff"/>';
    const black = { x: 30, ink: "#000000" };
    const masters = {
      "93-1": master({ x: 30, ink: "#d02020" }),
      "93-2": master({ x: 36, ink: "#000000" }),
      "93-3": master(black, true),
      "93-4": master({ x: 30, ink: "#fafafa" }),
      "93-5": master(black),
      "93-6": master({ x: 36, ink: "#000000" }),
    };
    const blurredSquare = `<filter id="blur"><feGaussianBlur stdDeviation="1.6"/></filter><g filter="url(#blur)">${square(black)}</g>`;
    const references = {
      "93-1": await proof(sheet + square(black)),
      "93-2": await proof(sheet + square(black)),
      "93-3": await proof(offsetTile + square(black)),
      "93-4": await proof(sheet),
      "93-5": await proof(sheet + blurredSquare),
      "93-6": await proof(sheet + blurredSquare),
    };
    writeFileSync(join(library, "93.json.gz"), gzipSync(JSON.stringify(masters)));
    writeFileSync(join(proofs, "93.json.gz"), gzipSync(JSON.stringify(references)));

    const out = join(cwd, "audit.json");
    const result = Bun.spawnSync(
      [process.execPath, join(import.meta.dir, "shape-audit.ts"), "--out", out],
      { cwd, env: { ...process.env, ICONS_LIBRARY: library, ICONS_PROOFS: proofs } },
    );
    expect(result.exitCode, result.stderr.toString()).toBe(0);
    expect(result.stdout.toString()).toContain("too few clear edges to measure: 93-4");

    const rows: { id: string; gap: number | null }[] = JSON.parse(readFileSync(out, "utf8"));
    const gaps = new Map(rows.map((row) => [row.id, row.gap]));
    expect(rows.slice(0, 2).map((row) => row.id)).toEqual(expect.arrayContaining(["93-2", "93-6"]));
    expect(gaps.get("93-2")).toBeGreaterThan(1.5);
    expect(gaps.get("93-6")).toBeGreaterThan(1.5);
    expect(gaps.get("93-5")).toBeLessThan(0.3);
    expect(gaps.get("93-1")).toBeLessThan(0.3);
    expect(gaps.get("93-3")).toBeLessThan(0.3);
    expect(gaps.get("93-4")).toBeNull();
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});
