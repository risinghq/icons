import { ellipse, fill, group, icon, linear, path, repeat, shadow, tile } from "../../src/drawing";

const petal = fill(path("M50 42C34 26 42 15 51 9Q65 24 50 42Z"), "#ffefaa");
const center = fill(ellipse(50, 50, 6), "#ffaf52");

export default icon(({ px }) => {
  const flower = group(repeat(px <= 32 ? 6 : 9, petal), center);
  return tile(px <= 32 ? flower : shadow(flower), { background: linear("#7345b9", "#2c1164") });
});
