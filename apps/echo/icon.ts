import { stroke, path } from "../../src/drawing";
import { mark } from "../../src/marks";

const arcs = path("M27 -16A31 31 0 1 0 22 22 M4 -2 C9 7 25 9 32 -2");
export default mark((ink) => stroke(arcs, ink, { width: 8, cap: "round" }));
