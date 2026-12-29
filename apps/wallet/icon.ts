import { fill, path, clip, group } from "../../src/drawing";
import { scene, place, ocean, mango, tide, expression, currency } from "../../src/characters";

const body = path("M38 151L37 90C37 55 80 47 96 74L144 151Z");
const coin = path("M81 69Q83 43 110 43H121Q149 43 149 72V106Q135 94 111 94Q83 94 81 69Z");
export default scene(
  (px) => {
    const hero = group(fill(body, ocean), place(expression("right", px), 61, 79, 0.78));
    if (px <= 32) return group(fill(coin, tide), place(currency, 115, 69, 1.32));
    const friend = fill(path("M90 151L96 127C99 101 132 99 145 120L157 151Z"), mango);
    return group(
      hero,
      fill(coin, tide),
      clip(fill(body, "#28a6f5"), coin),
      place(currency, 115, 68, 0.9),
      friend,
      place(expression("closed", px), 121, 120, 0.57, -7),
    );
  },
  [115, 74, 80],
);
