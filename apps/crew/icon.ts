import { fill, path, clip, group } from "../../src/drawing";
import { scene, place, ocean, mango, tide, expression } from "../../src/characters";

const body = path("M64 138V91C64 52 106 45 124 73L171 138Z");
const friend = path("M17 138V128A31.7 31.7 0 0 1 80.4 128V138Z");
export default scene(
  (px) => {
    const hero = group(fill(body, ocean), place(expression("laugh", px), 90, 77, 0.79));
    if (px <= 32) return group(fill(body, ocean), place(expression("laugh", px), 101, 91, 1.45));
    const right = fill(path("M124 138L132 104C139 76 177 79 183 104L187 138Z"), mango);
    return group(
      hero,
      fill(friend, tide),
      clip(fill(body, "#1da6f8"), friend),
      place(expression("closed", px), 42, 112, 0.8, -9),
      right,
      place(expression("left", px, true), 161, 99, 0.67, -10),
    );
  },
  [111, 98, 119],
);
