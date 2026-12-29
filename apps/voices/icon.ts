import { fill, path, move, group, icon, glow, linear, tile } from "../../src/drawing";
import { aqua, hash, lift } from "../../src/relief";

const bubble = path("M16 64A33 33 0 1 1 31 76L21 81Q15 84 16 77Z");
const front = fill(bubble, glow([0.56, 0.37], 0.7, [0, "#fff"], [0.57, "#fff"], [1, "#a5f3ec"]));
const back = move(fill(bubble, linear("#00615b", "#00af9e")), {
  scale: [-0.67, 0.67],
  x: 12,
  y: 14,
});
export default icon(({ px }) =>
  tile(group(back, lift(front, px), hash("#07524e", -6, 0.58, -5, -6)), { background: aqua }),
);
