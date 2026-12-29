import {
  ellipse,
  empty,
  fill,
  group,
  icon,
  linear,
  move,
  path,
  rect,
  stroke,
  type Drawing,
  type Paint,
} from "./drawing";

export const ocean = linear("#1ba2fa", "#116098");
export const mango = linear("#ff7621", "#f8ff32");
export const lagoon = linear("#1ba6f8", "#00f3a3");
export const tide = linear("#00f49b", "#1a9ff6");
const ink = "#060606";

export function place(part: Drawing, x: number, y: number, scale = 1, angle = 0) {
  return move(part, { pivot: [0, 0], x, y, scale, angle });
}

export function scene(compose: (px: number) => Drawing, focus: [number, number, number]) {
  return icon(({ px }) => {
    const [x, y, span] = px <= 32 ? focus : [96, 96, 192];
    const scale = 100 / span;
    return place(compose(px), 50 - x * scale, 50 - y * scale, scale);
  });
}

export const line = (data: string, width: number) =>
  stroke(path(data), ink, { width, cap: "round" });

type Mood = "bright" | "laugh" | "left" | "right" | "closed";
function eye(mood: Mood, px: number) {
  if (mood === "closed") return line("M-5 2Q0 -5 5 2", 4);
  if (mood === "left" || mood === "right") {
    const profile = fill(path("M-5 0A5.5 7 0 1 1 -5 3L1 2Z"), ink);
    return mood === "left" ? profile : move(profile, { scale: [-1, 1], pivot: [0, 0] });
  }
  return group(
    fill(ellipse(0, 0, 5.5), ink),
    px > 32 ? fill(ellipse(-3, -3, 2), "white") : empty(),
  );
}

export function expression(mood: Mood, px: number, wide = false) {
  const pupil = eye(mood, px);
  const smile = wide
    ? "M-11 17Q0 28 11 17"
    : mood === "laugh"
      ? "M-11 13C-10 29 10 29 11 13"
      : "M-8 13Q0 22 8 13";
  return group(place(pupil, -8, 0), place(pupil, 8, 0), line(smile, px <= 32 ? 6 : 5));
}

export function shades(px: number) {
  const pair = fill(path("M-16 -4H16C15 6 5 9 0 -1C-3 7 -14 8 -16 -4Z"), ink);
  const shine = fill(path("M-11 1L-7 -3H-6L-10 2Z M5 1L9 -3H10L6 2Z"), "white");
  return group(pair, px > 32 ? shine : empty());
}

export const currency = line("M7 -10H-3A5 5 0 0 0 -3 0H3A5 5 0 0 1 3 10H-6M0 -10V-15M0 10V15", 4.5);
export const bolt = fill(
  path("M-7 4C-17 9 -10 -10 3 -16Q10 -19 4 -10L0 -4C17 -7 8 6 -4 16Q-10 20 -5 11L-2 4Z"),
  ink,
);
export const cloudShape = path(
  "M-12 16C-28 16 -28 0 -17 -5C-14 -23 9 -24 14 -9C30 -8 31 16 13 16Z",
);
export const cloud = fill(cloudShape, ocean);

export function phone(paint: Paint, symbol: Drawing = bolt) {
  return group(fill(rect(-31, -47, 62, 94, 10), paint), line("M-10 36H10", 5), symbol);
}

const bubbleShape = path(
  "M-28 -32H28Q38 -32 38 -22V22Q38 32 28 32H-1L-19 44Q-21 45 -20 42L-19 32H-28Q-38 32 -38 22V-22Q-38 -32 -28 -32Z",
);
export function bubble(paint: Paint) {
  return fill(bubbleShape, paint);
}

export function sparkle(radius: number) {
  return place(
    fill(path("M0 -1Q.24 -.26 1 0Q.24 .22 0 1Q-.25 .25 -1 0Q-.25 -.25 0 -1Z"), "#fff"),
    0,
    0,
    radius,
  );
}
