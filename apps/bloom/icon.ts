import { tile, shadow, type Icon } from "../../src/art";
import { radial } from "../../src/parts";

export default ((detail) => {
  const petal = '<path d="M50 42C34 26 42 15 51 9Q65 24 50 42Z" fill="#ffefaa"/>';
  const flower =
    radial(detail === "small" ? 6 : 9, petal) + '<circle cx="50" cy="50" r="6" fill="#ffaf52"/>';
  return tile(detail === "small" ? flower : shadow(flower), "#7345b9", "#2c1164");
}) satisfies Icon;
