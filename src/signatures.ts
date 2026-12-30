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
const waving = "M31 80C-1 84 8 34 32 18C60 -3 96 17 89 61Q85 94 58 85Q38 100 31 80Z";
export const wave = group(
  line(waving, 4),
  cutout(shape(waving), ellipse(50, 56, 4)),
  dot(50, 56, 5),
);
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
    line(waving, 4),
    cutout(
      place(shape(waving), 50, 50, 0.82),
      path(
        "M51 36Q50 31 56 32Q59 32 60 42Q60 48 54 47ZM62 34Q61 29 67 30Q70 30 71 40Q71 46 65 45ZM36 50L42 43Q45 41 47 45Q51 55 62 54Q66 56 62 58Q49 60 43 48L39 52Z",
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
const names: Record<string, string[]> = {
  logo3: Array(6).fill("Input"),
  logo4p: ["Maple", "polyester", "Peerbound", "flow", "Nibi", "mochi", "apptics", "zipper"],
  logo8p: ["Omma", "WenLaunch", "ooble", "KREE8", "Flooben", "Ranked AI", "Betaroo", "apptics"],
};
const spans: Record<string, number[]> = {
  logo3: [29, 29, 30, 30, 26, 31],
  logo4p: [30, 24, 19, 34, 33, 27, 23, 25],
  logo8p: [27, 21, 29, 33, 22, 22, 28, 27],
};

export function signature(id: string) {
  const [prefix, number] = id.split("-");
  const i = Number(number) - 1;
  if (!prefix.startsWith("logo")) return symbols[prefix]?.[i];
  const text = names[prefix][i],
    width = spans[prefix][i];
  const icon =
    symbols[prefix.replace("logo", "app")][
      i + Number((prefix === "logo8p" && i >= 2) || (prefix === "logo4p" && i >= 6))
    ];
  const height = width * (text === "Input" ? 0.87 : 0.75);
  return group(
    place(icon, width / 2 + 1, 50, width / 90),
    lettering(
      text,
      width + 4,
      50 - height / 2,
      94 - width,
      height,
      ["ooble", "Ranked AI", "WenLaunch"].includes(text) ? 440 : 700,
    ),
  );
}
