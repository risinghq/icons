import { ellipse, fill, glow, group, icon, path, tile } from "../../src/drawing";

const plumage = glow([0.68, 0.36], 0.55, [0, "#555"], [1, "#070707"]);
const bird = fill(
  path("M14 78L68 24Q78 17 84 29Q74 28 75 35Q79 54 61 63Q49 69 60 78H54Q46 58 38 67L27 78Z"),
  plumage,
);

export default icon(({ px }) =>
  tile(group(bird, fill(ellipse(74.5, 26, px <= 32 ? 3 : 1.15), "white"))),
);
