import { cutout, ellipse, group, path, rect, repeat, fill, type Drawing } from "./drawing";
import { burst } from "./construction";
import { dot, line, shape, ring, box, eyes, place, white } from "./forms";
import { lettering } from "./lettering";

const grin = path("M32 46Q31 40 37 42Q50 53 63 42Q69 40 68 46Q51 65 32 46");
const input = [
  cutout(group(repeat(8, dot(50, 20, 11.5), [50, 50]), dot(50, 50, 32)), grin),
  line("M12 57C14 17 55 3 69 22Q83 39 60 58L35 51L38 65Q40 87 52 83L81 76Q94 73 86 52", 9),
  shape("M48 10L90 48H68V100L51 86L65 72L8 84L48 42Z"),
  cutout(
    group(shape("M10 26H90V37L50 64L10 37Z"), shape("M10 48L43 69Q50 74 57 69L90 48V96H10Z")),
    ...[
      [32, 26],
      [68, 26],
      [32, 96],
      [68, 96],
      [10, 75],
      [90, 75],
    ].map(([x, y]) => ellipse(x, y, 9)),
  ),
  shape("M15 74V51Q15 38 27 38H40V54H48V13H73V28H53V38H68Q81 38 81 51V74H53V92H43V82L52 74Z"),
  shape("M5 57L47 19L33 57ZM37 57L50 19L64 57L50 82ZM68 57L54 19L96 57Z"),
];

export const swirl = group(
  repeat(2, shape("M52 48C44 40 48 12 30 13C12 13 5 37 30 45C42 50 47 51 50 55Z")),
  repeat(2, shape("M80 53Q46 39 55 22C60 9 91 5 80 53Z")),
);
const bean = "M17 24C45 -1 83 12 90 50C99 92 36 93 21 78C8 67 8 43 17 24Z";
export const mochi = group(
  cutout(line(bean, 5), ellipse(20, 44, 10)),
  ring(20, 44, 9, 5),
  place(group(eyes(56, 40, 21, 4, white), line("M50 51Q57 57 66 50", 4)), 50, 50, 1, -15),
);
const waving =
  "M28.6 75.4C-4 78.2 12.6 12.1 51.2 10.7C72.5 9.8 94.2 27 89.1 61.2C86.1 84.8 69.8 94.5 56.3 84.7C45 95.2 31.5 91.1 28.6 75.4Z";
const hood =
  "M33.8 69.8C33.8 67.4 33.4 66.8 30.7 68C5.7 77.6 18 19 50.2 17C70.9 15.6 87.2 32.3 83 60.2C80.7 78.8 65.7 89 59 77.1Q57 74.6 54.5 77.8C45 89.3 34.4 83.4 33.8 69.8Z";
const maple = cutout(
  group(dot(50, 49, 42, white, 28), dot(50, 34, 26), shape("M47 70V83H35L34 91H66L63 70Z")),
  rect(25, 33, 11, 23, 6),
  rect(44, 35, 11, 23, 6),
);
const rounded = cutout(
  group(box(14, 16, 70, 69, 17), dot(42, 59, 26), dot(72, 72, 12)),
  ellipse(46, 43, 7, 10),
  ellipse(65, 40, 7, 10),
);
const zip =
  "M30 13H70Q77 13 77 21V37L68 54L77 62V78Q77 84 70 84H30Q23 84 23 78V58L31 43L23 36V20Q23 13 30 13Z";
const soft = [
  maple,
  group(
    cutout(dot(50, 54, 40), ellipse(59, 50, 25, 29)),
    shape("M50 26Q79 20 78 56Q77 69 67 71Q63 45 50 26Z"),
  ),
  line("M56 48C56 31 33 32 33 48Q33 60 45 60H66A21 21 0 0 0 66 18H15V67C15 94 51 97 56 72", 9),
  line("M87 16C34 17 61 82 27 82C4 82 16 51 41 51H79", 11),
  swirl,
  mochi,
  group(
    line(waving, 4.25),
    cutout(
      shape(hood),
      path(
        "M51.2 36.8C50.1 31.9 57.7 30.2 58.8 35.1L60.4 42.4C61.5 47.4 53.9 49 52.8 44ZM62.6 34.3C61.5 29.4 69.1 27.7 70.2 32.6L71.8 39.9C72.9 44.9 65.3 46.5 64.2 41.5ZM36 48L41.1 43.4Q44.1 41 45.8 44.3Q49.7 55.9 61.5 53.9C64.5 53.4 64.7 57.8 62.1 58.1Q49.3 60 42.7 47.7L38.7 51Q35.1 52.8 36 48Z",
      ),
    ),
  ),
  rounded,
  group(
    line(zip, 5),
    shape("M24 18L42 33L24 66H76L58 50L76 18V40L68 54L76 62V83H24V58L31 43L24 36Z"),
  ),
];

export const spiral = group(
  cutout(
    shape(
      "M44 19Q63 21 59 41C96 42 99 81 74 87Q72 57 40 66L30 77Q24 77 29 59C1 52 7 31 30 26Q41 24 44 19Z",
    ),
    ellipse(28, 44, 5),
  ),
  line("M82 60C94 89 53 95 51 77C50 61 74 61 68 75Q66 80 62 76", 6),
);
const fleck = repeat(
  4,
  group(shape("M47 38Q26 35 22 9Q46 11 47 38Z"), shape("M36 49Q12 50 7 25Q32 24 36 49Z")),
);
export const roundFace = cutout(dot(50, 51, 40), ellipse(40, 38, 7, 10), ellipse(60, 35, 7, 10));
export const starFace = cutout(
  fill(burst(12, 43, 31, 3), white),
  ellipse(42, 44, 6, 9),
  ellipse(59, 48, 6, 9),
);
const angular = [
  fleck,
  group(
    line(
      "M10 49L48 10L87 49L72 64L48 41L26 64L11 49L11 66L32 87L48 71L65 87L87 66V49M28 32L37 42L48 31L60 42L70 32",
      7,
    ),
    line("M16 60L32 76L48 60L65 76L83 58", 13),
  ),
  pen(0),
  group(
    cutout(box(10, 20, 80, 35, 17), rect(30, 26, 54, 23, 12)),
    line("M17 56C30 85 72 85 85 56L65 50Q56 71 41 51Z", 6),
  ),
  spiral,
  roundFace,
  line("M15 21H73Q86 21 75 31L49 55L78 84M15 37V80Q15 92 38 68", 10),
  shape(
    "M7 24L37 44Q41 24 60 37Q76 50 82 42L67 30L92 45L90 52Q72 47 65 54L79 74L44 43L78 85L40 54L35 62Z",
  ),
  starFace,
];

function pen(index: number) {
  const loop =
    index === 5 ? "M9 67V51C9 30 36 33 30 48Q28 54 10 54" : "M6 55C6 20 40 23 29 43Q21 55 6 55";
  const end =
    index === 5 ? "M65 64V46Q76 29 86 46V62" : "M64 64L66 41L69 53Q82 32 82 49Q84 69 94 55";
  return group(
    line(loop, 5),
    index < 2
      ? dot(7, 65, 3)
      : index === 5
        ? line("M2 54H9", 5)
        : line(index === 2 ? "M7 64L7 51H1" : index === 3 ? "M6 64V51" : "M2 62H11", 5),
    line("M37 54Q56 54 51 43C45 31 29 59 42 64Q54 69 66 43", 5),
    line(end, index === 4 ? 7 : 5),
  );
}

const symbols: Record<string, Drawing[]> = {
  app3: input,
  app4p: soft,
  app8p: angular,
  app9p: Array.from({ length: 6 }, (_, i) => pen(i)),
};
type Lockup = [
  symbol: Drawing,
  text: string,
  weight: number,
  centerX: number,
  centerY: number,
  scale: number,
  left: number,
  top: number,
  width: number,
  height: number,
  face?: "serif",
];

const lockups: Record<string, Lockup[]> = {
  logo3: [
    [input[0], "Input", 520, 14.6, 49, 0.28, 34.4, 39.6, 53.6, 22.4],
    [input[1], "Input", 520, 16, 49, 0.28, 36.5, 40.6, 58.8, 20.8],
    [input[2], "Input", 520, 14.6, 47, 0.25, 33.3, 40.6, 53.6, 22.4],
    [input[3], "Input", 520, 18.2, 47.2, 0.245, 39, 40, 54.7, 23],
    [input[4], "Input", 520, 14, 48, 0.26, 32.3, 40.1, 52.6, 21.9],
    [input[5], "Input", 520, 18.5, 50, 0.29, 40.6, 41.7, 53.6, 19.8],
  ],
  logo4p: [
    [maple, "Maple", 650, 14.5, 49, 0.28, 35.4, 41.1, 62, 21.4],
    [soft[1], "polyester", 550, 11, 49, 0.21, 25.5, 42.2, 71.4, 15.6],
    [soft[2], "Peerbound", 570, 8.3, 50, 0.17, 18.75, 43.2, 78.6, 13, "serif"],
    [soft[3], "flow", 650, 16.7, 50, 0.31, 35.9, 38, 59.4, 24],
    [swirl, "Nibi", 750, 16, 49, 0.37, 44.8, 39, 50, 18.8],
    [mochi, "mochi", 740, 13, 49.5, 0.27, 33.9, 40.6, 62.5, 14.6],
    [rounded, "apptics", 520, 11.5, 49, 0.25, 27, 38.5, 69.3, 21.4],
    [soft[8], "zipper", 680, 11.7, 49, 0.28, 27.6, 38, 68.8, 22.9],
  ],
  logo8p: [
    [angular[0], "Omma", 630, 12.5, 49.7, 0.25, 29.7, 41.7, 66.7, 16.7],
    [angular[1], "WenLaunch", 480, 11, 50, 0.2, 25, 45.3, 72.4, 10.4],
    [angular[3], "ooble", 300, 15, 50, 0.28, 33.9, 41.1, 62.5, 18.2],
    [spiral, "KREE8", 900, 18, 50, 0.33, 38, 41.7, 57.3, 17.7],
    [roundFace, "Flooben", 670, 10.7, 49, 0.214, 26.6, 43.75, 69.8, 12],
    [angular[6], "Ranked AI", 430, 9, 49, 0.18, 24, 42.7, 72.9, 13],
    [angular[7], "Betaroo", 610, 15.5, 50, 0.25, 33.3, 43.75, 64, 13],
    [starFace, "apptics", 530, 15, 50, 0.26, 31.25, 41.1, 65.6, 19.8],
  ],
};

export function signature(id: string) {
  const [prefix, number] = id.split("-");
  const index = Number(number) - 1;
  const lockup = lockups[prefix]?.[index];
  if (!lockup) return symbols[prefix]?.[index];
  const [symbol, text, weight, x, y, scale, left, top, width, height, face] = lockup;
  return group(
    place(symbol, x, y, scale),
    lettering(text, left, top, width, height, weight, white, face),
  );
}
