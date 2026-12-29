import { fill, path, group } from "../../src/drawing";
import { scene, place, lagoon, expression, shades } from "../../src/characters";

const body = fill(
  path("M43 126L51 68C59 19 118 20 135 57L161 121Q166 143 146 143H60Q41 143 43 126Z"),
  lagoon,
);
export default scene(
  (px) => {
    const adult = place(expression("bright", px), 83, 55, 1);
    const child = fill(path("M73 143L81 111C85 84 126 82 131 111L136 143Z"), "#fafafa");
    if (px <= 16) return group(body, place(expression("bright", px), 92, 69, 1.55));
    return group(body, adult, child, place(shades(px), 107, 109, 1, -5));
  },
  [101, 87, 138],
);
