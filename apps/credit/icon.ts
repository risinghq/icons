import { fill, ellipse, group } from "../../src/drawing";
import { scene, place, mango, lagoon, currency, cloud, phone } from "../../src/characters";

export default scene(
  (px) => {
    const device = place(phone(lagoon), 90, 96, 1.08, 15);
    if (px <= 32) return place(phone(lagoon, place(currency, 0, 0, 1.25)), 90, 96, 1.08, 15);
    return group(
      place(cloud, 55, 68, 1.04),
      device,
      fill(ellipse(131, 116, 25.3), mango),
      place(currency, 130, 116, 0.8),
    );
  },
  [90, 96, 131],
);
