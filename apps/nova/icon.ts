import { fill, path, cutout } from "../../src/drawing";
import { mark } from "../../src/marks";

const point = path(
  "M-9 -39L0 -29L8 -39Q18 -17 39 -9L29 0L39 8Q17 18 9 39L0 29L-8 39Q-18 17 -39 9L-29 0L-39 -8Q-17 -18 -9 -39Z",
);
const center = path("M-16 -16Q0 -8 16 -16Q8 0 16 16Q0 8 -16 16Q-8 0 -16 -16Z");
export default mark((ink) => cutout(fill(point, ink), center));
