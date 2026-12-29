import { tile, shadow, gradient, type Icon } from "../../src/art";
import { radial, place, face } from "../../src/parts";

export default ((detail) => {
  const ray = '<path fill="url(#sun)" d="M35 26L45 10Q50 2 55 10L65 26Z"/>';
  const body =
    radial(detail === "small" ? 6 : 8, ray) + '<circle cx="50" cy="50" r="31" fill="#ffcd49"/>';
  const sun = gradient("sun", "#ff9352", "#ffcd49") + (detail === "small" ? body : shadow(body));
  return tile(place(sun + face(detail), 50, 50, 1, -12), "#5030a2", "#200f51");
}) satisfies Icon;
