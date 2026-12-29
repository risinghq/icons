import { ellipse, fill, group, icon, move, path, shadow, stroke } from "../../src/drawing";

const tag = path(
  "M15 23Q15 15 23 15H54Q58 15 62 19L86 43Q93 50 86 57L57 86Q50 93 43 86L19 62Q15 58 15 54Z",
);
const label = group(
  stroke(tag, "white", { width: 10 }),
  fill(tag, "#ffe736"),
  fill(ellipse(33, 33, 7), "#301539"),
  stroke(path("M44 65L65 44"), "#301539", { width: 8, cap: "round" }),
);
export default icon(({ px }) =>
  move(px <= 32 ? label : shadow(label, { dy: 4, blur: 1.5 }), { angle: 8, scale: 0.94 }),
);
