import { fill, path, rect, group } from "../../src/drawing";
import { ink, sticker } from "../../src/stickers";

const pole = rect(20, 17, 7, 65, 3.5);
const flag = path("M40 35H76Q85 35 78 43L71 53L79 64Q84 71 75 71H51Q40 71 40 62Z");
const fabric = path("M26 22H51Q60 22 60 31V58H26Z");
export default sticker(
  [pole, flag, fabric],
  group(
    fill(flag, "#ced2ff"),
    fill(path("M40 56H60L42 68Q40 66 40 56"), ink),
    fill(fabric, "#9949f6"),
    fill(pole, ink),
  ),
);
