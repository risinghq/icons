import { expect, test } from "bun:test";
import { gzipSync } from "node:zlib";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";

test("shape-audit ranks a local material contour mismatch through its CLI", async () => {
  const cwd = mkdtempSync(join(tmpdir(), "shape-audit-"));
  try {
    const library = join(cwd, "library");
    const proofs = join(cwd, "proofs");
    mkdirSync(library);
    mkdirSync(proofs);
    const master = {
      model: "scene",
      tile: false,
      palette: ["#000000", "#ffffff", "#ffd2cc"],
      drawing: {
        kind: "group",
        children: [
          {
            kind: "paint",
            shape: { kind: "rect", x: 0, y: 0, width: 100, height: 100, rx: 0 },
            paint: "0",
          },
          {
            kind: "paint",
            shape: { kind: "rect", x: 30, y: 30, width: 40, height: 40, rx: 0 },
            paint: {
              kind: "linear",
              stops: [
                [0, "1"],
                [1, "2"],
              ],
            },
          },
        ],
      },
    };
    writeFileSync(join(library, "93.json.gz"), gzipSync(JSON.stringify({ "93-1": master })));
    const reference = await sharp(
      Buffer.from(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="192" height="192"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#ffd2cc"/></linearGradient></defs><rect width="100" height="100" fill="#000000"/><rect x="35" y="30" width="40" height="40" fill="url(#g)"/><rect x="4" y="78" width="20" height="15" fill="url(#g)"/></svg>',
      ),
    )
      .png()
      .toBuffer();
    writeFileSync(
      join(proofs, "93.json.gz"),
      gzipSync(JSON.stringify({ "93-1": "data:image/png;base64," + reference.toString("base64") })),
    );

    const out = join(cwd, "audit.json");
    const result = Bun.spawnSync(
      [process.execPath, join(import.meta.dir, "shape-audit.ts"), "--ids", "93-1", "--out", out],
      {
        cwd,
        env: { ...process.env, ICONS_LIBRARY: library, ICONS_PROOFS: proofs },
      },
    );
    expect(result.exitCode, result.stderr.toString()).toBe(0);
    expect(result.stdout.toString()).toContain("93-1 #ffffff,#ffd2cc");
    const rows = JSON.parse(readFileSync(out, "utf8"));
    expect(rows).toHaveLength(1);
    expect(rows[0].overlap).toBeLessThan(0.9);
    expect(rows[0].referenceCoverage).toBeLessThan(0.18);
    expect(typeof rows[0].materialError).toBe("number");
    expect(rows[0].contourMean).toBeGreaterThan(1);
    expect(rows[0].tolerance).toBeGreaterThanOrEqual(32);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});

test("shape-audit assigns reference pixels to their nearest scene material", async () => {
  const cwd = mkdtempSync(join(tmpdir(), "shape-audit-ownership-"));
  try {
    const library = join(cwd, "library");
    const proofs = join(cwd, "proofs");
    mkdirSync(library);
    mkdirSync(proofs);
    const corner = (x: number, y: number) => ({
      kind: "paint",
      shape: { kind: "rect", x, y, width: 10, height: 10, rx: 1 },
      paint: "1",
    });
    const master = {
      model: "scene",
      tile: false,
      palette: ["#100e16", "#eaf7ff", "#c0efff", "#0665ff", "#ff000080"],
      drawing: {
        kind: "group",
        children: [
          {
            kind: "paint",
            shape: { kind: "rect", x: 0, y: 0, width: 100, height: 100, rx: 0 },
            paint: "0",
          },
          corner(8, 8),
          corner(82, 8),
          corner(8, 82),
          corner(82, 82),
          {
            kind: "paint",
            shape: { kind: "rect", x: 35, y: 35, width: 30, height: 30, rx: 4 },
            paint: {
              kind: "linear",
              stops: [
                [0, "2"],
                [1, "3"],
              ],
            },
          },
          {
            kind: "paint",
            shape: { kind: "rect", x: 45, y: 5, width: 10, height: 10, rx: 1 },
            paint: "4",
          },
        ],
      },
    };
    writeFileSync(join(library, "92.json.gz"), gzipSync(JSON.stringify({ "92-1": master })));
    const reference = await sharp(
      Buffer.from(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="192" height="192"><rect width="100" height="100" fill="#100e16"/><rect x="8" y="8" width="10" height="10" rx="1" fill="#eaf7ff"/><rect x="82" y="8" width="10" height="10" rx="1" fill="#eaf7ff"/><rect x="8" y="82" width="10" height="10" rx="1" fill="#eaf7ff"/><rect x="82" y="82" width="10" height="10" rx="1" fill="#eaf7ff"/><rect x="35" y="35" width="30" height="30" rx="4" fill="#d2f3ff"/><rect x="45" y="5" width="10" height="10" rx="1" fill="#ff0000" opacity="0.5"/></svg>',
      ),
    )
      .png()
      .toBuffer();
    writeFileSync(
      join(proofs, "92.json.gz"),
      gzipSync(JSON.stringify({ "92-1": "data:image/png;base64," + reference.toString("base64") })),
    );

    const out = join(cwd, "audit.json");
    const result = Bun.spawnSync(
      [process.execPath, join(import.meta.dir, "shape-audit.ts"), "--ids", "92-1", "--out", out],
      {
        cwd,
        env: { ...process.env, ICONS_LIBRARY: library, ICONS_PROOFS: proofs },
      },
    );
    expect(result.exitCode, result.stderr.toString()).toBe(0);
    const rows = JSON.parse(readFileSync(out, "utf8"));
    const white = rows.find((row: { ink: string }) => row.ink === "#eaf7ff");
    expect(white).toBeDefined();
    expect(white.overlap).toBeGreaterThan(0.75);
    expect(white.contourMean).toBeLessThan(1);
    expect(rows.find((row: { ink: string }) => row.ink === "#100e16")).toBeUndefined();
    expect(rows.find((row: { ink: string }) => row.ink === "#ff0000")).toBeUndefined();
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});
