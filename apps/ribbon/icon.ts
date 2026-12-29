import { fill, stroke, path, group, icon, glow, tile } from "../../src/drawing";
import { lift } from "../../src/relief";

const fold = path("M26 75V28Q26 22 30 26L72 74Q76 78 76 72V29Q76 24 71 24H55M26 72Q26 76 31 76H45");
const ends = path("M46 21H72L59 35Z M54 79H28L41 65Z");
const mark = group(stroke(fold, "#f6ffff", { width: 10, cap: "round" }), fill(ends, "#ecffff"));
export default icon(({ px }) =>
  tile(lift(mark, px), { background: glow([0.85, 0.05], 1.2, [0, "#5ef7a0"], [1, "#1dcbe1"]) }),
);
