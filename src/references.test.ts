import { expect, test } from "bun:test";
import { gzipSync } from "node:zlib";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";

test("study uses a packed master and converts a bootstrap to a scene", async () => {
  const cwd = mkdtempSync(join(tmpdir(), "icon-master-"));
  try {
    const library = join(cwd, "library");
    mkdirSync(library);
    const master = {
      model: "scene",
      tile: true,
      palette: ["#123456"],
      drawing: {
        kind: "paint",
        shape: { kind: "rect", x: 0, y: 0, width: 100, height: 100, rx: 0 },
        paint: "0",
      },
    };
    writeFileSync(join(library, "app11.json.gz"), gzipSync(JSON.stringify({ "app11-1": master })));
    const source = await sharp({
      create: { width: 3, height: 3, channels: 3, background: "#ffffff" },
    })
      .png()
      .toBuffer();
    const sourceFile = join(cwd, "source.png");
    writeFileSync(sourceFile, source);
    const script = join(cwd, "check.ts");
    writeFileSync(
      script,
      `const { study } = await import(${JSON.stringify(join(import.meta.dir, "references.ts"))});
const source = Buffer.from(await Bun.file(process.argv[2]).arrayBuffer());
const result = await study(source, "tile", "app11-1");
console.log(JSON.stringify(result.layers));
`,
    );

    const result = Bun.spawnSync([process.execPath, script, sourceFile], {
      cwd,
      env: { ...process.env, ICONS_LIBRARY: library },
    });
    expect(result.exitCode, result.stderr.toString()).toBe(0);
    expect(JSON.parse(result.stdout.toString())).toEqual(master);

    const empty = join(cwd, "empty-library");
    mkdirSync(empty);
    const bootstrapped = Bun.spawnSync([process.execPath, script, sourceFile], {
      cwd,
      env: { ...process.env, ICONS_LIBRARY: empty },
    });
    expect(bootstrapped.exitCode, bootstrapped.stderr.toString()).toBe(0);
    const generated = JSON.parse(bootstrapped.stdout.toString());
    expect(generated.model).toBe("scene");
    expect(generated.palette.slice(0, 3)).toEqual(["#05a901", "#0d7400", "#00590099"]);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});
