import { fill, path, rect, group } from "../../src/drawing";
import { mark, orbit } from "../../src/marks";

const rim = path("M6 -35Q5 -39 10 -37Q32 -30 37 -9Q38 -5 35 -6Z");
const pointer = path("M-6 -21Q-8 -21 -6 -24L-1 -29Q0 -30 1 -29L7 -23Q8 -21 6 -21Z");
export default mark((ink) =>
  group(fill(rect(-14, -14, 28, 28, 1), ink), orbit(4, group(fill(rim, ink), fill(pointer, ink)))),
);
