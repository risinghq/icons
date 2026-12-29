import { fill, path, ellipse, clip, group } from "../../src/drawing";
import { scene, place, ocean, mango, expression, shades, sparkle } from "../../src/characters";

const body = path("M34 131L41 77C47 37 92 32 103 69L121 130Q125 147 108 147H46Q32 147 34 131Z");
const companion = path(
  "M103 135L113 99C120 72 149 77 153 99L159 137Q160 147 151 147H111Q100 147 103 135Z",
);
export default scene(
  (px) => {
    const hero = group(
      fill(body, mango),
      place(
        expression("bright", px),
        px <= 32 ? 74 : 71,
        px <= 32 ? 84 : 67,
        px <= 32 ? 1.55 : 0.95,
      ),
    );
    if (px <= 32) return hero;
    return group(
      hero,
      fill(companion, ocean),
      clip(fill(body, "#47bfd4"), companion),
      place(shades(px), 135, 103, 0.9, -5),
      place(sparkle(11), 119, 64),
      place(sparkle(11), 45, 105),
      fill(ellipse(142, 70, 4), "white"),
      fill(ellipse(57, 118, 4), "white"),
    );
  },
  [78, 95, 121],
);
