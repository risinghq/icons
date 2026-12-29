import { clip, rect, fill, path, group } from "../../src/drawing";
import {
  scene,
  place,
  mango,
  lagoon,
  expression,
  shades,
  cloudShape,
  cloud,
  bubble,
} from "../../src/characters";

export default scene(
  (px) => {
    const hero = group(
      place(bubble(lagoon), 92, 88, 1.25),
      place(expression("left", px, true), 96, 75, 1.25),
    );
    if (px <= 32) return hero;
    const friend = fill(
      path("M125 146Q114 146 118 134L130 98C136 78 162 81 165 99L170 137Q171 146 162 146Z"),
      mango,
    );
    return group(
      place(cloud, 42, 86, 0.95),
      hero,
      place(clip(fill(cloudShape, "#1caaf5"), rect(3, -20, 35, 40)), 42, 86, 0.95),
      friend,
      place(shades(px), 148, 105, 0.87, -5),
    );
  },
  [92, 96, 115],
);
