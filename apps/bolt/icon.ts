import { fill, path } from "../../src/drawing";
import { mark, orbit } from "../../src/marks";

const pair = path("M5 -28L21 -34L18 -18L34 -21L28 -5L8 -2L11 -11L2 -8Z");
export default mark((ink) => orbit(4, fill(pair, ink)));
