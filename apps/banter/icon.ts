import { fill, path, group } from "../../src/drawing";
import { ink, pink, lime, line, sticker } from "../../src/stickers";

const front = path(
  "M16 29Q16 16 28 16H60Q72 16 72 28V52Q72 62 62 62H42L33 70Q28 75 27 62Q16 62 16 52Z",
);
const back = path("M44 40H74Q85 40 85 50V67Q85 75 76 75Q76 85 70 80L64 75H53Q44 75 44 66Z");
const art = group(
  fill(back, lime),
  fill(path("M44 60H66L46 72Q44 71 44 67Z"), ink),
  fill(front, pink),
);
export default sticker(
  [front, back],
  group(art, line("M31 32H57M31 45H44")),
  group(art, line("M30 37H57", 8)),
);
