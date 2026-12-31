import { fill, group, icon, move, path, tile } from "../../src/drawing";

const awning = path(
  "M22 6H78Q82 6 84 10L95 34A15 15 0 0 1 65 36A15 15 0 0 1 35 36A15 15 0 0 1 5 34L16 10Q18 6 22 6Z",
);
const bubble = path(
  "M12 58Q24 63 35 54Q50 66 65 54Q76 63 88 58V68Q88 82 74 82H46L26 97V82Q12 82 12 68Z",
);

// A tab has no room for a tile, so the mark fills it. This teal holds on a light and a dark tab.
const mark = group(fill(awning, "#f2711c"), fill(bubble, "#10857c"));
const onTeal = group(fill(awning, "#ff9a3d"), fill(bubble, "#fbf7f0"));

export default icon(({ px }) =>
  px <= 32 ? mark : tile(move(onTeal, { scale: 0.62, y: 0.5 }), { background: "#0b4a47" }),
);
