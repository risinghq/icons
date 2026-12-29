import { fill, path, ellipse, group } from "../../src/drawing";
import { scene, place, ocean, mango, line, phone, sparkle } from "../../src/characters";

const alert = fill(
  path("M83 52Q84 26 111 28L126 30Q151 33 147 59L144 87Q144 92 138 87Q124 77 105 76Q85 75 83 52Z"),
  mango,
);
const check = line("M-11 0L-5 9L11 -5", 6);
export default scene(
  (px) => {
    const device = place(phone(ocean), 79, 98, 1, -7);
    if (px <= 32) return place(phone(ocean, place(check, 0, 0, 1.35)), 79, 98, 1, -7);
    return group(
      device,
      alert,
      place(check, 115, 52),
      place(sparkle(11), 138, 107),
      fill(ellipse(125, 121, 4), "white"),
    );
  },
  [79, 98, 118],
);
