import { fill, path, ellipse, move, group, icon, glow, linear, tile } from "../../src/drawing";
import { mint, chart, lift } from "../../src/relief";

const bell = path(
  "M17 64Q17 58 24 54Q29 50 29 38A22 22 0 0 1 73 38Q73 50 80 55Q86 62 82 69Q81 72 76 72H23Q17 72 17 64Z",
);
const shell = move(
  fill(bell, glow([0.5, 0.7], 0.7, [0, "#16b978"], [0.65, "#51e093"], [1, "#effff3"])),
  { angle: -16 },
);
const knobs = group(fill(ellipse(46, 17, 5), "#fff"), fill(ellipse(55, 73, 11), "#fff"));
export default icon(({ px }) =>
  tile(
    group(
      knobs,
      lift(shell, px),
      lift(move(chart(linear("#fff", "#c1f6d2")), { scale: 0.86, x: -2, y: -3, angle: -15 }), px),
    ),
    { background: mint },
  ),
);
