import { icon, group, tile, move, stroke, path } from "../../src/drawing";
import { flash } from "../../src/mascots";

export default icon(({ px }) => {
  const ticks = stroke(
    path("M60 11L61 6M78 30L82 27M73 76L78 80M32 81L29 86M13 34L19 36"),
    "#070707",
    { width: 4, cap: "round" },
  );
  return tile(
    group(
      px <= 24 ? group() : ticks,
      move(flash(9, 3.8, 3, "#fff", "#070707", px <= 24), { angle: 6 }),
    ),
    { background: "#23d4ff" },
  );
});
