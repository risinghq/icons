import { fill, path, ellipse, rect, group } from "../../src/drawing";
import { mark, turn } from "../../src/marks";

const cap = path("M-23 -14C-25 -27 25 -27 23 -14Q0 -22 -23 -14Z");
const belt = path("M-24 6C-65 -18 65 -18 24 6Q0 -7 -24 6Z");
export default mark((ink) =>
  turn(
    group(
      fill(cap, ink),
      fill(belt, ink),
      fill(ellipse(0, 17, 22, 10), ink),
      fill(rect(-3, -38, 6, 16, 3), ink),
      fill(rect(-3, 22, 6, 16, 3), ink),
    ),
    -47,
  ),
);
