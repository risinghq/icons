import { empty, fill, group, icon, path, rect, stroke } from "../../src/drawing";

export default icon(({ px }) => {
  const ink = "#71717b";
  const width = px <= 16 ? 8 : 6;
  const table = path(
    "M24 17H19Q10 17 10 26V76Q10 85 19 85H81Q90 85 90 76V26Q90 17 81 17H76M10 51H90M50 51V85",
  );
  const bottom = px <= 16 ? empty() : fill(rect(12, 53, 76, 30, 6), "#d6d6dd");

  return group(
    bottom,
    stroke(table, ink, { width, cap: "round" }),
    stroke(path("M50 8V35M36.5 21.5H63.5"), ink, { width: width + 1, cap: "round" }),
  );
});
