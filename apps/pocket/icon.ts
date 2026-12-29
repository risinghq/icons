import { fill, path, ellipse, rect, group } from "../../src/drawing";
import { ink, pink, lime, sticker } from "../../src/stickers";

const base = rect(17, 21, 56, 48, 8);
const cash = path("M21 40L52 19Q54 16 56 20L69 42Z");
const cover = path("M17 29Q17 37 26 37H75Q84 37 84 46V73Q84 82 74 82H30Q17 82 17 69Z");
export default sticker(
  [base, cash, cover],
  group(fill(base, ink), fill(cash, lime), fill(cover, pink), fill(ellipse(71, 59, 5), ink)),
);
