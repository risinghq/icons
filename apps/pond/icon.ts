import {
  ellipse,
  empty,
  fill,
  group,
  icon,
  linear,
  mirrored,
  move,
  path,
  tile,
} from "../../src/drawing";

const eye = group(
  fill(ellipse(21.5, 50, 25), "#26cd09"),
  fill(ellipse(21.5, 51, 21, 19), linear("#12b209", "#65ec11")),
  fill(ellipse(21.5, 54, 17.5, 18), linear("#fff", "#e1e1e1")),
  fill(ellipse(26.5, 56.5, 9, 9.5), linear("#000", "#12590e")),
  fill(ellipse(28.5, 52.5, 2.6), "white"),
  fill(ellipse(24, 56.5, 1.3), "white"),
);

const ink = "#23ad0b";
const marks = group(
  fill(ellipse(39.5, 17.5, 3.5), ink),
  move(fill(ellipse(46.5, 69.5, 1.5, 2.5), ink), { angle: 12, pivot: [46.5, 69.5] }),
);
const freckles = group(mirrored(marks), fill(ellipse(50, 24, 2.1), ink));
const mouth = move(
  fill(path("M25 50C31 43 36 56 50 56S69 43 76 50C69 47 65 59 50 59S31 47 25 50"), "#15a505"),
  { y: 28 },
);

export default icon(({ px }) =>
  tile(group(mirrored(eye), px > 32 ? freckles : empty(), mouth), {
    background: linear("#27c514", "#60e016"),
  }),
);
