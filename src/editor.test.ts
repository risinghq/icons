import { expect, test } from "bun:test";
import { gunzipSync, gzipSync } from "node:zlib";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { Resvg } from "@resvg/resvg-js";
import { size } from "./compare";
import { artwork } from "./layers";
import type { Model } from "./models";
import { renderIcon } from "./svg";

type JsonNode = {
  id?: string;
  child?: JsonNode;
  children?: JsonNode[];
  transform?: Record<string, unknown>;
};

function findNode(node: JsonNode, id: string): JsonNode | undefined {
  if (node.id === id) return node;
  for (const child of node.children ?? (node.child ? [node.child] : [])) {
    const found = findNode(child, id);
    if (found) return found;
  }
}

function run(cwd: string, env: Record<string, string>, ...args: string[]) {
  return Bun.spawnSync([process.execPath, join(import.meta.dir, "editor.ts"), ...args], {
    cwd,
    env: { ...process.env, ...env },
  });
}

test("an agent can inspect, edit, compare, undo and publish a scene master", async () => {
  const cwd = mkdtempSync(join(tmpdir(), "icon-editor-"));
  try {
    const library = join(cwd, "library");
    const proofs = join(cwd, "proofs");
    mkdirSync(library);
    mkdirSync(proofs);
    const master = {
      model: "scene",
      tile: false,
      palette: ["#000000"],
      drawing: {
        kind: "group",
        children: [
          {
            kind: "paint",
            shape: { kind: "rect", x: 10, y: 10, width: 80, height: 80, rx: 0 },
            paint: "0",
          },
        ],
      },
    };
    writeFileSync(join(library, "99.json.gz"), gzipSync(JSON.stringify({ "99-1": master })));
    const reference = await sharp({
      create: { width: size, height: size, channels: 3, background: "#dd0000" },
    })
      .png()
      .toBuffer();
    const proof = "data:image/png;base64," + reference.toString("base64");
    writeFileSync(join(proofs, "99.json.gz"), gzipSync(JSON.stringify({ "99-1": proof })));

    const env = { ICONS_LIBRARY: library, ICONS_PROOFS: proofs };
    const file = join(cwd, "scene.json");
    const open = run(cwd, env, "open", "99-1", file);
    expect(open.exitCode, open.stderr.toString()).toBe(0);
    expect(open.stdout.toString()).toContain("addressable nodes");
    expect(run(cwd, env, "open", "99-1", file).exitCode).toBe(1);
    const reopened = run(cwd, env, "open", "99-1", "--replace");
    expect(reopened.exitCode, reopened.stderr.toString()).toBe(0);
    expect(await Bun.file(join(cwd, "out/editor/99-1.json")).exists()).toBe(true);

    const inspection = run(cwd, env, "inspect", file);
    expect(inspection.exitCode, inspection.stderr.toString()).toBe(0);
    expect(inspection.stdout.toString()).toContain("palette 0 #000000");
    expect(inspection.stdout.toString()).toContain("n2");
    expect(inspection.stdout.toString()).toContain("rect x=10");

    for (const args of [
      ["set", file, "n2", "shape.x", "20"],
      ["palette", file, "0", "#111111"],
      ["set", file, "n2", "paint", "#2cf"],
      [
        "add",
        file,
        "n1",
        '{"kind":"paint","shape":{"kind":"ellipse","cx":50,"cy":50,"rx":20,"ry":20},"paint":"#ff00aa"}',
      ],
      ["reorder", file, "n3", "0"],
      ["reorder", file, "n3", "1"],
      ["remove", file, "n3"],
    ]) {
      const result = run(cwd, env, ...args);
      expect(result.exitCode, result.stderr.toString()).toBe(0);
    }

    const invalid = run(cwd, env, "set", file, "n2", "paint", "not-a-color");
    expect(invalid.exitCode).toBe(1);
    expect(invalid.stderr.toString()).toContain("not-a-color");

    const undo = run(cwd, env, "undo", file);
    expect(undo.exitCode, undo.stderr.toString()).toBe(0);
    const edited = JSON.parse(readFileSync(file, "utf8"));
    expect(edited.palette[0]).toBe("#111111");
    expect(edited.palette[1]).toBe("#22ccff");
    expect(edited.palette[2]).toBe("#ff00aa");
    expect(edited.drawing.children[0].paint).toBe("1");
    expect(edited.drawing.children[1].paint).toBe("2");
    expect(edited.drawing.children[0].shape.x).toBe(20);
    expect(edited.drawing.children).toHaveLength(2);

    const nested =
      '{"kind":"group","children":[{"kind":"move","transform":{},"child":{"kind":"paint","shape":{"kind":"ellipse","cx":70,"cy":70,"rx":5,"ry":5},"paint":"#00ff00"}}]}';
    const addedNested = run(cwd, env, "add", file, "n1", nested);
    expect(addedNested.exitCode, addedNested.stderr.toString()).toBe(0);
    const withNested = JSON.parse(readFileSync(file, "utf8"));
    const group = withNested.drawing.children.at(-1);
    const leaf = group.children[0].child;
    const removedLeaf = run(cwd, env, "remove", file, leaf.id);
    expect(removedLeaf.exitCode, removedLeaf.stderr.toString()).toBe(0);
    const pruned = JSON.parse(readFileSync(file, "utf8"));
    expect(findNode(pruned.drawing, group.id)).toBeUndefined();
    expect(pruned.drawing.children).toHaveLength(2);

    const rendered = run(cwd, env, "render", file, "--size", "96");
    expect(rendered.exitCode, rendered.stderr.toString()).toBe(0);
    expect(readFileSync(file.replace(/\.json$/, ".png")).readUInt32BE(16)).toBe(96);
    const compared = run(cwd, env, "compare", "99-1", file);
    expect(compared.exitCode, compared.stderr.toString()).toBe(0);
    expect(compared.stdout.toString()).toContain("Mean absolute RGB error");

    const published = run(cwd, env, "publish", file, "99-1");
    expect(published.exitCode, published.stderr.toString()).toBe(0);
    const packed = JSON.parse(gunzipSync(readFileSync(join(library, "99.json.gz"))).toString())[
      "99-1"
    ];
    expect(packed.palette[0]).toBe("#111111");
    expect(packed.drawing.id).toBe("n1");
    expect(packed.drawing.children).toHaveLength(2);
    const packedProof = JSON.parse(gunzipSync(readFileSync(join(proofs, "99.json.gz"))).toString())[
      "99-1"
    ];
    expect(packedProof).toStartWith("data:image/webp;base64,");
    const proofImage = sharp(Buffer.from(packedProof.split(",")[1], "base64"));
    const updated = await proofImage.metadata();
    expect(updated.width).toBe(size * 2);
    const pixels = await proofImage.ensureAlpha().raw().toBuffer();
    expect([...pixels.subarray(size * 4, size * 4 + 4)]).toEqual([221, 0, 0, 255]);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});

test("opening a recipe master preserves its rendered pixels exactly", async () => {
  const cwd = mkdtempSync(join(tmpdir(), "icon-editor-recipe-"));
  try {
    const library = join(cwd, "library");
    const proofs = join(cwd, "proofs");
    mkdirSync(library);
    mkdirSync(proofs);
    const recipe: Model = {
      model: "recipe",
      tile: true,
      recipe: "gecko",
      palette: ["#05a901", "#0d7400", "#b3fa4f"],
    };
    writeFileSync(join(library, "98.json.gz"), gzipSync(JSON.stringify({ "98-1": recipe })));

    const env = { ICONS_LIBRARY: library, ICONS_PROOFS: proofs };
    const file = join(cwd, "gecko.json");
    expect(run(cwd, env, "open", "98-1", file).exitCode).toBe(0);
    const rendered = run(cwd, env, "render", file);
    expect(rendered.exitCode, rendered.stderr.toString()).toBe(0);
    const expected = renderIcon("98-1", () => artwork(recipe), 1024);
    const pixels = new Resvg(expected).render().asPng();
    expect(readFileSync(file.replace(/\.json$/, ".png")).equals(pixels)).toBe(true);

    const transformed = run(cwd, env, "transform", file, "n5", "1", "2", "1", "3");
    expect(transformed.exitCode, transformed.stderr.toString()).toBe(0);
    const edited = JSON.parse(readFileSync(file, "utf8"));
    expect(findNode(edited.drawing, "n5")?.transform).toMatchObject({ x: 1, y: 2, angle: 3 });

    const removed = run(cwd, env, "remove", file, "n6");
    expect(removed.exitCode, removed.stderr.toString()).toBe(0);
    const pruned = JSON.parse(readFileSync(file, "utf8"));
    expect(findNode(pruned.drawing, "n5")).toBeUndefined();
    expect(findNode(pruned.drawing, "n6")).toBeUndefined();
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});
