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
