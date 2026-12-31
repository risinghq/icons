import { expect, test } from "bun:test";
import { Resvg } from "@resvg/resvg-js";
import { fill, group, path, rect, type Drawing } from "./drawing";
import { fitOutline } from "./fit-outline";
import { artwork } from "./layers";
import { jointTurns } from "./path-joints";
import { size } from "./raster";
import { renderIcon } from "./svg";

function sceneOf(...parts: Drawing[]) {
  const drawing = group(fill(rect(0, 0, 100, 100), "0"), ...parts);
  return { model: "scene" as const, tile: false, palette: ["#ffffff", "#111111"], drawing };
}

function picture(scene: ReturnType<typeof sceneOf>) {
  const svg = renderIcon("target", () => artwork(scene), 1024);
  return new Resvg(svg, { fitTo: { mode: "width", value: size } }).render().asPng();
}

test("a misplaced part and a wrong side both move onto the reference", async () => {
  const bracket = "M20 20H50Q60 20 60 30V80H20Z";
  const target = sceneOf(fill(path(bracket), "1"), fill(rect(74, 20, 12, 12), "1"));
  const drawn = sceneOf(
    { ...fill(path("M20 20H46Q56 20 56 30V80H20Z"), "1"), id: "body" },
    { ...fill(rect(77, 24, 12, 12), "1"), id: "dot" },
  );

  const panel = { reference: Buffer.from(picture(target)), background: "#ffffff" };
  const { scene, before, after } = await fitOutline("target", drawn, panel);

  expect(after).toBeLessThan(before / 4);
  const [, body, dot] = (scene.drawing as Extract<Drawing, { kind: "group" }>).children;
  if (body.kind !== "paint" || body.shape.kind !== "path") throw new Error("body lost its path");
  if (dot.kind !== "paint" || dot.shape.kind !== "rect") throw new Error("dot lost its rect");
  expect([body.id, dot.id]).toEqual(["body", "dot"]);
  expect(Math.abs(dot.shape.x - 74)).toBeLessThan(0.5);
  expect(Math.abs(dot.shape.y - 20)).toBeLessThan(0.5);

  const smooth = jointTurns(body.shape.d).filter((turn) => turn < 0.2);
  expect(smooth).toHaveLength(2);
}, 30_000);
