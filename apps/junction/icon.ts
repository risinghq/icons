import { fill, path, rect, group } from "../../src/drawing";
import { mark, orbit } from "../../src/marks";

const middle = path("M-6 -22H6Q8 -8 22 -6V6Q8 8 6 22H-6Q-8 8 -22 6V-6Q-8 -8 -6 -22Z");
const corner = path("M9 -22H22V-10Q12 -11 9 -22Z");
export default mark((ink) =>
  group(fill(middle, ink), orbit(4, group(fill(corner, ink), fill(rect(-6, -34, 12, 8), ink)))),
);
