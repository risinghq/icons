import { expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { Resvg } from "@resvg/resvg-js";
import { join } from "node:path";
import { names } from "./catalog";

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

    const sunrise = join(cwd, "out/sunrise");
    const scalable = readFileSync(join(sunrise, "favicon.svg"));
    const scaled = (value: number) =>
      new Resvg(scalable, { fitTo: { mode: "width", value } }).render().asPng();
    expect(scaled(32)).toEqual(readFileSync(join(sunrise, "icon-32.png")));
    expect(scaled(16)).not.toEqual(readFileSync(join(sunrise, "icon-16.png")));

    for (const name of names) {
      const folder = join(cwd, "out", name);
      checkFrames(folder);
      const touch = readFileSync(join(folder, "apple-touch-icon.png"));
      expect(touch.readUInt32BE(16)).toBe(180);
    }
  } finally {
    rmSync(cwd, { recursive: true });
  }
}, 60000);

test("reject unknown app names before loading a module", () => {
  const result = run(import.meta.dir, "../src");
  expect(result.exitCode).toBe(1);
  expect(result.stderr.toString()).toContain("Choose an app");
});
