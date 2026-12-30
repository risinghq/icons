import { expect, test } from "bun:test";
import { ellipse, fill, group, rect } from "./drawing";
import { scene } from "./scene";

test("scene palettes use one canonical hex color per ink", () => {
  const data = scene(
    group(
      fill(rect(0, 0, 100, 100), "#fff"),
      fill(ellipse(50, 50, 20), "white"),
      fill(ellipse(50, 50, 10), "#0008"),
    ),
    true,
  );
  expect(data.palette).toEqual(["#ffffff", "#00000088"]);
  if (data.drawing.kind !== "group") throw new Error("Expected a group");
  const [background, body, eye] = data.drawing.children;
  if (background.kind !== "paint" || body.kind !== "paint" || eye.kind !== "paint")
    throw new Error("Expected painted shapes");
  expect(background.paint).toBe("0");
  expect(body.paint).toBe("0");
  expect(eye.paint).toBe("1");
});
