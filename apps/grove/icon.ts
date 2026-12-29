import { stroke, path, ellipse, group } from "../../src/drawing";
import { mark } from "../../src/marks";

const veins = path(
  "M0 -32V32 M0 30 Q0 4 32 -1 M0 30 Q0 4 -32 -1 M0 12 Q0 -12 24 -20 M0 12 Q0 -12 -24 -20",
);
export default mark((ink, px) => {
  const line = { width: px <= 16 ? 6 : 5 };
  return group(stroke(ellipse(0, 0, 32.4), ink, line), stroke(veins, ink, line));
});
