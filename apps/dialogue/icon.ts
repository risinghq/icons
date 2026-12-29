import { fill, clip, rect, ellipse, move, group } from "../../src/drawing";
import { scene, place, ocean, mango, expression, bubble } from "../../src/characters";

export default scene(
  (px) => {
    const hero = group(
      place(bubble(ocean), 83, 75),
      place(expression("left", px, true), 86, 63, 0.97, -5),
    );
    if (px <= 32) return hero;
    const reply = move(group(bubble(mango), clip(bubble("#439ddd"), rect(19, -32, 20, 43))), {
      x: 134,
      y: 100,
      pivot: [0, 0],
      scale: [-0.68, 0.62],
    });
    return group(
      hero,
      reply,
      place(expression("closed", px), 140, 92, 0.75, -8),
      fill(ellipse(105, 142, 49, 6.5), "#fafafa"),
    );
  },
  [83, 81, 94],
);
