import { stroke, path } from "../../src/drawing";
import { mark, orbit } from "../../src/marks";

const arc = path("M-17 -5A19 19 0 1 1 19 -12");
export default mark((ink, px) =>
  orbit(3, stroke(arc, ink, { width: px <= 16 ? 7 : 6, cap: "round" })),
);
