import { group, linear, glow, repeat } from "./drawing";
import {
  panel,
  place,
  lift,
  box,
  dot,
  ring,
  shape,
  line,
  black,
  snow,
  white,
  rose,
  sky,
} from "./forms";
import { lettering } from "./lettering";

const silver = glow(
  [0.29, 0.28],
  0.74,
  [0, white],
  [0.32, "#c6c8cb"],
  [0.78, "#535052"],
  [1, "#202325"],
);
const pavement = group(
  box(0, 51, 100, 49, 0, "#605962"),
  ...Array.from({ length: 6 }, (_, i) =>
    group(
      ...Array.from({ length: 9 }, (_, j) =>
        box(
          12 * j - (i % 2) * 6,
          52 + i * i * 1.5,
          11,
          3 + 2.4 * i,
          1,
          linear("#efeddf", "#82787c"),
        ),
      ),
    ),
  ),
);
const limbs = "M45 46Q29 39 28 58M53 43Q70 53 77 30M47 63L40 72L42 94M51 63L62 76L55 85";
const walker = group(
  line(limbs, 11, "#302f2d"),
  line(limbs, 8, "#969594"),
  line(limbs, 2, "#d8d6d0"),
  dot(49, 54, 12, silver, 17),
  dot(49, 29, 17, silver),
  dot(77, 29, 5, silver),
);
const donut = group(
  ring(15, 15, 11, 10, "#b46228"),
  ring(15, 14, 11, 8, rose),
  repeat(10, line("M13 3L16 5", 1.7, snow), [15, 15]),
);
const roll = group(
  ...[0, 1, 2, 3, 4].map((i) =>
    dot(77 + 4 * i, 6 + (i - 1) ** 2 * 2, 6, linear("#ffc556", "#934210"), 7),
  ),
);
const melon = group(
  shape("M69 81L94 69Q100 97 69 81Z", "#51942b"),
  shape("M71 80L93 70Q98 91 71 80Z", rose),
  dot(87, 79, 1, black),
  dot(91, 77, 1, black),
);
const clouds = group(dot(29, 23, 17, snow, 5), dot(66, 41, 25, snow, 4), dot(77, 36, 10, snow, 7));
const daylight = linear("#64baff", "#f6ffff");
export const walk = panel(
  daylight,
  clouds,
  pavement,
  donut,
  roll,
  lift(walker, 2, 2),
  dot(16, 80, 10, snow, 11),
  dot(16, 74, 10, "#744329", 4),
  melon,
  ring(84, 64, 7, 4, sky),
);
export const travel = panel(
  daylight,
  clouds,
  donut,
  roll,
  place(melon, 10, 50, 1, -15),
  place(
    group(box(9, 36, 82, 28, 2), lettering("zigzag", 11, 38, 78, 23, 820, black)),
    50,
    51,
    1,
    6,
  ),
  line("M69 76L76 84H90", 9, "#367ba8"),
);
export const street = group(
  clouds,
  place(pavement, 50, 67),
  dot(12, 15, 15, silver),
  dot(94, 19, 16, silver),
  dot(9, 94, 15, silver),
  dot(89, 88, 15, snow),
  ring(89, 88, 14, 2, "#694b28"),
);
