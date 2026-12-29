import { fill, rect, move, group, icon, glow, tile } from "../../src/drawing";
import { mint, hash, lift } from "../../src/relief";

const base = move(
  fill(rect(12, 12, 76, 76, 24), glow([0.6, 0.8], 0.85, [0, "#27c48b"], [1, "#238654"])),
  { angle: 17 },
);
export default icon(({ px }) =>
  tile(group(base, lift(hash("#faffff", 25, 0.76, -2, -3), px)), { background: mint }),
);
