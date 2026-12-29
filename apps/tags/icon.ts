import { fill, path, ellipse, group } from "../../src/drawing";
import { ink, pink, yellow, line, sticker } from "../../src/stickers";

const back = path("M24 19L17 42Q15 48 19 54L34 80Q38 86 45 81L68 70Z");
const tag = path(
  "M23 29Q23 17 34 17H51Q57 17 62 22L82 42Q89 49 81 56L61 76Q54 83 47 75L27 55Q23 51 23 45Z",
);
export default sticker(
  [back, tag],
  group(
    fill(back, pink),
    fill(path("M23 49L50 76L42 81Z"), ink),
    fill(tag, yellow),
    fill(ellipse(39, 33, 5), ink),
    line("M54 63L69 48"),
  ),
);
