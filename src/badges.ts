import {
  group,
  linear,
  move,
  clip,
  ellipse,
  path,
  cutout,
  fill,
  repeat,
  type Drawing,
  type Paint,
} from "./drawing";
import {
  dot,
  box,
  line,
  shape,
  ring,
  place,
  lift,
  panel,
  gleam,
  eyes,
  smile,
  white,
  black,
  lime,
  night,
  snow,
  sky,
  violet,
  rose,
  roundLight,
  cloudPath,
  ghostPath,
  rainbow,
} from "./forms";
import { burst, softLight } from "./construction";
import { objective } from "./optics";
import { camera, cameraLayers } from "./camera";

const grape = linear("#412171", "#090632");
const dusk = linear("#2a0742", "#4408a0");
const coral = linear("#ff38c6", "#ff3459");
const pearl = linear("#e2fbff", "#a07aff");
const mist = linear("#c5fbff", "#fcd8ee");
const mint = linear("#40ebc3", "#00b553");
const gold = linear("#fff18a", "#ef7c00");
const indigo = linear("#27044c", "#07266d");
const cyan = linear("#8cffff", "#2275ff");
const feather = linear(white, "#bc76d8");
const still = linear("#383838", "#0a0a0a");
export const chalk = linear("#fff", "#ddd");
export const streak = group(line("M25 50H74M42 32L32 68M66 32L56 68M30 40H77M28 60H73", 6));
export const barChart = group(
  ...[0, 1, 2].map((i) =>
    lift(box(21 + i * 21, i === 1 ? 21 : 35, 15, i === 1 ? 49 : 35, 7, snow), 3, 2),
  ),
  ...[0, 1, 2, 3, 4].map((i) => dot(24 + i * 13, 81, 3, "#3c132e")),
);
export const graph = line("M34 59L45 38L57 49Q68 22 84 20", 6);
const lensRing = group(ring(48, 49, 31, 7, snow), line("M70 71L83 84", 7, snow));
const tick = line("M30 54L44 67L80 23", 12, linear(lime, "#2ab100"));
const note = lift(place(box(19, 23, 57, 55, 11, snow), 50, 50, 1, -12));
const speech = "M25 75C-6 44 28 3 62 16C97 25 93 64 72 76L72 86L57 80Q39 85 25 75Z";
const bubble = (ink: Paint) => shape(speech, ink);
const happy = group(dot(44, 45, 7, sky, 9), line("M35 59Q45 67 56 59", 6, sky));
const faceplate = group(
  shape("M-4 -5H104V78L92 70Q51 97 10 70L-4 79Z", snow),
  eyes(50, 55, 51, 5, sky),
  shape("M35 59Q50 62 65 59Q52 84 35 59", sky),
  shape("M36 0V24L50 16L64 24V0", sky),
);
export const folded = group(
  shape("M19 31L39 12L77 10L90 43L58 90L16 81Z", linear("#416aff", "#61afff")),
  shape("M19 31L39 12L31 84L16 81Z", linear("#224dee", "#032281")),
  shape("M19 31L77 10L47 30L58 90L31 85Z", linear("#4135ff", "#0650cc")),
  shape("M47 30L77 10L90 43L58 90Z", linear("#dcfcff", "#409fff")),
);
const network = line("M-4 71L29 47L55 58L83 27L108 19", 4, linear("#642aff", "#ff904e"));
const pages = group(
  ...["#ff8963", "#02dddc", snow].map((ink, i) =>
    lift(box(9, 9 + 14 * i, 82, 55, 13, i === 2 ? linear(white, "#828282") : ink), 2, 2),
  ),
  ...Array.from({ length: 7 }, (_, i) => box(28 + i * 7, 13, 4, 9, 1, black)),
  dot(50, 64, 9, night),
  dot(56, 58, 3),
  line("M51 53L54 50", 2, black),
);
const duck = group(
  dot(50, 50, 39, "#34025280"),
  shape("M46 36V24C47 12 79 26 80 47Q78 88 30 75L28 70H52V65H24L18 50H56Q68 45 59 36Z", feather),
  dot(52, 28, 2, "#390451"),
  shape("M43 28V36H26Q26 32 43 28", gold),
);
const prism = group(
  line("M16 43L35 24H65L84 43L50 79Z M33 57L50 25L67 57M50 27V57", 5, mist),
  dot(50, 59, 6, mist),
);
const crossing = group(
  line("M19 30Q39 29 51 51Q64 72 81 70M19 70Q38 72 51 49Q63 29 81 30", 9, snow),
);
const blocks = group(
  box(15, 17, 30, 29, 8, mist),
  box(52, 17, 35, 29, 8, snow),
  box(15, 53, 30, 29, 8, mist),
  box(52, 53, 35, 29, 8, pearl),
  box(34, 35, 29, 30, 14, mist),
);
function coin(x: number, y: number, r: number) {
  return group(
    dot(x, y, r, linear("#ffff8d", "#e88611")),
    dot(x, y, r * 0.73, roundLight("#87460d", "#431900")),
    ring(x, y, r * 0.82, r * 0.085, "#ffbd3d"),
  );
}
const hub = group(
  coin(50, 50, 31),
  shape("M35 44L43 48L50 39L57 48L65 44L62 60H38Z", gold),
  gleam(50, 52, 3, "#663400"),
  eyes(50, 54, 16, 1.2, "#8e5200"),
  ...[-1, 1].map((side) =>
    group(
      coin(50 + side * 30, 50 - side * 31, 10),
      gleam(50 + side * 30, 50 - side * 31, 4, gold),
      gleam(50 + side * 38, 50 - side * 14, 6, snow),
    ),
  ),
  shape("M12 13L19 6L28 13L26 23L16 20Z", sky),
  shape("M72 81L76 74L86 74L91 82L84 91L76 91Z", linear("#ed8ae5", "#ebc5ff")),
);
const pulse = "M6 46H21Q25 46 32 28Q39 17 44 40Q50 58 56 34Q63 13 69 26L78 44H95V50H6Z";
const ripple = group(
  dot(50, 50, 37, linear("#ffd8cc", "#9064ff")),
  cutout(
    box(8, 22, 84, 56, 0, "#19012d"),
    path(pulse),
    path("M9 52H23L33 70Q38 76 44 59Q49 43 56 64Q63 83 69 68L76 52H91V85H9Z"),
  ),
);
const flare = group(
  ...[0, 1, 2].map((i) => box(48, 63 + i * 7, 4, 4, 1)),
  dot(50, 39, 23, roundLight("#fffff0", "#ffa348")),
  dot(50, 64, 56, linear("#7915e2", "#250048"), 13),
  line("M20 85H80", 1, "#1acdff"),
  gleam(50, 85, 5, "#0cbcee"),
);
const bow = group(
  cutout(dot(50, 43, 37, mist, 21), ellipse(50, 43, 17)),
  shape("M20 80L47 41H49L39 80ZM53 41H56L80 80H61Z", linear("#ffccab", "#a549fd")),
);
const check = group(note, lift(tick, 2, 2));
const flames = shape("M44 16C70 28 61 52 72 39C102 93 19 98 20 62C18 44 43 38 44 16", snow);
const star = group(
  shape("M19 81V28Q19 17 29 17H71Q81 17 81 28V81L50 65Z", snow),
  place(fill(burst(5, 24, 12), rose), 50, 44, 0.9),
);
const jewel = group(
  box(18, 18, 64, 64, 12, linear("#a880c6", "#543971")),
  box(26, 26, 48, 48, 10, dusk),
  gleam(50, 50, 16, gold),
);
const sail = group(
  line("M18 70V28Q35 24 35 39Q68 28 82 57L75 61L28 68Z", 7, pearl),
  line("M31 61L51 39L59 49L82 19", 7),
);
const iridescent = linear("#83d6ff", "#ff96ec");
const petals = group(
  dot(39, 31, 16, "#ea8af8"),
  dot(60, 31, 16, "#ff77f2"),
  dot(39, 69, 16, "#995af9"),
  dot(60, 69, 16, "#b680ff"),
  place(ring(61, 31, 19, 6, "#2a084c"), 50, 50),
  ring(39, 69, 19, 6, "#25024a"),
);

export function nocturne(color: Paint) {
  return group(
    shape("M24 75L24 45Q25 16 55 21Q69 24 73 40L80 70Q81 83 65 77Q55 91 43 81Q21 87 24 75", color),
    eyes(41, 48, 12, 4, black),
  );
}

export const moonGhost = panel(
  linear("#19275c", "#101730"),
  nocturne(iridescent),
  dot(65, 25, 12, "#172552"),
  dot(65, 25, 7, "#dcf6ff"),
);
export const starlit = panel(
  night,
  clip(rainbow(), path(ghostPath)),
  eyes(41, 46, 12, 4),
  gleam(82, 17, 9, snow),
);
export function bezel(flat: boolean) {
  const lens = group(
    dot(50, 50, 29, snow),
    dot(50, 50, 25, roundLight("#656a61", "#141419")),
    gleam(50, 50, 18, snow),
  );
  return panel(
    flat ? night : iridescent,
    box(2, 2, 96, 96, 23, still),
    flat ? ring(50, 50, 31, 2, black) : group(),
    lift(lens),
    flat ? dot(83, 16, 4, violet) : group(),
  );
}

export const badges: Record<number, Drawing> = {
  1: panel(
    night,
    place(
      group(
        line(ghostPath, 17, iridescent),
        line(ghostPath, 10, black),
        shape(ghostPath, snow),
        eyes(48, 46, 14, 4),
      ),
      50,
      50,
      0.72,
      -10,
    ),
  ),
  2: panel(linear(white, "#bcf0ff"), lift(folded)),
  3: panel(coral, lift(prism)),
  4: panel(linear("#ffad46", "#ff5156"), lift(crossing)),
  5: panel(
    linear("#ffabdb", "#755eff"),
    softLight([90, 0], [90, 90], "#fff897"),
    softLight([2, 30], [70, 70], "#ef387e"),
    lift(blocks),
  ),
  6: panel(dusk, softLight([50, 50], [70, 80], "#961aff"), lift(duck)),
  7: panel(
    mint,
    lift(
      group(
        move(bubble(snow), { angle: 88 }),
        line("M29 59Q37 48 47 48H67L52 34M67 48L52 63", 7, "#0dc489"),
      ),
    ),
  ),
  8: panel(
    night,
    lift(dot(36, 61, 22, plumLight())),
    lift(dot(65, 61, 22, mint)),
    lift(dot(50, 46, 21, linear(white, "#ffffff20"), 30)),
  ),
  9: panel(grape, petals),
  10: panel(
    linear("#0cecf3", "#1466ff"),
    lift(
      place(
        group(
          box(17, 17, 66, 66, 17, linear("#1e8ab5", "#0041a8")),
          line("M37 32V56M53 32V56M30 40H62M30 50H62", 6),
          place(smile(white, 8), 48, 62, 0.53),
        ),
        50,
        50,
        1,
        16,
      ),
    ),
  ),
  11: panel(violet, lift(sail)),
  12: panel(
    grape,
    repeat(4, line("M15 35V26Q15 15 25 15H35", 6, iridescent)),
    gleam(50, 50, 26, cyan),
  ),
  13: starlit,
  14: panel(dusk, lift(jewel)),
  15: panel(
    "#170c27",
    repeat(
      2,
      group(
        ...["#47248f", "#af508c", "#ff8b6c", "#ffdf78", "#6ac8ff", "#4136ae"].map((color, i) =>
          shape(`M50 50L${9 + i * 13} -2h14Z`, color),
        ),
        dot(11, 26, 3, "#332343"),
        dot(13, 60, 3, "#332343"),
      ),
    ),
    objective([50, 50], 29, "#459edd", "#35153f"),
    ring(50, 50, 29, 6, linear("#ffffff", "#9da3b6")),
  ),
  16: panel(
    linear("#34df62", "#23aa39"),
    dot(50, 50, 41, night),
    ring(50, 50, 39, 2, "#2d3032"),
    lift(hub),
  ),
  17: panel(linear("#ffb692", "#d661ff"), lift(shape("M22 73L35 27H80L70 61H40L34 73Z", snow))),
  19: panel(sky, place(bubble("#193594"), 37, 62, 0.69), lift(group(bubble(snow), happy))),
  20: panel(night, pages),
  21: panel(
    violet,
    lift(place(bubble(snow), 50, 50, 1, 65)),
    place(
      group(
        eyes(50, 45, 34, 6, violet),
        dot(50, 45, 6, violet),
        place(smile(violet, 8), 50, 57, 0.58),
      ),
      50,
      50,
    ),
  ),
  22: panel(
    linear("#ffb244", "#ff3542"),
    place(bubble(snow), 65, 61, 0.7),
    lift(bubble(linear("#a7430f", "#411313"))),
    lift(line("M33 62L45 45L57 51L77 22", 8)),
  ),
  23: panel(
    night,
    lift(shape("M55 9L10 55H43V91L90 41H55Z", linear("#7c16ff", "#f9c900"))),
    box(29, 46, 53, 14, 7, coral),
  ),
  24: panel(sky, lift(faceplate)),
  25: panel(coral, place(note, 41, 57, 1, -17), check),
  26: moonGhost,
  27: panel(
    sky,
    dot(50, 36, 25, gold),
    ring(50, 36, 17, 5, "#804100"),
    gleam(50, 36, 10, "#7c4000"),
    box(0, 64, 100, 36, 0, gold),
    box(0, 74, 100, 9, 0, "#893d07"),
    box(38, 63, 24, 25, 6, gold),
    dot(50, 73, 5, "#68300b"),
  ),
  28: panel(
    linear("#ffa13a", "#ff3854"),
    lift(shape("M15 26H42L53 40L65 26H87L50 77H29L42 57Z", snow)),
  ),
  30: bezel(false),
  31: panel("#1a033a", clip(ripple, ellipse(50, 50, 37)), gleam(85, 17, 8, mist)),
  32: panel(indigo, softLight([50, 35], [65, 65], "#d369f7"), flare),
  33: panel(night, bow),
  34: bezel(true),
  35: panel(night, box(5, 5, 90, 90, 19, linear("#af008a", "#ff6700")), barChart),
  36: panel(
    night,
    box(10, 15, 80, 68, 15, still),
    network,
    ...[
      [29, 47],
      [55, 58],
      [83, 27],
    ].map(([x, y]) => lift(dot(x, y, 7, snow))),
  ),
  37: panel(
    violet,
    softLight([15, 90], [80, 80], "#ffd966"),
    softLight([100, 70], [70, 90], "#18cdea"),
    lift(group(lensRing, graph)),
  ),
  38: panel(rose, lift(star)),
  39: panel(
    grape,
    lift(place(shape(cloudPath, iridescent), 50, 55, 0.8)),
    lift(place(shape(cloudPath, linear("#fff4ff", "#f0ceee")), 50, 44, 0.8)),
  ),
  40: panel(mint, lift(flames), place(smile(sky, 14), 49, 57, 0.48)),
  41: panel(sky, place(bubble("#1256bc"), 34, 66, 0.62), lift(group(bubble(snow), happy))),
  42: camera(cameraLayers.palette),
};
function plumLight() {
  return linear("#8e19fe", "#ff58a9");
}
