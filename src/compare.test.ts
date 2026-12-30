import { trace } from "./trace";
import { test, expect } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { svg } from "./svg";
import { compare, compareInk, size } from "./compare";

test("the overlay averages two images and the difference amplifies channel errors", async () => {
  const source = await sharp({
    create: { width: size, height: size, channels: 3, background: "#141414" },
  })
    .png()
    .toBuffer();
  const drawing = svg('<rect width="100" height="100" fill="#323232"/>', size);
  const { strip, error } = await compare(source, drawing, "white");
  expect(error).toBe(30);
  const data = await sharp(strip).removeAlpha().raw().toBuffer();
  expect([0, 1, 2, 3].map((index) => data[index * size * 3])).toEqual([20, 50, 35, 120]);
});

test("an ink comparison measures position, size, coverage and overlap", async () => {
  const source = await sharp(
    Buffer.from(
      svg(
        '<rect width="100" height="100" fill="black"/><rect x="25" y="25" width="50" height="50" fill="white"/>',
        size,
      ),
    ),
  )
    .png()
    .toBuffer();
  const drawing = svg(
    '<rect width="100" height="100" fill="black"/><rect x="37.5" y="25" width="50" height="50" fill="white"/>',
    size,
  );
  const proof = await compareInk(source, drawing, "#000000", "#ffffff");
  expect(proof.reference.box).toEqual([48, 48, 96, 96]);
  expect(proof.render.box).toEqual([72, 48, 96, 96]);
  expect(proof.reference.coverage).toBeCloseTo(0.25, 2);
  expect(proof.iou).toBeGreaterThan(0);
  expect(proof.iou).toBeLessThan(1);
  expect((await sharp(proof.strip).metadata()).width).toBe(size * 3);
});

test("a comma-separated ink follows the color path between gradient stops", async () => {
  const source = await sharp(
    Buffer.from(
      svg(
        '<rect width="100" height="100" fill="black"/><rect x="25" y="25" width="50" height="50" fill="#800080"/>',
        size,
      ),
    ),
  )
    .png()
    .toBuffer();
  const empty = svg('<rect width="100" height="100" fill="black"/>', size);
  const gradient = await compareInk(source, empty, "#000000", "#ff0000,#0000ff");
  const endpoint = await compareInk(source, empty, "#000000", "#ff0000");
  expect(gradient.reference.coverage).toBeCloseTo(0.25, 2);
  expect(endpoint.reference.coverage).toBe(0);
});

test("central ink overlap excludes matching shapes that touch the canvas edge", async () => {
  function source(x: number) {
    return sharp(
      Buffer.from(
        svg(
          `<rect width="100" height="100" fill="black"/><rect width="100" height="5" fill="#22ccff"/><rect x="${x}" y="25" width="10" height="10" fill="#22ccff"/>`,
          size,
        ),
      ),
    )
      .png()
      .toBuffer();
  }
  const proof = await compareInk(
    await source(25),
    svg(
      '<rect width="100" height="100" fill="black"/><rect width="100" height="5" fill="#22ccff"/><rect x="35" y="25" width="10" height="10" fill="#22ccff"/>',
      size,
    ),
    "#000000",
    "#22ccff",
  );
  expect(proof.centralIou).toBeLessThan(proof.iou);
});

test("central ink overlap excludes a broad rounded tile backdrop", async () => {
  const source = await sharp(
    Buffer.from(
      svg(
        '<rect width="100" height="100" fill="black"/><rect x="4" y="4" width="92" height="92" rx="20" fill="#22ccff"/>',
        size,
      ),
    ),
  )
    .png()
    .toBuffer();
  const proof = await compareInk(
    source,
    svg(
      '<rect width="100" height="100" fill="black"/><rect x="4" y="4" width="92" height="92" rx="20" fill="#22ccff"/>',
      size,
    ),
    "#000000",
    "#22ccff",
  );
  expect(proof.centralIou).toBeUndefined();
});

test("a new mark can be traced, exported and compared", async () => {
  const cwd = mkdtempSync(join(tmpdir(), "trace-"));
  function run(command: string, ...args: string[]) {
    const result = Bun.spawnSync(
      [process.execPath, join(import.meta.dir, command + ".ts"), ...args],
      { cwd },
    );
    expect(result.exitCode, result.stderr.toString()).toBe(0);
  }

  try {
    const source = svg(
      '<rect width="100" height="100" fill="white"/><circle cx="50" cy="50" r="30" fill="black"/>',
      192,
    );
    await sharp(Buffer.from(source)).png().toFile(join(cwd, "dot.png"));
    run("trace", "dot.png", "mono");
    run("render", "out/trace.svg");
    run("compare", "dot.png", "out/trace.svg");
    const icon = await sharp(join(cwd, "out/imported/icon-16.png")).ensureAlpha().raw().toBuffer();
    const file = join(cwd, "out/trace.json");
    const layers = await Bun.file(file).json();
    layers.palette = layers.palette.map(() => "#e52f60");
    await Bun.write(file, JSON.stringify(layers));
    run("render", "out/trace.json");
    const recolored = await sharp(join(cwd, "out/imported/icon-16.png"))
      .ensureAlpha()
      .raw()
      .toBuffer();
    const center = (8 * 16 + 8) * 4;
    expect([...recolored.subarray(center, center + 4)]).toEqual([229, 47, 96, 255]);
    expect(recolored[3]).toBe(0);
    expect(icon[3]).toBe(0);
    expect(icon[(8 * 16 + 8) * 4 + 3]).toBe(255);
    const proof = await sharp(join(cwd, "out/comparison.png")).metadata();
    expect(proof.width).toBe(size * 4);
  } finally {
    rmSync(cwd, { recursive: true });
  }
});

test("a thin ink stroke survives a mostly empty square", async () => {
  const source = svg(
    '<rect width="100" height="100" fill="white"/><rect x="49" y="20" width="2" height="60" fill="black"/>',
    size,
  );
  const { drawing, background } = await trace(
    await sharp(Buffer.from(source)).png().toBuffer(),
    "mono",
  );
  const { error } = await compare(Buffer.from(source), drawing, background);
  expect(error).toBeLessThan(1);
});
