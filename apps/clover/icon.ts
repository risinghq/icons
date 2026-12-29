import { fill, stroke, path, group } from "../../src/drawing";
import { mark } from "../../src/marks";

const outline = path(
  "M0 -28.5 A20.5 20.5 0 0 1 28.5 0 A20.5 20.5 0 0 1 0 28.5 A20.5 20.5 0 0 1 -28.5 0 A20.5 20.5 0 0 1 0 -28.5Z",
);
const star = path("M0 -8L16 -16L8 0L16 16L0 8L-16 16L-8 0L-16 -16Z");
export default mark((ink) => group(stroke(outline, ink, { width: 6.5 }), fill(star, ink)));
