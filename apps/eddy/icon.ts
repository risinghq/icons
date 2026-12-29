import { fill, group, path } from "../../src/drawing";
import { mark } from "../../src/marks";

const top = path("M-18 -10C-19 -36 18 -36 18 -12Q18 2 5 6Q-1 -11 -18 -10Z");
const left = path("M-2 1C-14 -15 -39 -2 -33 17Q-23 39 -2 23Q-8 12 -2 1Z");
const right = path("M-1 10Q16 10 21 -6C43 1 37 32 14 29Q-1 26 -1 10Z");
export default mark((ink) => group(fill(top, ink), fill(left, ink), fill(right, ink)));
