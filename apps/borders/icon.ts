import { fill, group, icon, rect, stroke } from "../../src/drawing";
export default icon(({ ink = "#333336" }) => {
  const dots = [15, 29, 43, 57, 71, 85].flatMap((x) =>
    [17, 85].map((y) => fill(rect(x - 3, y - 3, 6, 6), ink)),
  );
  const panel = rect(15, 41, 70, 21, 1);
  return group(
    ...dots,
    ...[12, 82].flatMap((x) => [26, 72].map((y) => fill(rect(x, y, 6, 6), ink))),
    fill(panel, "#ccc"),
    stroke(panel, ink, { width: 7 }),
  );
});
