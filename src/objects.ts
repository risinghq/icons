import { travel, walk, street } from "./postcards";
import {
  group,
  linear,
  move,
  clip,
  ellipse,
  stroke,
  rect,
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
  sun,
  rose,
  roundLight,
  boltPath,
  pupil,
  rainbow,
} from "./forms";
import { burst, softLight } from "./construction";
import { lettering } from "./lettering";
import { objective } from "./optics";
import { sprite } from "./construction";
import { speechFace, bites, blob, candy, squash } from "./faces";
import { nocturne } from "./badges";

const grape = linear("#35027e", "#1b0534");
const pink = linear("#fd5aff", "#9a00e8");
const flame = linear("#ff3b09", "#ff9200");
const ocean = linear("#3ffaff", "#0665ff");
const metal = linear(white, "#727282");
const gold = linear("#ffe56b", "#c56800");
const ice = linear("#eaf7ff", "#adddf5");
const jet = shape(
  "M46 71V27Q50 7 54 27V48L75 64V69L54 58V74L63 81V84L50 80L37 84V81L46 74V58L25 69V64L46 48Z",
  snow,
);
export const runway = panel(
  night,
  box(42, -1, 16, 63, 0, linear("#ffce18", "#107db8")),
  ring(50, 69, 23, 4, "#38363c"),
  dot(50, 69, 21, night),
  place(jet, 50, 65, 0.55),
);
export const blast = panel(
  white,
  ring(50, 50, 28, 6, "#ffccb8"),
  dot(50, 50, 25, roundLight(white, "#ffe0d9")),
  line("M38 57V36Q65 36 65 62M42 58V45Q56 46 56 61", 4, linear("#64f5d5", "#ff91d3")),
);
export function pin(ink: Paint, center: Paint) {
  return group(
    shape("M50 83L28 66C-5 39 31 2 62 17Q92 27 78 57Q75 65 50 83", ink),
    dot(50, 40, 20, center),
  );
}

export const location = panel(
  ice,
  ...Array.from({ length: 14 }, (_, i) =>
    dot((i * 29) % 105, (i * 61) % 104, 14, roundLight(white, i % 2 ? "#758693" : "#cea361")),
  ),
  lift(pin(metal, snow)),
  place(ring(50, 50, 20, 3, "#acacad"), 50, 40, 0.93),
);
export const limePin = panel(lime, pin(black, white), eyes(50, 40, 16, 6));
export const pastry = panel(
  lime,
  ring(45, 44, 23, 5, black),
  dot(45, 44, 21),
  ring(53, 58, 26, 5, black),
  dot(53, 58, 24),
  dot(40, 52, 13),
  bites(48, 37, 4, black),
);
export const lemon = panel(
  lime,
  shape("M0 82L34 23V46L51 24V53H87Q85 69 67 70Q45 72 42 100H0Z", night),
);
export const stripes = panel(
  lime,
  place(
    group(
      box(18, 41, 8, 18, 2, black),
      box(30, 34, 8, 32, 2, black),
      dot(46, 50, 4, black),
      dot(57, 50, 4, black),
      box(65, 34, 8, 32, 2, black),
      box(77, 41, 8, 18, 2, black),
    ),
    50,
    50,
    1,
    -15,
  ),
);
export const calendar = panel(
  linear("#33caff", "#4426eb"),
  place(box(17, 24, 61, 55, 10, "#bdeaff77"), 45, 49, 1, -15),
  lift(shape("M31 78V27Q31 20 38 20H63L82 39V78Q82 84 74 84H37Q31 84 31 78", snow)),
  box(40, 49, 15, 22, 2, sky),
  box(59, 49, 15, 9, 2, sky),
  box(59, 62, 15, 9, 2, sky),
);
export const pixelSticker = panel(
  night,
  box(5, 5, 90, 90, 20, linear("#515151", "#252525")),
  place(
    fill(
      sprite(
        [
          "....##########",
          "...##........#",
          "...#.#########",
          "...#.##.#.####",
          "...#.##.#.####",
          "####.#########",
          "#..#.#########",
          "#.############",
          "#............#",
          "##...........#",
          ".##..........#",
          "..############",
        ],
        5,
      ),
      snow,
    ),
    50,
    50,
    1,
    -11,
  ),
);
export const booklet = panel(
  linear("#1800d6", "#ab49ff"),
  place(box(27, 22, 57, 73, 3, "#ade0ff77"), 50, 50, 1, 27),
  lift(
    place(
      group(
        box(22, 14, 52, 68, 3, ice),
        box(25, 18, 46, 38, 2, sky),
        place(shape(boltPath, gold), 48, 37, 0.48),
        line("M30 64H64M30 70H50", 3, "#8fc7ef"),
      ),
      50,
      50,
      1,
      13,
    ),
  ),
);
const pixelBolt = fill(
  sprite(
    [
      "....#####",
      "...#####.",
      "..#####..",
      ".#####...",
      "..#####..",
      "...###...",
      "..###....",
      ".###.....",
      "##.......",
    ],
    5,
  ),
  gold,
);
const panda = group(dot(50, 48, 23), dot(40, 45, 11), dot(60, 45, 11), bites(50, 45, 4, black));
const redFace = panel(
  "#ff282b",
  place(group(line(blob, 12, black), shape(blob), bites(51, 44, 7, black)), 49, 47, 0.8, 17),
);
const head = group(
  dot(50, 51, 31, ocean, 27),
  place(dot(50, 24, 8, ocean, 16), 48, 51, 1, 20),
  place(dot(50, 24, 7, ocean, 13), 48, 51, 1, 46),
  pupil(40, 48, 11),
  pupil(60, 51, 11),
);
const scholar = group(
  line("M34 67L27 74M64 67L74 74M43 73V85M58 73V85", 8, snow),
  dot(50, 69, 15, snow),
  shape("M24 42L25 17L50 27L55 18C94 32 85 74 50 69Q14 65 19 36Z", snow),
  line("M17 55L71 35", 4, black),
  ...[42, 67].map((x) =>
    group(dot(x, 41, 11, snow), ring(x, 41, 11, 2, black), ring(x, 41, 6, 2, violet)),
  ),
  dot(57, 56, 5, black, 3),
);
const shutter = group(
  ...["#fa2853", "#fa7623", "#ffc32b", "#79c520", "#32acf4", "#9141ec"].map((ink, i) =>
    move(shape("M52 15Q72 17 81 31H42Z", ink), { angle: i * 60 }),
  ),
  dot(50, 50, 11, night),
  dot(57, 44, 4),
);
const kitty = group(
  dot(50, 51, 44, "#8588f7", 32),
  ...[-42, 0, 42].map((a) => place(dot(50, 14, 7, "#8686f5", 14), 50, 50, 1, a)),
  pupil(35, 52, 8),
  pupil(65, 52, 8),
  place(smile(), 50, 55, 0.21),
);
const crystal = group(
  shape("M20 51L50 21L80 51L50 85Z", violet),
  shape("M20 51L50 21L50 60Z", sky),
  shape("M50 60L80 51L50 85Z", pink),
  dot(67, 36, 10, snow),
);
const gleaming = group(
  dot(50, 50, 33, sun),
  pupil(42, 42, 7),
  pupil(58, 42, 7),
  dot(50, 56, 5, black, 4),
);
const slash = group(
  box(22, 35, 20, 18, 0, ocean),
  box(45, 19, 12, 58, 0),
  box(62, 40, 12, 30, 0, metal),
);
const cube = group(
  shape("M26 68V30L50 17L77 30V70L50 84Z", linear("#daeaff", "#ffe5dd")),
  shape("M29 40L50 51V74L29 62Z", night),
);
const grid = group(
  ...Array.from({ length: 7 }, (_, i) =>
    line(`M${i * 16} 0v100M0 ${i * 16}h100`, 0.6, "#5b91c81f"),
  ),
);
const octopus = group(
  dot(50, 43, 26, snow),
  pupil(38, 54, 6),
  pupil(62, 54, 6),
  line("M45 62Q33 85 21 74M51 65V83M57 62Q65 85 79 74", 6, snow),
);
const feather = group(shape("M16 44L83 18L55 48H74L43 81V64H16Z", snow), eyes(31, 52, 9, 3, sky));
const cup = group(
  dot(50, 54, 30, snow, 27),
  dot(50, 38, 31, snow, 10),
  dot(50, 38, 27, "#813a29", 7),
  gleam(82, 24, 4),
);
const ripple = group(
  dot(50, 50, 34, snow),
  dot(50, 50, 26, linear("#fc3453", "#eedbff")),
  box(22, 50, 56, 2, 1, white),
);
const boltTile = group(
  box(12, 12, 76, 76, 13, "#572700"),
  ring(50, 50, 39, 2, gold),
  pixelBolt,
  gleam(26, 37, 6),
  gleam(75, 63, 6),
);
const page = group(
  box(0, 23, 100, 77, 0, snow),
  ...[42, 59, 76, 93].map((y) => line(`M0 ${y}H100`, 1, "#dddbf1")),
  line("M16 23V100", 1, "#f6cad9"),
);
const pinwheel = group(
  shape("M23 26L50 53L24 77H40L62 52L42 26Z", snow),
  shape("M55 42L68 26H82L63 49Z", ocean),
  shape("M53 63L66 77H81L61 54Z", lime),
);
const buffalo = group(
  shape("M48 32Q36 10 22 18L40 42M52 32Q65 10 78 18L58 42", metal),
  shape("M42 31C16 26 -8 29 21 42Q36 46 37 76Q50 90 63 76Q64 46 79 42C108 29 84 26 58 31Z", snow),
  shape("M46 72H54L50 77Z", night),
  line("M50 77V80", 2, black),
);
const pinSmall = place(pin(sky, ice), 73, 34, 0.42);
const comet = group(
  dot(40, 38, 5, grape),
  dot(49, 34, 5, grape),
  shape("M20 61Q19 48 38 39C67 26 79 52 74 83Q47 109 20 75Z", linear("#4507ad", "#310575")),
  place(eyes(53, 59, 13, 4.8, snow), 50, 50, 1, -16),
);
const shell = "M25 51C23 37 39 27 53 34C74 4 77 48 62 64C49 80 27 72 25 51Z";
const rainbowPin = group(pin(ocean, snow), eyes(51, 42, 14, 4, violet));
const enamel = linear("#936bff", "#f4e1ff");
const magenta = linear("#d102b2", "#f62bfb");
const tinyDumbbell = group(
  box(21, 44, 58, 12, 3, metal),
  ...[24, 76].map((x) => box(x - 9, 33, 18, 34, 4, night)),
);
const emerald = linear("#78d83b", "#00942a");

export const objects: Record<number, Drawing> = {
  1: redFace,
  2: panel(gold, lift(boltTile)),
  3: panel(night, grid, lift(rainbowPin)),
  4: panel(
    "#241d69",
    shape("M54 86L29 58C0 12 80 -6 76 43Q74 57 58 65L70 75Z", linear("#6244ff", "#17f2df")),
    pupil(42, 39, 9),
    pupil(57, 39, 9),
  ),
  5: speechFace("#67c3ff"),
  6: panel(linear("#6bbaff", "#4027d4"), grid, lift(scholar)),
  7: panel(
    grape,
    place(
      group(
        dot(50, 59, 31, linear("#6950fa", "#8feaff"), 22),
        dot(39, 34, 14, linear("#ffbd38", "#8155fb"), 22),
        dot(62, 34, 14, linear("#ffbd38", "#8155fb"), 22),
        eyes(43, 63, 13, 3, white),
      ),
      50,
      50,
      1,
      19,
    ),
  ),
  9: panel(white, shutter),
  11: panel(white, lift(gleaming)),
  13: panel(
    night,
    dot(50, 49, 38, linear("#9429ef", "#ffbd27")),
    shape("M0 81L50 57L100 81V100H0Z", night),
    lift(jet),
  ),
  21: panel(violet, dot(50, 81, 23, grape, 6), head),
  22: panel("#a735ff", dot(50, 50, 34), dot(50, 50, 29, black), place(panda, 46, 47, 0.79, 13)),
  23: pastry,
  24: panel(
    "#4d9cff",
    box(0, 0, 44, 40, 0, flame),
    box(34, 0, 51, 40, 0, "#ffce3e"),
    box(0, 35, 30, 70, 0, violet),
    box(85, 0, 18, 67, 0, emerald),
    box(21, 20, 62, 57, 0, black),
    lettering("tr", 26, 25, 52, 43, 930),
  ),
  25: panel(
    rose,
    lift(objective([45, 54], 29, "#4c9bdf", "#0c2963")),
    ring(45, 54, 29, 4, snow),
    gleam(72, 27, 11),
  ),
  26: squash(),
  27: panel(snow, lift(kitty)),
  28: walk,
  29: panel(
    linear("#fff", "#edf5ff"),
    clip(
      group(
        dot(52, 50, 48, sky),
        dot(36, 55, 37, enamel),
        dot(82, 29, 23, linear("#ffe668", "#ff7eae")),
        dot(84, 71, 27, linear("#c0ff58", "#fff797")),
        comet,
      ),
      ellipse(53, 50, 32, 40),
    ),
  ),
  30: panel(
    night,
    box(13, 12, 74, 54, 10, roundLight("#4ab329", "#111")),
    place(jet, 48, 38, 0.7, 90),
    ...[26, 42, 58, 74].map((x) => dot(x, 79, 6, x === 74 ? lime : black)),
  ),
  31: panel("#1e1234", softLight([50, 54], [41, 42], "#ea2398"), crystal),
  32: panel(night, lift(gleaming)),
  33: panel(night, place(slash, 50, 50, 1, 43)),
  34: panel(
    white,
    grid,
    line("M48 27H36Q21 27 21 42V61Q21 75 38 75H52Q70 75 70 54Q70 75 81 75", 8, sky),
    eyes(42, 61, 18, 4, sky),
    pinSmall,
  ),
  35: travel,
  36: panel(
    snow,
    lift(shape("M0 0H100V42L50 69L0 42Z", snow)),
    objective([70, 32], 18, "#519def", "#172039"),
  ),
  37: panel(magenta, lift(place(tinyDumbbell, 50, 50, 1, -43)), gleam(28, 26, 9), gleam(76, 77, 6)),
  38: panel(snow, place(candy(), 50, 50, 0.76, 45)),
  39: panel("#1ddc99", pin(black, white), eyes(50, 40, 16, 6)),
  40: panel(
    pink,
    shape("M19 68L34 27L49 40L58 20L85 70Q62 83 19 68", snow),
    bites(52, 52, 6, pink),
  ),
  41: panel(sun, lift(octopus)),
  43: panel(
    "#341866",
    box(1, 1, 98, 98, 23, linear("#ffffff", "#b966ec")),
    box(6, 6, 88, 88, 18, linear("#190333", "#281070")),
    repeat(4, line("M19 33V25Q19 19 25 19H33", 5, ice)),
    softLight([50, 50], [40, 40], "#732eff"),
    shape("M50 25Q54 44 75 50Q54 54 50 75Q44 54 25 50Q44 44 50 25Z", ocean),
  ),
  44: lemon,
  45: panel(
    "#82fc33",
    lift(
      group(
        dot(51, 50, 29, black),
        dot(56, 48, 22),
        shape("M20 80L34 55L58 68Z", black),
        lettering("”", 45, 39, 22, 16, 900, black),
      ),
    ),
  ),
  46: panel(
    "#3675ff",
    shape("M23 28Q50 47 77 28Q76 50 60 55L55 74H45L40 55Q24 49 23 28Z", snow),
    line("M23 28Q50 47 77 28Q76 50 60 55L55 74H45L40 55Q24 49 23 28Z", 7, black),
    line("M31 48Q50 59 69 48", 5, black),
  ),
  47: panel(
    black,
    box(4, 4, 92, 92, 18, linear("#ffe6af", "#9095a3")),
    street,
    stroke(rect(5, 5, 90, 90, 19), black, { width: 4 }),
    stroke(rect(3, 3, 94, 94, 20), white, { width: 2 }),
    lift(
      group(
        shape("M50 82L33 62A25 25 0 1 1 67 62Z", sky),
        dot(50, 43, 15, "#205dbb"),
        dot(50, 44, 13, "#e2d8d1"),
      ),
    ),
  ),
  49: panel(night, fill(burst(8, 35, 23), flame), place(smile(black, 8), 40, 44, 0.4, -22)),
  50: panel(sky, feather),
  51: squash(true),
  52: panel(
    "#19cf69",
    line("M38 28C4 78 40 74 62 74Q80 72 67 53Q82 32 60 28M51 51H67", 7),
    shape("M31 22L48 24L43 42Z"),
  ),
  53: panel(night, cube),
  54: panel(snow, fill(burst(8, 33, 24), enamel), bites(50, 47, 4, white)),
  62: panel("#134abc", pinwheel),
  63: panel(
    sky,
    lift(
      group(
        box(23, 44, 12, 19, 0, ice),
        box(42, 21, 12, 42, 0),
        box(61, 33, 12, 30, 0),
        shape("M16 70H84Q50 107 16 70", snow),
      ),
    ),
  ),
  64: panel(
    emerald,
    lift(shape("M13 38L48 14L74 24L37 33ZM15 46L53 60L67 87ZM63 66L79 24L84 59L69 82Z", snow)),
  ),
  65: panel(
    night,
    place(fill(burst(5, 30, 11), snow), 50, 42),
    shape("M28 73L50 64L72 73V82L55 76V88H45V76L28 82Z", flame),
  ),
  66: panel(
    ice,
    rainbow(),
    nocturne(black),
    dot(65, 25, 12, "#cdeaff"),
    eyes(44, 49, 13, 4, white),
  ),
  68: panel("#252525", line("M25 69Q45 87 70 70", 4), lettering("shh", 17, 28, 66, 34, 620)),
  72: panel(
    snow,
    grid,
    pin(violet, violet),
    place(fill(burst(5, 13, 6), white), 50, 40),
    dot(50, 92, 9, pink),
  ),
  75: classroom("2 × 2 = ?", false),
  78: classroom("2 × 2 = 5", true),
  93: panel(
    snow,
    lift(shape("M11 45L50 13L90 45H57L50 64L43 45Z", violet)),
    line("M30 65L26 80H74L70 65", 4, metal),
    dot(50, 72, 11, emerald, 5),
  ),
  105: panel(night, lift(buffalo)),
  108: panel(snow, lift(shape("M21 79L50 26L79 79L50 68Z", violet)), lift(dot(50, 15, 11, snow))),
  110: panel(
    gold,
    lettering("2 × 3 = ?", 13, 14, 74, 16, 800, "#512900"),
    ...["6", "8", "3", "4"].map((n, i) =>
      group(
        box(
          13 + (i % 2) * 39,
          36 + Math.floor(i / 2) * 26,
          34,
          22,
          5,
          i === 0 ? emerald : "#824424",
        ),
        lettering(n, 25 + (i % 2) * 39, 40 + Math.floor(i / 2) * 26, 10, 13),
      ),
    ),
  ),
  111: panel(grape, box(13, 15, 74, 8, 4, snow), cup),
  112: panel(
    violet,
    page,
    line("M36 51L48 65L79 29", 5, violet),
    lift(
      place(
        group(
          box(43, -9, 14, 45, 4, gold),
          shape("M43 34H57L50 52Z", "#deb28e"),
          shape("M47 46H53L50 52Z", black),
        ),
        62,
        47,
        1,
        39,
      ),
      2,
      2,
    ),
  ),
  113: panel(ice, rainbow(), lettering("BIP", 12, 35, 76, 31, 900, "#09112c")),
  114: panel("#ffeac6", lift(ripple)),
  115: panel(pink, shape("M18 42Q50 56 82 42Q50 111 18 42"), line("M51 14Q62 22 47 28T50 38", 4)),
  116: panel("#ff6640", eyes(48, 28, 19, 5, white), line("M29 47Q40 71 60 47Q64 98 32 72", 9)),
  119: panel(
    "#ff6363",
    place(shape(shell, black), 52, 54, 1.07),
    line(shell, 7, black),
    shape(shell),
    place(
      group(dot(38, 44, 5.5, black), dot(47, 44, 5.5, black), dot(37, 43, 1.5), dot(46, 43, 1.5)),
      50,
      50,
      1,
      12,
    ),
  ),
  120: panel(
    sky,
    place(
      lift(
        group(
          box(20, 23, 61, 53, 11, linear("#6da7cd", "#75320d")),
          box(20, 28, 61, 19, 9, "#ffffff66"),
          box(33, 34, 25, 25, 6, "#ffca8777"),
        ),
      ),
      50,
      50,
      1,
      -20,
    ),
  ),
};

function classroom(question: string, choice: boolean) {
  return panel(
    linear("#ffc06b", "#734021"),
    box(6, 7, 88, 86, 17, linear("#507e26", "#253b18")),
    box(9, 10, 82, 80, 15, choice ? linear("#69ac32", "#376615") : "#2a662a"),
    lettering(question, 16, 19, 68, 17, 800),
    choice
      ? line("M40 103L54 85", 7, snow)
      : group(box(7, 79, 86, 7, 1, gold), box(54, 75, 24, 4, 1, snow)),
    ...[0, 1].map((i) =>
      group(
        choice
          ? lift(dot(29 + i * 41, 66, 16, i === 0 ? emerald : rose), 2, 3)
          : box(13 + i * 41, 49, 32, 21, 3, i === 1 ? emerald : "#457441"),
        choice && i === 0
          ? line("M22 66L27 71L36 59", 3)
          : lettering(choice ? "×" : ["8", "4"][i], 23 + i * 41, choice ? 59 : 53, 12, 13),
      ),
    ),
  );
}
