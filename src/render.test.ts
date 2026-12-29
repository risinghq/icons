import { expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

function run(cwd: string, ...args: string[]) {
  return Bun.spawnSync([process.execPath, join(import.meta.dir, "render.ts"), ...args], { cwd });
}

function checkFrames(folder: string) {
  const ico = readFileSync(join(folder, "favicon.ico"));
  expect(ico.subarray(0, 6)).toEqual(Buffer.from([0, 0, 1, 0, 3, 0]));

  for (const [index, size] of [16, 32, 48].entries()) {
    const entry = 6 + index * 16;
    expect(ico[entry]).toBe(size);
    expect(ico[entry + 1]).toBe(size);
    const length = ico.readUInt32LE(entry + 8);
    const offset = ico.readUInt32LE(entry + 12);
    const png = readFileSync(join(folder, `icon-${size}.png`));
    expect(png.readUInt32BE(16)).toBe(size);
    expect(png.readUInt32BE(20)).toBe(size);
    expect(ico.subarray(offset, offset + length)).toEqual(png);
  }
}

test("render writes the gallery and embeds each favicon at native size", () => {
  const cwd = mkdtempSync(join(tmpdir(), "icons-"));
  try {
    const result = run(cwd);
    expect(result.exitCode, result.stderr.toString()).toBe(0);
    const preview = readFileSync(join(cwd, "out/preview.png"));
    expect(preview.readUInt32BE(16)).toBe(720);

    for (const name of [
      "bee",
      "bird",
      "bloom",
      "mist",
      "pond",
      "spark",
      "stamp",
      "star",
      "stride",
    ]) {
      const folder = join(cwd, "out", name);
      checkFrames(folder);
      const touch = readFileSync(join(folder, "apple-touch-icon.png"));
      expect(touch.readUInt32BE(16)).toBe(180);
    }
  } finally {
    rmSync(cwd, { recursive: true });
  }
}, 30000);

test("reject unknown app names before loading a module", () => {
  const result = run(import.meta.dir, "../src");
  expect(result.exitCode).toBe(1);
  expect(result.stderr.toString()).toContain("Choose an app");
});
