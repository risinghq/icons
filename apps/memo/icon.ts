import { fill, rect, move, clip, group, icon, linear, tile } from "../../src/drawing";
import { strokeLine, chart, lift } from "../../src/relief";

const note = rect(0, 0, 61, 63, 14);
const paper = group(
  fill(note, "#fff"),
  clip(fill(rect(0, 0, 61, 21), linear("#ffb627", "#ff9800")), note),
  strokeLine("M2 31H59M2 41H59M2 51H59", "#f9f4ea", 2),
);
const page = move(paper, { pivot: [30, 31], x: 24, y: 17, angle: -11 });
export default icon(({ px }) =>
  tile(
    group(
      move(fill(rect(14, 22, 61, 62, 13), "#87116b"), { angle: -29 }),
      lift(page, px),
      lift(move(chart(linear("#fff", "#ffe6b5")), { x: 2 }), px),
    ),
    { background: linear("#ff6963", "#d000f3") },
  ),
);
