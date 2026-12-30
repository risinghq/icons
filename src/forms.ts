import {
  ellipse,
  rect,
  stroke,
  path,
  fill,
  group,
  linear,
  move,
  tile,
  shadow,
  clip,
  soften,
  glow,
  type Drawing,
  type Paint,
} from "./drawing";
import { sparkle } from "./construction";

export const white = "#ffffff",
  black = "#100e16",
  lime = "#b4ff23",
  night = linear("#292929", "#101010"),
  snow = linear(white, "#e7e6ed"),
  sky = linear("#32bcff", "#1362fa"),
  violet = linear("#9248ff", "#412be8"),
  sun = linear("#ffdb41", "#ff6800"),
  rose = linear("#ff4779", "#f42143");

export const dot = (x: number, y: number, r: number, ink: Paint = white, ry = r) =>
  fill(ellipse(x, y, r, ry), ink);
export const box = (x: number, y: number, w: number, h: number, r: number, ink: Paint = white) =>
  fill(rect(x, y, w, h, r), ink);
export const shape = (d: string, ink: Paint = white) => fill(path(d), ink);
export const line = (d: string, w: number, ink: Paint = white) =>
  stroke(path(d), ink, { width: w, cap: "round", join: "round" });
export const ring = (x: number, y: number, r: number, w: number, ink: Paint = white) =>
  stroke(ellipse(x, y, r), ink, { width: w });

export const place = (part: Drawing, x: number, y: number, scale = 1, angle = 0) =>
  move(part, { x: x - 50, y: y - 50, scale, angle });
export const lift = (part: Drawing, blur = 4, dy = 5) => shadow(part, { blur, dy, opacity: 0.32 });
export const panel = (background: Paint, ...parts: Drawing[]) =>
  tile(group(...parts), { background });
export const gleam = (x: number, y: number, r: number, ink: Paint = white) =>
  fill(sparkle([x, y], r), ink);
export const roundLight = (core: string, rim: string) =>
  glow([0.45, 0.38], 0.65, [0, core], [1, rim]);

export const eyes = (x: number, y: number, gap: number, r: number, ink: Paint = black) =>
  group(...[-1, 1].map((side) => dot(x + (side * gap) / 2, y, r, ink, r * 1.32)));
export const smile = (ink: Paint = black, width = 4) => line("M28 54Q50 74 72 54", width, ink);

export const cloudPath =
  "M18 70C2 63 7 40 19 36C18 21 32 14 42 18C54 5 71 14 74 26C89 25 97 40 90 52C97 65 82 80 72 79C66 93 46 94 40 83C27 87 18 79 18 70Z";
export const ghostPath = "M15 72V48C15 3 80 1 83 43L89 71Q89 84 72 78Q56 94 39 83Q14 94 15 72Z";
export const boltPath = "M27 16H79L56 44H69L26 88L39 56H26L41 35H22Z";

export function rim(outline: string, color: string, width: number, blur: number) {
  return clip(soften(line(outline, width, color), blur), path(outline));
}

export function pupil(x: number, y: number, r: number, ink: Paint = black) {
  return group(
    dot(x, y, r, white),
    dot(x, y, r * 0.76, ink),
    dot(x - r * 0.31, y - r * 0.42, r * 0.23),
    dot(x + r * 0.28, y + r * 0.24, r * 0.11),
  );
}

export function rainbow() {
  return group(
    dot(50, 50, 80, "#f8ecc9"),
    dot(18, 65, 56, roundLight("#fe92be", "#ffbada00")),
    dot(84, 62, 54, roundLight("#62deff", "#7ceaff00")),
    dot(55, 87, 39, roundLight("#adffdd", "#adffdd00")),
  );
}
