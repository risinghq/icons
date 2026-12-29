import { fill, path, ellipse, move, group } from "../../src/drawing";
import { scene, place, ocean, lagoon, expression, bubble } from "../../src/characters";

const body = fill(
  path("M25 121Q30 100 30 75C30 37 78 28 92 61L120 119Q124 133 111 133H35Q21 133 25 121Z"),
  ocean,
);
export default scene(
  (px) => {
    const hero = group(body, place(expression("bright", px, true), 57, 63, 0.86, -5));
    const dots = group(...[-13, 0, 13].map((x) => fill(ellipse(x, 0, 4.4), "#070707")));
    const message = group(move(bubble(lagoon), { scale: [-0.92, 0.78], pivot: [0, 0] }), dots);
    const chat = place(message, 125, 75, 1, 9);
    return px <= 32 ? chat : group(hero, chat);
  },
  [125, 79, 87],
);
