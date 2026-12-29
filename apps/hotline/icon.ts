import { fill, path, ellipse, group } from "../../src/drawing";
import { ink, lime, line, sticker } from "../../src/stickers";

const call = path(
  "M17 35Q23 27 28 34L35 41Q38 44 34 49Q31 53 35 57L43 65Q47 69 52 65Q56 62 60 65L66 71Q71 76 63 80C39 97 2 55 17 35Z",
);
const chat = path(
  "M42 26Q42 15 53 15H74Q84 15 84 26V42Q84 51 74 51H61L54 57Q50 61 50 51Q42 50 42 42Z",
);
const art = group(fill(call, "#9949f6"), fill(chat, lime));
export default sticker(
  [call, chat],
  group(art, ...[53, 63, 73].map((x) => fill(ellipse(x, 33, 3.3), ink))),
  group(art, line("M54 33H72")),
);
