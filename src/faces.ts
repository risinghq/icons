import { compose, scene } from "./scene";
import {
  group,
  linear,
  glow,
  move,
  clip,
  path,
  cutout,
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
  roundLight,
  rim,
  cloudPath,
  ghostPath,
  pupil,
  rainbow,
} from "./forms";
import { burst, softLight } from "./construction";
import { spiral } from "./signatures";

const berry = linear("#ff91b3", "#4532ff");
const midnight = linear("#29035d", "#0d021d");
const cheek = "M19 58C4 39 29 18 49 24C80 5 96 48 81 70Q71 88 45 84Q24 88 19 58Z";
export const blob = "M19 66C3 47 43 1 66 15C96 27 82 85 58 84Q30 93 19 66Z";
const apple = "M39 80C6 82 13 5 50 29C90 21 88 73 59 83Q48 86 39 80Z";
export function bites(x: number, y: number, r: number, ink: Paint) {
  return group(
    ...[-1, 1].map((side) =>
      cutout(
        dot(x + side * r * 1.35, y, r, ink, r * 1.36),
        path(`M${x + side * r * 1.35} ${y}l${2 * r} -3v13Z`),
      ),
    ),
  );
}

const appleFace = panel(
  linear("#fc6834", "#ff413c"),
  shape("M54 34Q53 14 49 19Q61 14 57 31M60 28Q60 13 81 19Q72 31 60 28", snow),
  lift(
    group(
      shape(apple, linear(white, "#ffd2cc")),
      place(bites(43, 46, 7, "#a53a29"), 50, 50, 1, 15),
    ),
  ),
);
const wing =
  "M13 53C7 20 37 29 39 22Q54 7 72 20C97 30 82 43 80 47C88 72 64 88 43 82C15 82 7 65 13 53Z";
export function candy(ink: Paint = berry) {
  return group(
    shape(wing, ink),
    clip(
      group(
        softLight([30, 80], [53, 62], "#0958ff"),
        softLight([54, 45], [44, 38], "#ff5bb9"),
        softLight([74, 20], [34, 28], "#ffed55"),
      ),
      path(wing),
    ),
  );
}

export const dropFace = group(
  shape(blob, linear("#c6d6ff", "#584aff")),
  place(group(line("M38 44L44 40Q47 52 61 52", 5), eyes(63, 38, 11, 4, white)), 50, 50, 1, -12),
);
const flame = "M20 66C7 47 20 38 30 35Q27 15 47 25Q74 6 68 33Q92 32 77 49C90 78 41 99 20 66Z";
export function pudding(blue: boolean) {
  const body = group(
    shape(flame, linear("#ffdc4c", "#004bfe")),
    clip(
      group(softLight([48, 41], [48, 38], "#ff599b"), softLight([57, 25], [30, 21], "#ffa664")),
      path(flame),
    ),
    lift(line("M31 47Q38 58 54 51", 7, snow), 2, 3),
  );
  return panel(
    blue ? linear("#84e2ff", "#0644b1") : linear(white, "#e1eaff"),
    blue ? lift(dot(50, 54, 37, sky)) : group(),
    place(body, 50, blue ? 42 : 50, blue ? 0.84 : 1),
  );
}

export function frog(green: boolean) {
  const ink = green ? "#0ca500" : "#018afa";
  const deep = green ? "#001d00" : "#090a3b";
  const socket = group(dot(28, 43, 19, ink), dot(28, 43, 15), pupil(31, 44, 13, deep));
  return panel(
    roundLight(green ? "#7dff00" : "#003781", green ? "#12ad00" : "#0046c6"),
    shape("M13 69Q17 52 34 27Q50 -4 67 27L87 64C101 97 7 92 13 69Z", ink),
    socket,
    move(socket, { scale: [-1, 1] }),
    line("M44 56Q50 63 56 56", 3, deep),
    dot(50, 82, 22, "#ffffff22", 5),
  );
}

export function sprout() {
  return group(
    line("M50 27L41 14M50 27L59 14", 5, "#539807"),
    dot(50, 55, 33, sun),
    pupil(40, 46, 8),
    pupil(60, 46, 8),
    place(smile(), 50, 52, 0.57),
  );
}

export function buddy(hue: string) {
  return panel(
    linear(hue, "#f0d3ff"),
    lift(
      group(
        line(beanBody, 6),
        shape(beanBody, roundLight("#ef99ff", "#ad00fd")),
        place(
          group(pupil(44, 44, 6), pupil(64, 44, 6), place(smile(black, 8), 53, 53, 0.38)),
          50,
          50,
          1,
          -15,
        ),
      ),
    ),
    ring(21, 45, 9, 3),
    dot(21, 45, 7.5, linear(lime, "#5df0ff")),
  );
}

const beanBody = "M19 55C14 25 59 6 77 40Q95 76 50 78Q22 82 19 55Z";
export function squash(blue = false) {
  const body = "M6 63Q18 8 32 19T53 31Q87 15 89 32Q92 68 68 99H2Z";
  return panel(
    blue ? linear("#ff9a24", "#6317be") : linear("#ff7222", "#ee4104"),
    place(
      group(
        shape(body, blue ? "#7755fc" : "#ffcc23"),
        dot(32, 58, 14),
        dot(54, 58, 14),
        dot(33, 58, 6, "#532210"),
        dot(54, 58, 6, "#532210"),
        dot(36, 55, 3),
        dot(57, 55, 3),
        line("M20 41L25 39M63 40L68 41", 5, "#532210"),
        dot(43, 72, 4, "#ed7124"),
      ),
      50,
      49,
      1.1,
      blue ? 0 : 22,
    ),
  );
}

export function iceGhost() {
  const hood =
    "M24.7 72C22 57 17 34 26.5 25C37 10.7 65 12.7 74 27C81 37 78 56 74.3 72Q72.9 81 61 79Q59 78 56 80Q50 85 42 80Q40 78 37 79Q26 81 24.7 72Z";
  const glass =
    "M31 2Q33 8 37 8H63Q68 8 70 2C91 2 97.5 10 97.5 28V71C97.5 89 89 97 72 97H27C10 97 2.5 89 2.5 71V28C2.5 10 10 2 31 2Z";
  const iris = glow([0.52, 0.86], 0.87, [0, "#b55cf5"], [0.61, "#6726bf"], [1, "#100961"]);
  return panel(
    linear("#300995", "#9147f6"),
    shape(glass, {
      kind: "linear",
      stops: [
        [0, "#5148ef"],
        [0.14, "#626ff7"],
        [0.76, "#bbbcff"],
        [1, "#a2a3f7"],
      ],
    }),
    rim(glass, "#3630c3aa", 4, 4),
    softLight([49, 82], [44, 14], "#5929c8"),
    group(
      shape(hood, {
        kind: "linear",
        stops: [
          [0, "#f5eaff"],
          [0.76, "#a051ff"],
          [1, "#c489ff"],
        ],
      }),
      rim(hood, white, 4.2, 4.8),
      rim(hood, white, 2, 1.4),
      dot(34.5, 41.8, 6, iris, 7.6),
      dot(51.2, 41.8, 6, iris, 7.6),
    ),
  );
}

export function sunny() {
  return panel(
    "#ff790c",
    dot(50, 76, 59, roundLight("#ffe343", "#ff8418")),
    pupil(35, 42, 12),
    pupil(65, 42, 12),
    place(smile(black, 3), 50, 55, 1.1),
    dot(80, 86, 4, "#ff8513"),
    dot(92, 81, 4, "#ff8513"),
  );
}

function cartoonEyes(x: number, y: number, gap: number, r: number, ry: number) {
  return group(
    ...[-1, 1].map((side) => {
      const cx = x + (side * gap) / 2;
      return cutout(
        dot(cx, y, r, black, ry),
        path(`M${cx} ${y}l${-r * 1.4} ${-ry * 0.5}v${ry * 0.82}Z`),
      );
    }),
  );
}

export function paperFace(bg: Paint, outline: string) {
  const fluff =
    "M21.5 53C20 45 22 39 27 43Q28 27 36.5 31.5Q43 14 55 30Q63 19 71 39C78 28 84 67 73 55Q72 72 61 68Q56 87 44 71Q37 79 30.5 63C25 70 21.5 60 21.5 53Z";
  return panel(
    bg,
    line(fluff, 9.5, outline),
    shape(fluff),
    place(cartoonEyes(52.5, 42, 11, 3.7, 6), 50, 50, 1, -6),
  );
}

function panda() {
  const body = "M25.5 70A29.6 29.6 0 1 1 74 70Q79 79 72 83L62 79Q50 85 37 79L29 83Q22 83 25.5 70Z";
  return panel(
    "#ffde02",
    ...[-1, 1].map((side) =>
      group(dot(50 + side * 22, 31, 17, black), dot(50 + side * 22, 31, 12)),
    ),
    line(body, 10, black),
    shape(body),
    cartoonEyes(50, 43.5, 24, 6, 7.2),
    shape("M45 50Q50 52 55 50Q50 61 45 50", black),
  );
}

const skull = group(
  line(ghostPath, 6, black),
  shape(ghostPath, linear(white, "#ffe0e2")),
  bites(53, 49, 6, black),
);
const purpleFace = panel(
  night,
  clip(
    group(
      rainbow(),
      softLight([42, 65], [49, 55], "#eb1d96"),
      softLight([28, 83], [59, 34], "#1157ff"),
    ),
    path("M29 20H63Q79 20 79 37V69Q76 87 58 72C29 92 9 58 29 40Q12 33 29 20"),
  ),
  eyes(56, 40, 16, 6),
);
const starburst = panel(night, clip(candy(), burst(13, 41, 27, 7)), eyes(50, 47, 15, 5));
const kiwi = panel(
  "#a3ee62",
  lift(dot(50, 45, 44, roundLight("#ffbf73", "#9e4d27"))),
  dot(58, 15, 41, linear("#b8ff59", "#6bc146"), 24),
  dot(58, 13, 15, "#e0ff83", 10),
  repeat(9, dot(50, -1, 2, black, 4), [58, 17]),
  pupil(35, 55, 8),
  pupil(65, 55, 8),
  place(smile(), 50, 63, 0.27),
);
const weight = panel(
  linear("#11092a", "#a538ff"),
  place(
    lift(
      group(
        box(18, 24, 64, 58, 13, linear(white, "#d1bbe9")),
        dot(50, 23, 17, "#240f38", 11),
        line("M50 26V17", 3),
        place(smile("#291047", 8), 50, 48, 0.75),
      ),
    ),
    50,
    50,
    1,
    12,
  ),
);
const blueGhost = panel(
  sky,
  lift(dot(50, 82, 56, roundLight("#24adfc", white))),
  place(eyes(54, 60, 26, 9, linear(white, "#beeaff")), 50, 50, 1, -10),
);
const chat = panel(
  sky,
  dot(18, 98, 22, snow),
  dot(80, 5, 21, "#acddff"),
  lift(
    group(
      line(ghostPath, 11),
      line(ghostPath, 5, "#078bdc"),
      shape(ghostPath, linear(white, "#c7ecff")),
      place(
        group(line("M38 49L42 46Q44 58 55 56", 3, "#007dc9"), eyes(58, 40, 9, 3, "#007dc9")),
        50,
        50,
        1,
        -15,
      ),
    ),
  ),
);
export const speechFace = (bg: Paint) =>
  panel(
    bg,
    line("M18 77Q9 21 48 21C91 21 89 79 45 72L25 79Z", 15, black),
    shape("M18 77Q9 21 48 21C91 21 89 79 45 72L25 79Z"),
    place(bites(48, 57, 6, black), 50, 50, 1, 180),
  );
const beanEyes = group(
  dot(50, 51, 32, black),
  dot(57, 48, 27, lime),
  line("M30 36Q13 23 43 18Q52 16 51 29", 6, black),
  bites(63, 46, 5, black),
);

export const faces: Record<string, Drawing> = {
  "3-1": panel(
    midnight,
    place(candy(), 50, 52, 1, -18),
    ...[0, 1, 2].map((i) => dot(20 + i * 7, 59 + i * 9, 4, "#5955ee")),
    dot(43, 58, 4, black, 6),
  ),
  "3-2": panel(
    white,
    lift(dot(49, 50, 34, sun)),
    shape("M16 18Q41 9 59 23L28 33", "#ffcb57"),
    place(group(pupil(40, 43, 10), pupil(60, 43, 10)), 50, 50, 1, -14),
  ),
  "3-4": panel(
    midnight,
    softLight([50, 54], [51, 51], "#7f09f4"),
    lift(
      group(
        place(shape(cloudPath, snow), 50, 56, 0.84),
        place(bites(48, 61, 6, "#2e1263"), 50, 50, 1, -15),
      ),
    ),
  ),
  "3-6": panel(
    linear("#006aff", "#0830e9"),
    lift(shape("M18 77C-5 1 99 -6 84 55Q77 80 31 85L45 65L18 82L36 47Z", snow)),
  ),
  "3-7": panel(
    white,
    lift(
      group(
        place(box(15, 16, 70, 70, 21, linear("#728aff", "#ff9226")), 50, 50, 1, -10),
        place(box(29, 30, 42, 39, 10), 50, 50, 1, -10),
        place(group(box(41, 41, 6, 18, 3, black), box(53, 41, 6, 18, 3, black)), 50, 50, 1, -11),
      ),
    ),
  ),
  "3-8": panel(
    "#103900",
    ring(50, 32, 21, 8, "#53bd18"),
    lift(group(box(16, 31, 68, 55, 24, linear("#a4ff74", white)), eyes(50, 50, 14, 5, "#154a00"))),
  ),
  "3-9": panel(
    sky,
    lift(
      shape(
        "M29 39Q4 15 36 19H65Q82 21 82 45V73Q78 91 61 76Q28 95 20 70Q15 51 29 39",
        roundLight("#079aff", white),
      ),
    ),
    eyes(55, 45, 16, 6, white),
  ),
  "3-12": panel(
    linear("#0920f8", "#7fc5ff"),
    lift(
      shape(
        "M21 55C-3 -1 105 -1 80 54Q96 78 77 68Q78 91 62 73Q51 96 43 75Q23 95 27 69Q10 81 21 55",
        snow,
      ),
    ),
    bites(44, 42, 10, "#202ece"),
  ),
  "6-1": pudding(false),
  "6-2": starburst,
  "6-4": frog(false),
  "6-5": panel(snow, dropFace),
  "6-6": kiwi,
  "6-8": panel("#67ff25", place(skull, 47, 48, 0.81, -23)),
  "9-1": blueGhost,
  "9-2": buddy("#cee8ff"),
  "9-3": panel(
    linear(white, "#dfe8bd"),
    line(
      "M22 60C8 36 35 8 47 30C61 9 88 27 80 52Q77 63 63 59Q51 86 36 74Q15 88 16 70M47 55H48",
      6,
      "#728532",
    ),
  ),
  "9-4": weight,
  "9-5": frog(true),
  "9-7": chat,
  "9-9": panel(sky, lift(line("M20 45L32 62L50 33L67 65L80 41", 12, snow))),
  "9-10": panel(
    snow,
    lift(
      line(
        "M26 58C10 37 33 31 33 41C30 8 74 13 69 38Q91 36 79 57M26 58Q74 40 69 66Q67 73 51 73",
        7,
        "#242424",
      ),
    ),
  ),
  "app6-1": sunny(),
  "app7-1": appleFace,
  "app7-4": pudding(true),
  "app7-5": iceGhost(),
  "app7-6": purpleFace,
  "app7-7": panel(
    linear(white, "#ede5d8"),
    line("M15 46L28 63L42 31L57 64L72 33L83 47", 10, night),
  ),
  "app7-8": panel(
    violet,
    shape("M0 0H50L40 24Q38 33 61 26Q72 49 80 36L97 0H100V86Q58 83 7 54L0 56"),
    place(group(eyes(52, 52, 50, 5, violet), place(smile(violet, 12), 52, 57, 0.5)), 50, 50, 1, 18),
  ),
  "app11-2p-1": place(compose(scene(spiral, false), ["#087b00"]), 49, 46, 1.22),
  "app13-1": squash(),
  "app14-4": speechFace(lime),
  "app14-5": panel(lime, beanEyes),
  "app14-6": panel(
    lime,
    place(
      group(
        line(cheek, 10, black),
        line(cheek, 5, lime),
        shape(cheek, black),
        eyes(51, 49, 10, 5, white),
        eyes(52, 48, 10, 1.8),
      ),
      50,
      50,
      0.88,
      -27,
    ),
  ),
  "app14-9": panel(
    lime,
    place(
      group(
        line(cheek, 9, black),
        line(cheek, 4, lime),
        shape(cheek, black),
        shape("M32 29L46 73L78 34Z", lime),
        eyes(56, 38, 10, 4),
      ),
      50,
      50,
      0.85,
      -10,
    ),
  ),
  "app15p-1": panel(white, dot(50, 50, 29, "#000"), box(56, 42, 5, 5, 0), box(65, 42, 5, 5, 0)),
  "12-3": panel(
    white,
    lift(
      shape(
        "M36 16C45 22 16 25 15 52C13 94 84 92 86 52C86 29 61 11 36 16Z",
        linear("#ffda70", "#ff5900"),
      ),
    ),
    dot(50, 46, 25, white, 15),
    bites(51, 46, 5, "#40160c"),
  ),
  "12-4": panel("#4f0cff", repeat(16, dot(50, 7, 2, "#844aff")), sprout()),
  "12-6": paperFace("#fa00db", black),
  "12-7": panda(),
};
