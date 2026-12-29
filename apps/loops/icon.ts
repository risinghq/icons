import { stroke, path } from "../../src/drawing";
import { mark, orbit } from "../../src/marks";

const loop = path("M-27 0 C-45 -19 -19 -45 0 -27 C17 -3 -17 -3 0 -27");
export default mark((ink, px) =>
  orbit(4, stroke(loop, ink, { width: px <= 16 ? 5 : 3.6, cap: "round" })),
);
