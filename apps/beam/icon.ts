import { stroke, path } from "../../src/drawing";
import { mark } from "../../src/marks";

const cloud =
  "M-16.7 -16.7A17 17 0 0 1 16.7 -16.7A17 17 0 0 1 16.7 16.7A17 17 0 0 1 -16.7 16.7A17 17 0 0 1 -16.7 -16.7Z";
export default mark((ink) =>
  stroke(path(cloud + " M-12 -4Q0 5 12 -4"), ink, { width: 7.5, cap: "round" }),
);
