import { expect, test } from "bun:test";
import { gunzipSync, gzipSync } from "node:zlib";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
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
  shape?: Record<string, unknown>;
  paint?: unknown;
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

function matched(pattern: RegExp, text: string) {
  const match = pattern.exec(text);
  if (!match) throw new Error("Expected output matching " + pattern + "; got " + text);
  return match;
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
    const rectangle = Buffer.alloc(154 * 154 * 3);
    for (let i = 0; i < rectangle.length; i += 3) {
      rectangle[i] = 34;
      rectangle[i + 1] = 204;
      rectangle[i + 2] = 255;
    }
    const reference = await sharp({
      create: { width: size, height: size, channels: 3, background: "#dd0000" },
    })
      .composite([
        { input: rectangle, raw: { width: 154, height: 154, channels: 3 }, left: 19, top: 19 },
      ])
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

    const beforeMisplaced = readFileSync(file, "utf8");
    const misplaced = run(cwd, env, "set", file, "n1", "shape.d", "M0 0H9V9Z");
    expect(misplaced.exitCode).toBe(1);
    expect(misplaced.stderr.toString()).toContain("n1 is a group node without shape");
    expect(readFileSync(file, "utf8")).toBe(beforeMisplaced);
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

    const transformed = run(cwd, env, "transform", file, "n2", "0", "0", "1,0.9", "0");
    expect(transformed.exitCode, transformed.stderr.toString()).toBe(0);
    const assignment = matched(/transformed n2 as (n\d+)/, transformed.stdout.toString());
    const wrapped = JSON.parse(readFileSync(file, "utf8"));
    const wrapper = findNode(wrapped.drawing, assignment[1]);
    expect(wrapper?.transform?.scale).toEqual([1, 0.9]);
    expect(wrapper?.child?.id).toBe("n2");

    const rendered = run(cwd, env, "render", file, "--size", "96");
    expect(rendered.exitCode, rendered.stderr.toString()).toBe(0);
    expect(readFileSync(file.replace(/\.json$/, ".png")).readUInt32BE(16)).toBe(96);
    const compared = run(cwd, env, "compare", "99-1", file, "--ink", "#22ccff");
    expect(compared.exitCode, compared.stderr.toString()).toBe(0);
    expect(compared.stdout.toString()).toContain("Mean absolute RGB error");
    expect(compared.stdout.toString()).toContain("ink #22ccff: overlap");
    expect(compared.stdout.toString()).toContain("reference: box");
    expect(compared.stdout.toString()).toContain("delta: size");
    expect(await Bun.file(file.replace(/\.json$/, "-ink.png")).exists()).toBe(true);

    const published = run(cwd, env, "publish", file, "99-1");
    expect(published.exitCode, published.stderr.toString()).toBe(0);
    const packed = JSON.parse(gunzipSync(readFileSync(join(library, "99.json.gz"))).toString())[
      "99-1"
    ];
    expect(packed.palette).toEqual(["#22ccff", "#ff00aa"]);
    expect(packed.drawing.id).toBe("n1");
    expect(packed.drawing.children).toHaveLength(2);
    expect(findNode(packed.drawing, "n2")?.paint).toBe("0");
    expect(findNode(packed.drawing, "n3")?.paint).toBe("1");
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

test("fit moves a transform toward the reference pixels", async () => {
  const cwd = mkdtempSync(join(tmpdir(), "icon-editor-fit-"));
  try {
    const library = join(cwd, "library");
    const proofs = join(cwd, "proofs");
    mkdirSync(library);
    mkdirSync(proofs);
    const master = {
      model: "scene",
      tile: false,
      palette: ["#22ccff"],
      drawing: {
        kind: "group",
        children: [
          {
            kind: "paint",
            shape: { kind: "rect", x: 20, y: 20, width: 60, height: 60, rx: 0 },
            paint: "0",
          },
        ],
      },
    };
    writeFileSync(join(library, "97.json.gz"), gzipSync(JSON.stringify({ "97-1": master })));
    const reference = await sharp(
      Buffer.from(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="192" height="192"><rect width="100" height="100" fill="#dd0000"/><rect x="10" y="10" width="80" height="80" fill="#22ccff"/></svg>',
      ),
    )
      .png()
      .toBuffer();
    writeFileSync(
      join(proofs, "97.json.gz"),
      gzipSync(JSON.stringify({ "97-1": "data:image/png;base64," + reference.toString("base64") })),
    );

    const env = { ICONS_LIBRARY: library, ICONS_PROOFS: proofs };
    const file = join(cwd, "scene.json");
    expect(run(cwd, env, "open", "97-1", file).exitCode).toBe(0);
    const fitted = run(
      cwd,
      env,
      "fit",
      "97-1",
      file,
      "n2",
      "--uniform",
      "--freeze",
      "x,y,angle",
      "--rounds",
      "8",
    );
    expect(fitted.exitCode, fitted.stderr.toString()).toBe(0);
    const metric = matched(/RGB error ([\d.]+) -> ([\d.]+)/, fitted.stdout.toString());
    expect(Number(metric[2])).toBeLessThan(Number(metric[1]));
    const edited = JSON.parse(readFileSync(file, "utf8"));
    const assignment = matched(/fitted n2 as (n\d+)/, fitted.stdout.toString());
    const wrapper = findNode(edited.drawing, assignment[1]);
    expect(wrapper?.transform?.scale).toBeGreaterThan(1.2);
    expect(wrapper?.transform?.scale).toBeLessThan(1.45);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});

test("publish tightens an outline limit and refuses a worse shape", async () => {
  const cwd = mkdtempSync(join(tmpdir(), "icon-editor-limits-"));
  try {
    const library = join(cwd, "library");
    const proofs = join(cwd, "proofs");
    mkdirSync(library);
    mkdirSync(proofs);
    const shape = { kind: "rect", x: 33, y: 30, width: 40, height: 40, rx: 0 };
    const drawing = { kind: "paint", shape, paint: "0" };
    const master = { model: "scene", tile: false, palette: ["#22ccff"], drawing };
    writeFileSync(join(library, "90.json.gz"), gzipSync(JSON.stringify({ "90-1": master })));

    const reference = await sharp(
      Buffer.from(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="192" height="192"><rect width="100" height="100" fill="#dd0000"/><rect x="30" y="30" width="40" height="40" fill="#22ccff"/></svg>',
      ),
    )
      .png()
      .toBuffer();
    writeFileSync(
      join(proofs, "90.json.gz"),
      gzipSync(JSON.stringify({ "90-1": "data:image/png;base64," + reference.toString("base64") })),
    );

    const env = { ICONS_LIBRARY: library, ICONS_PROOFS: proofs };
    const file = join(cwd, "scene.json");
    const limit = () =>
      JSON.parse(readFileSync(join(library, "outline-limits.json"), "utf8"))["90-1"];
    const publishAt = (x: number) => {
      expect(run(cwd, env, "set", file, "n1", "shape.x", String(x)).exitCode).toBe(0);
      return run(cwd, env, "publish", file, "90-1");
    };
    expect(run(cwd, env, "open", "90-1", file).exitCode).toBe(0);

    expect(publishAt(33).exitCode).toBe(0);
    const loose = limit();
    expect(loose.gap).toBeGreaterThan(0.5);
    expect(loose.far).toBeGreaterThan(1);
    expect(publishAt(30).exitCode).toBe(0);
    const tight = limit();
    expect(tight.gap).toBeLessThan(loose.gap);
    expect(tight.far).toBeLessThan(loose.far);

    const published = readFileSync(join(library, "90.json.gz"));
    const refused = publishAt(36);
    expect(refused.exitCode).toBe(1);
    expect(refused.stderr.toString()).toContain("over its limit");
    expect(limit()).toEqual(tight);
    expect(readFileSync(join(library, "90.json.gz")).equals(published)).toBe(true);

    const recut = join(cwd, "recut.png");
    const recutTo = (width: number) =>
      sharp(reference)
        .extract({ left: 12, top: 0, width: 180, height: 192 })
        .extend({ right: width - 180, background: "#dd0000" })
        .png()
        .toFile(recut);
    const publishRecut = () => run(cwd, env, "publish", file, "90-1", "--reference", recut);
    expect(run(cwd, env, "set", file, "n1", "shape.x", "24").exitCode).toBe(0);

    await recutTo(200);
    const wrongSize = publishRecut();
    expect(wrongSize.exitCode).toBe(1);
    expect(wrongSize.stderr.toString()).toContain("192 by 192");

    await recutTo(192);
    const moved = publishRecut();
    expect(moved.exitCode, moved.stderr.toString()).toBe(0);
    expect(limit().far).toBeLessThan(1);
    expect(run(cwd, env, "publish", file, "90-1").exitCode).toBe(0);
    expect(publishAt(30).exitCode).toBe(1);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});

test("add refuses a misplaced or missing field and leaves the scene alone", () => {
  const cwd = mkdtempSync(join(tmpdir(), "icon-fields-"));
  try {
    const file = join(cwd, "scene.json");
    const square = {
      kind: "paint",
      shape: { kind: "rect", x: 10, y: 10, width: 80, height: 80, rx: 0 },
      paint: "#000000",
    };
    const drawing = { kind: "group", id: "root", children: [{ ...square, paint: "0" }] };
    const scene = JSON.stringify({ model: "scene", tile: false, palette: ["#000000"], drawing });
    writeFileSync(file, scene);

    const add = (node: object) => run(cwd, {}, "add", file, "root", JSON.stringify(node));
    const flatShadow = add({ kind: "shadow", dy: 5, light: {}, child: square });
    expect(flatShadow.exitCode).not.toBe(0);
    expect(flatShadow.stderr.toString()).toContain("shadow has no field dy");

    const stops = [
      [0, "#000000"],
      [1, "#ffffff"],
    ];
    const radialWithoutCenter = add({ ...square, paint: { kind: "radial", radius: 0.5, stops } });
    expect(radialWithoutCenter.exitCode).not.toBe(0);
    expect(radialWithoutCenter.stderr.toString()).toContain("radial needs center");
    expect(readFileSync(file, "utf8")).toBe(scene);

    expect(add({ kind: "shadow", light: { dy: 5 }, child: square }).exitCode).toBe(0);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});

test("fit-path moves and widens the points of a taper", async () => {
  const cwd = mkdtempSync(join(tmpdir(), "icon-editor-fit-taper-"));
  try {
    const library = join(cwd, "library");
    const proofs = join(cwd, "proofs");
    mkdirSync(library);
    mkdirSync(proofs);
    const points = [
      [20, 46, 16],
      [80, 46, 16],
    ];
    const drawing = { kind: "paint", shape: { kind: "taper", points }, paint: "0" };
    const master = { model: "scene", tile: false, palette: ["#22ccff"], drawing };
    writeFileSync(join(library, "93.json.gz"), gzipSync(JSON.stringify({ "93-1": master })));

    const reference = await sharp(
      Buffer.from(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="192" height="192"><rect width="100" height="100" fill="#dd0000"/><path d="M20 38L80 46A4 4 0 0 1 80 54L20 62A12 12 0 0 1 20 38Z" fill="#22ccff"/></svg>',
      ),
    )
      .png()
      .toBuffer();
    writeFileSync(
      join(proofs, "93.json.gz"),
      gzipSync(JSON.stringify({ "93-1": "data:image/png;base64," + reference.toString("base64") })),
    );

    const env = { ICONS_LIBRARY: library, ICONS_PROOFS: proofs };
    const file = join(cwd, "scene.json");
    expect(run(cwd, env, "open", "93-1", file).exitCode).toBe(0);
    const fitted = run(cwd, env, "fit-path", "93-1", file, "n1");
    expect(fitted.exitCode, fitted.stderr.toString()).toBe(0);

    const [start, end] = JSON.parse(readFileSync(file, "utf8")).drawing.shape.points;
    expect(start[1]).toBeWithin(49, 51);
    expect(end[1]).toBeWithin(49, 51);
    expect(start[2]).toBeWithin(22, 26);
    expect(end[2]).toBeWithin(6, 10);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});

test("named parts fit alone, so a round eye stays round", async () => {
  const cwd = mkdtempSync(join(tmpdir(), "icon-editor-fit-parts-"));
  try {
    const library = join(cwd, "library");
    const proofs = join(cwd, "proofs");
    mkdirSync(library);
    mkdirSync(proofs);
    const body = { kind: "path", d: "M20 20L70 20L70 70L20 70Z" };
    const drawing = {
      kind: "cutout",
      holes: [{ kind: "ellipse", cx: 40, cy: 40, rx: 6, ry: 6 }],
      child: { kind: "paint", shape: body, paint: "0" },
    };
    const master = { model: "scene", tile: false, palette: ["#22ccff"], drawing };
    writeFileSync(join(library, "92.json.gz"), gzipSync(JSON.stringify({ "92-1": master })));

    const reference = await sharp(
      Buffer.from(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="192" height="192"><rect width="100" height="100" fill="#dd0000"/><path d="M12 20H88V74H12Z" fill="#22ccff"/><circle cx="43" cy="42" r="9" fill="#dd0000"/></svg>',
      ),
    )
      .png()
      .toBuffer();
    writeFileSync(
      join(proofs, "92.json.gz"),
      gzipSync(JSON.stringify({ "92-1": "data:image/png;base64," + reference.toString("base64") })),
    );

    const env = { ICONS_LIBRARY: library, ICONS_PROOFS: proofs };
    const file = join(cwd, "scene.json");
    const readDrawing = () => JSON.parse(readFileSync(file, "utf8")).drawing;
    expect(run(cwd, env, "open", "92-1", file).exitCode).toBe(0);
    expect(run(cwd, env, "rename", file, "n1", "head").exitCode).toBe(0);
    expect(run(cwd, env, "rename", file, "n2", "body").exitCode).toBe(0);
    expect(run(cwd, env, "rename", file, "body", "head").exitCode).toBe(1);

    const fittedBody = run(cwd, env, "fit-path", "92-1", file, "body");
    expect(fittedBody.exitCode, fittedBody.stderr.toString()).toBe(0);
    expect(readDrawing().child.shape.d).not.toBe(body.d);
    expect(readDrawing().holes).toEqual(drawing.holes);

    const bodyPath = readDrawing().child.shape.d;
    const eyeRegion = ["--hole", "0", "--region", "28,28,30,30"];
    const fittedEye = run(cwd, env, "fit-path", "92-1", file, "head", ...eyeRegion);
    expect(fittedEye.exitCode, fittedEye.stderr.toString()).toBe(0);
    const [eye] = readDrawing().holes;
    expect(eye.rx).toBe(eye.ry);
    expect(eye.rx).toBeWithin(8.7, 9.3);
    expect(eye.cx).toBeWithin(42.7, 43.3);
    expect(eye.cy).toBeWithin(41.7, 42.3);
    expect(readDrawing().child.shape.d).toBe(bodyPath);

    const awayFromEye = ["--hole", "0", "--region", "80,80,20,20"];
    expect(run(cwd, env, "fit-path", "92-1", file, "head", ...awayFromEye).exitCode).toBe(0);
    expect(readDrawing().holes).toEqual([eye]);

    const outside = run(cwd, env, "fit-path", "92-1", file, "body", "--region", "90,0,20,20");
    expect(outside.stderr.toString()).toContain("--region needs x,y,width,height");
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});

test("fit-path edits path coordinates toward the reference pixels", async () => {
  const cwd = mkdtempSync(join(tmpdir(), "icon-editor-fit-path-"));
  try {
    const library = join(cwd, "library");
    const proofs = join(cwd, "proofs");
    mkdirSync(library);
    mkdirSync(proofs);
    const master = {
      model: "scene",
      tile: false,
      palette: ["#22ccff"],
      drawing: {
        kind: "group",
        children: [
          {
            kind: "paint",
            shape: { kind: "path", d: "M20 20L80 20L80 80L20 80Z" },
            paint: "0",
          },
        ],
      },
    };
    writeFileSync(join(library, "96.json.gz"), gzipSync(JSON.stringify({ "96-1": master })));
    const reference = await sharp(
      Buffer.from(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="192" height="192"><rect width="100" height="100" fill="#dd0000"/><rect x="10" y="10" width="80" height="80" fill="#22ccff"/></svg>',
      ),
    )
      .png()
      .toBuffer();
    writeFileSync(
      join(proofs, "96.json.gz"),
      gzipSync(JSON.stringify({ "96-1": "data:image/png;base64," + reference.toString("base64") })),
    );

    const env = { ICONS_LIBRARY: library, ICONS_PROOFS: proofs };
    const file = join(cwd, "scene.json");
    expect(run(cwd, env, "open", "96-1", file).exitCode).toBe(0);
    const before = JSON.parse(readFileSync(file, "utf8"));
    const fitted = run(cwd, env, "fit-path", "96-1", file, "n2", "--rounds", "4");
    expect(fitted.exitCode, fitted.stderr.toString()).toBe(0);
    const metric = matched(/RGB error ([\d.]+) -> ([\d.]+)/, fitted.stdout.toString());
    expect(Number(metric[2])).toBeLessThan(Number(metric[1]));
    const edited = JSON.parse(readFileSync(file, "utf8"));
    expect(findNode(edited.drawing, "n2")?.shape?.d).not.toBe(
      findNode(before.drawing, "n2")?.shape?.d,
    );

    const arc = run(cwd, env, "set", file, "n2", "shape.d", "M20 50A30 30 0 0 1 80 50");
    expect(arc.exitCode, arc.stderr.toString()).toBe(0);
    const unindexed = run(cwd, env, "fit-path", "96-1", file, "n2", "--rounds", "1");
    expect(unindexed.exitCode).toBe(1);
    expect(unindexed.stderr.toString()).toContain("flags stay fixed");
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});

test("trace-shape copies a reference ink contour and reports connected components", async () => {
  const cwd = mkdtempSync(join(tmpdir(), "icon-editor-trace-shape-"));
  try {
    const library = join(cwd, "library");
    const proofs = join(cwd, "proofs");
    mkdirSync(library);
    mkdirSync(proofs);
    const master = {
      model: "scene",
      tile: false,
      palette: ["#dd0000", "#22ccff"],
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
            shape: { kind: "ellipse", cx: 50, cy: 50, rx: 15, ry: 10 },
            paint: "1",
          },
          {
            kind: "paint",
            shape: { kind: "ellipse", cx: 80, cy: 20, rx: 5, ry: 5 },
            paint: "1",
          },
        ],
      },
    };
    writeFileSync(join(library, "95.json.gz"), gzipSync(JSON.stringify({ "95-1": master })));
    const reference = await sharp(
      Buffer.from(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="192" height="192"><rect width="100" height="100" fill="#dd0000"/><circle cx="50" cy="50" r="30" fill="#22ccff"/><circle cx="50" cy="50" r="12" fill="#dd0000"/><circle cx="80" cy="20" r="5" fill="#22ccff"/></svg>',
      ),
    )
      .png()
      .toBuffer();
    writeFileSync(
      join(proofs, "95.json.gz"),
      gzipSync(JSON.stringify({ "95-1": "data:image/png;base64," + reference.toString("base64") })),
    );

    const env = { ICONS_LIBRARY: library, ICONS_PROOFS: proofs };
    const file = join(cwd, "scene.json");
    expect(run(cwd, env, "open", "95-1", file).exitCode).toBe(0);
    const compared = run(cwd, env, "compare", "95-1", file, "--ink", "#22ccff");
    expect(compared.stdout.toString()).toMatch(/outline gap \d+\.\d\d units/);
    expect(existsSync(file.replace(".json", "-outline.png"))).toBe(true);
    expect(compared.exitCode, compared.stderr.toString()).toBe(0);
    expect(compared.stdout.toString()).toContain("component 2: reference box");

    const traced = run(cwd, env, "trace-shape", "95-1", file, "n3", "--fill-holes");
    expect(traced.exitCode, traced.stderr.toString()).toBe(0);
    const metric = matched(/RGB error ([\d.]+) -> ([\d.]+)/, traced.stdout.toString());
    expect(Number(metric[2])).toBeLessThan(Number(metric[1]));
    const edited = JSON.parse(readFileSync(file, "utf8"));
    expect(findNode(edited.drawing, "n3")?.shape?.kind).toBe("path");

    const png = join(cwd, "traced.png");
    const rendered = run(cwd, env, "render", file, "--size", "192", "--png", png);
    expect(rendered.exitCode, rendered.stderr.toString()).toBe(0);
    const raster = await sharp(png).removeAlpha().raw().toBuffer();
    const center = (96 * 192 + 96) * 3;
    expect([...raster.subarray(center, center + 3)]).toEqual([34, 204, 255]);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});

test("trace-flat rebuilds a one-ink reference and refuses a second ink", async () => {
  const cwd = mkdtempSync(join(tmpdir(), "icon-editor-trace-flat-"));
  try {
    const library = join(cwd, "library");
    const proofs = join(cwd, "proofs");
    mkdirSync(library);
    mkdirSync(proofs);

    const misplaced = {
      model: "scene",
      tile: false,
      palette: ["#ffffff"],
      drawing: {
        kind: "paint",
        shape: { kind: "rect", x: 5, y: 5, width: 20, height: 20, rx: 0 },
        paint: "0",
      },
    };
    const masters = { "95-1": misplaced, "95-2": misplaced };
    writeFileSync(join(library, "95.json.gz"), gzipSync(JSON.stringify(masters)));

    const proof = async (extra: string) => {
      const source = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="192" height="192"><rect width="100" height="100"/><path d="M20 30H80V70H20Z" fill="#fff"/><circle cx="50" cy="50" r="12"/>${extra}</svg>`;
      const png = await sharp(Buffer.from(source)).png().toBuffer();
      return "data:image/png;base64," + png.toString("base64");
    };
    const references = {
      "95-1": await proof(""),
      "95-2": await proof('<circle cx="50" cy="85" r="8" fill="#f00"/>'),
    };
    writeFileSync(join(proofs, "95.json.gz"), gzipSync(JSON.stringify(references)));

    const env = { ICONS_LIBRARY: library, ICONS_PROOFS: proofs };
    const file = join(cwd, "scene.json");
    expect(run(cwd, env, "open", "95-1", file).exitCode).toBe(0);
    const traced = run(cwd, env, "trace-flat", "95-1", file);
    expect(traced.exitCode, traced.stderr.toString()).toBe(0);

    const compared = run(cwd, env, "compare", "95-1", file);
    const gap = matched(/outline gap (\d+\.\d\d) units/, compared.stdout.toString());
    expect(Number(gap[1])).toBeLessThan(0.3);
    const { drawing } = JSON.parse(readFileSync(file, "utf8"));
    expect(drawing.children).toHaveLength(1);
    expect(drawing.children[0].kind).toBe("cutout");
    expect(drawing.children[0].child.shape.d.match(/[LC]/g)).toHaveLength(4);
    expect(drawing.children[0].holes[0].kind).toBe("ellipse");

    const other = join(cwd, "other.json");
    expect(run(cwd, env, "open", "95-2", other).exitCode).toBe(0);
    const before = readFileSync(other, "utf8");
    const refused = run(cwd, env, "trace-flat", "95-2", other);
    expect(refused.exitCode).toBe(1);
    expect(refused.stderr.toString()).toContain("more than one ink");
    expect(readFileSync(other, "utf8")).toBe(before);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});

test("trace-shape replaces uniform cutout and group subtrees", async () => {
  const cwd = mkdtempSync(join(tmpdir(), "icon-editor-trace-subtree-"));
  try {
    const library = join(cwd, "library");
    const proofs = join(cwd, "proofs");
    mkdirSync(library);
    mkdirSync(proofs);
    const master = {
      model: "scene",
      tile: false,
      palette: ["#dd0000", "#22ccff", "#ffee00"],
      drawing: {
        kind: "group",
        children: [
          {
            kind: "paint",
            shape: { kind: "rect", x: 0, y: 0, width: 100, height: 100, rx: 0 },
            paint: "0",
          },
          {
            kind: "cutout",
            holes: [{ kind: "path", d: "M34 50L38 50L34 54Z" }],
            child: {
              kind: "paint",
              shape: { kind: "ellipse", cx: 30, cy: 50, rx: 14, ry: 14 },
              paint: "1",
            },
          },
          {
            kind: "group",
            children: [
              {
                kind: "paint",
                shape: { kind: "path", d: "M65 20L65 45" },
                paint: "2",
                line: { width: 4, cap: "round" },
              },
              {
                kind: "paint",
                shape: { kind: "path", d: "M75 20L75 45" },
                paint: "2",
                line: { width: 4, cap: "round" },
              },
            ],
          },
        ],
      },
    };
    writeFileSync(join(library, "94.json.gz"), gzipSync(JSON.stringify({ "94-1": master })));
    const reference = await sharp(
      Buffer.from(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="192" height="192"><rect width="100" height="100" fill="#dd0000"/><circle cx="30" cy="50" r="16" fill="#22ccff"/><path d="M30 50L48 38L48 62Z" fill="#dd0000"/><path d="M60 25L70 35L80 25" fill="none" stroke="#ffee00" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
      ),
    )
      .png()
      .toBuffer();
    writeFileSync(
      join(proofs, "94.json.gz"),
      gzipSync(JSON.stringify({ "94-1": "data:image/png;base64," + reference.toString("base64") })),
    );

    const env = { ICONS_LIBRARY: library, ICONS_PROOFS: proofs };
    const file = join(cwd, "scene.json");
    expect(run(cwd, env, "open", "94-1", file).exitCode).toBe(0);
    const cutout = run(cwd, env, "trace-shape", "94-1", file, "n3");
    expect(cutout.exitCode, cutout.stderr.toString()).toBe(0);
    let edited = JSON.parse(readFileSync(file, "utf8"));
    expect(findNode(edited.drawing, "n3")?.shape?.kind).toBe("path");

    const group = run(cwd, env, "trace-shape", "94-1", file, "n5");
    expect(group.exitCode, group.stderr.toString()).toBe(0);
    const metric = matched(/RGB error ([\d.]+) -> ([\d.]+)/, group.stdout.toString());
    expect(Number(metric[2])).toBeLessThan(Number(metric[1]));
    edited = JSON.parse(readFileSync(file, "utf8"));
    expect(findNode(edited.drawing, "n5")?.shape?.kind).toBe("path");
    expect(findNode(edited.drawing, "n5")?.paint).toBe("2");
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

test("trace-shape can trace bright ink independently of its hue", async () => {
  const cwd = mkdtempSync(join(tmpdir(), "icon-editor-trace-channel-"));
  try {
    const library = join(cwd, "library");
    const proofs = join(cwd, "proofs");
    mkdirSync(library);
    mkdirSync(proofs);
    const master = {
      model: "scene",
      tile: false,
      palette: ["#090912", "#22ccff"],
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
            shape: { kind: "ellipse", cx: 50, cy: 50, rx: 14, ry: 10 },
            paint: "1",
          },
        ],
      },
    };
    writeFileSync(join(library, "91.json.gz"), gzipSync(JSON.stringify({ "91-1": master })));
    const reference = await sharp(
      Buffer.from(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="192" height="192"><rect width="100" height="100" fill="#090912"/><circle cx="50" cy="50" r="29" fill="#ff38c6"/></svg>',
      ),
    )
      .png()
      .toBuffer();
    writeFileSync(
      join(proofs, "91.json.gz"),
      gzipSync(JSON.stringify({ "91-1": "data:image/png;base64," + reference.toString("base64") })),
    );

    const env = { ICONS_LIBRARY: library, ICONS_PROOFS: proofs };
    const file = join(cwd, "scene.json");
    expect(run(cwd, env, "open", "91-1", file).exitCode).toBe(0);
    const traced = run(cwd, env, "trace-shape", "91-1", file, "n3", "--min-channel", "80");
    expect(traced.exitCode, traced.stderr.toString()).toBe(0);
    const metric = matched(/RGB error ([\d.]+) -> ([\d.]+)/, traced.stdout.toString());
    expect(Number(metric[2])).toBeLessThan(Number(metric[1]));
    const edited = JSON.parse(readFileSync(file, "utf8"));
    expect(findNode(edited.drawing, "n3")?.shape?.kind).toBe("path");
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});

test("solve-reveal recovers a dark under-fill and blurred over-fill", async () => {
  const cwd = mkdtempSync(join(tmpdir(), "icon-editor-reveal-"));
  try {
    const library = join(cwd, "library");
    const proofs = join(cwd, "proofs");
    mkdirSync(library);
    mkdirSync(proofs);
    const shape = { kind: "ellipse", cx: 50, cy: 55, rx: 30, ry: 24 };
    const master = {
      model: "scene",
      tile: false,
      palette: ["#22ccff"],
      drawing: { kind: "group", children: [{ kind: "paint", shape, paint: "0" }] },
    };
    writeFileSync(join(library, "96.json.gz"), gzipSync(JSON.stringify({ "96-1": master })));
    const reference = await sharp(
      Buffer.from(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="192" height="192"><defs><clipPath id="c"><ellipse cx="50" cy="55" rx="30" ry="24"/></clipPath><filter id="b"><feGaussianBlur stdDeviation="6"/></filter></defs><rect width="100" height="100" fill="#dd0000"/><ellipse cx="50" cy="55" rx="30" ry="24" fill="#1a5500"/><ellipse cx="50" cy="55" rx="30" ry="24" fill="#b5f458" filter="url(#b)" clip-path="url(#c)"/></svg>',
      ),
    )
      .png()
      .toBuffer();
    writeFileSync(
      join(proofs, "96.json.gz"),
      gzipSync(JSON.stringify({ "96-1": "data:image/png;base64," + reference.toString("base64") })),
    );

    const env = { ICONS_LIBRARY: library, ICONS_PROOFS: proofs };
    const file = join(cwd, "scene.json");
    expect(run(cwd, env, "open", "96-1", file).exitCode).toBe(0);
    const solved = run(cwd, env, "solve-reveal", "96-1", file, "--node", "n2");
    expect(solved.exitCode, solved.stderr.toString()).toBe(0);
    const radius = matched(/radius ([\d.]+)/, solved.stdout.toString());
    expect(Number(radius[1])).toBeGreaterThan(4);
    const metric = matched(/RGB error ([\d.]+) -> ([\d.]+)/, solved.stdout.toString());
    expect(Number(metric[2])).toBeLessThan(Number(metric[1]) * 0.5);

    const edited = JSON.parse(readFileSync(file, "utf8"));
    const under = edited.palette[Number(findNode(edited.drawing, "n2")?.paint)];
    const inner = findNode(edited.drawing, "n2-inner");
    if (!inner) throw new Error("missing the reveal's over-fill node");
    const over = edited.palette[Number(inner.paint)];
    const channel = (ink: string, at: number) => parseInt(ink.slice(at, at + 2), 16);
    expect(Math.abs(channel(under, 1) - 0x1a)).toBeLessThan(32);
    expect(Math.abs(channel(under, 5) - 0x00)).toBeLessThan(24);
    expect(Math.abs(channel(over, 1) - 0xb5)).toBeLessThan(32);
    expect(Math.abs(channel(over, 5) - 0x58)).toBeLessThan(32);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});

test("solve-corners inserts fitted rounds at sharp joins and refuses sharp refs", async () => {
  const cwd = mkdtempSync(join(tmpdir(), "icon-editor-corners-"));
  try {
    const library = join(cwd, "library");
    const proofs = join(cwd, "proofs");
    mkdirSync(library);
    mkdirSync(proofs);
    const shape = { kind: "path", d: "M 20 20 H 80 V 80 H 20 Z" };
    const master = {
      model: "scene",
      tile: false,
      palette: ["#222222"],
      drawing: { kind: "group", children: [{ kind: "paint", shape, paint: "0" }] },
    };
    writeFileSync(join(library, "97.json.gz"), gzipSync(JSON.stringify({ "97-1": master })));
    const reference = await sharp(
      Buffer.from(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="192" height="192"><rect width="100" height="100" fill="#ffffff"/><path d="M 30 20 H 70 A 10 10 0 0 1 80 30 V 70 A 10 10 0 0 1 70 80 H 30 A 10 10 0 0 1 20 70 V 30 A 10 10 0 0 1 30 20 Z" fill="#222222"/></svg>',
      ),
    )
      .png()
      .toBuffer();
    writeFileSync(
      join(proofs, "97.json.gz"),
      gzipSync(JSON.stringify({ "97-1": "data:image/png;base64," + reference.toString("base64") })),
    );

    const env = { ICONS_LIBRARY: library, ICONS_PROOFS: proofs };
    const file = join(cwd, "scene.json");
    expect(run(cwd, env, "open", "97-1", file).exitCode).toBe(0);
    const solved = run(cwd, env, "solve-corners", "97-1", file, "--node", "n2");
    expect(solved.exitCode, solved.stderr.toString()).toBe(0);
    const joined = matched(/(\d+) of (\d+) joins rounded/, solved.stdout.toString());
    expect(Number(joined[1])).toBe(4);
    const metric = matched(/RGB error ([\d.]+) -> ([\d.]+)/, solved.stdout.toString());
    expect(Number(metric[2])).toBeLessThan(Number(metric[1]) * 0.3);
    const edited = JSON.parse(readFileSync(file, "utf8"));
    expect(findNode(edited.drawing, "n2")?.shape?.d).toContain("C");

    const sharpRef = await sharp(
      Buffer.from(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="192" height="192"><rect width="100" height="100" fill="#ffffff"/><path d="M 20 20 H 80 V 80 H 20 Z" fill="#222222"/></svg>',
      ),
    )
      .png()
      .toBuffer();
    writeFileSync(
      join(proofs, "97.json.gz"),
      gzipSync(JSON.stringify({ "97-1": "data:image/png;base64," + sharpRef.toString("base64") })),
    );
    const file2 = join(cwd, "scene2.json");
    expect(run(cwd, env, "open", "97-1", file2).exitCode).toBe(0);
    const before = readFileSync(file2, "utf8");
    const refused = run(cwd, env, "solve-corners", "97-1", file2, "--node", "n2");
    expect(refused.exitCode, refused.stderr.toString()).toBe(0);
    expect(refused.stdout.toString()).toContain("refused");
    expect(readFileSync(file2, "utf8")).toBe(before);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});
