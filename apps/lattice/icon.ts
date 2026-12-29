import { fill, path, group } from "../../src/drawing";
import { mark, orbit } from "../../src/marks";

const core = path(
  "M-23 -13L-13 -23Q0 -12 13 -23L23 -13Q12 0 23 13L13 23Q0 12 -13 23L-23 13Q-12 0 -23 -13Z",
);
const corner = path("M18 -27A7 7 0 1 1 27 -18Z");
const seed = path("M-9 -27.5Q0 -35 9 -27.5Q0 -21 -9 -27.5Z");
export default mark((ink) =>
  group(fill(core, ink), orbit(4, group(fill(corner, ink), fill(seed, ink)))),
);
