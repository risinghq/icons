import {
  clip,
  fill,
  glow,
  group,
  linear,
  path,
  rect,
  shadow,
  stroke,
  type Drawing,
  type Shape,
} from "./drawing";

export const finishes = ["Ink", "Glass", "Satin", "Gloss"] as const;
export type Finish = (typeof finishes)[number];
export type Colors = [string, string, string];

export function squircle(radius: number) {
  const end = 100 - radius;
  return path(
    `M${radius} 0H${end} Q100 0 100 ${radius}V${end}Q100 100 ${end} 100H${radius}Q0 100 0 ${end}V${radius}Q0 0 ${radius} 0Z`,
  );
}

export function petal(width: number, bend: number) {
  return path(
    `M50 45C${50 - width} 33 ${50 - width + bend} 9 ${50 + bend} 9S${50 + width} 33 50 45Z`,
  );
}

export function ribbon(points: string, width: number, color: string) {
  return stroke(path(points), color, { width, cap: "round", join: "round" });
}

export function fold(edge: Shape, light: string, dark: string) {
  return group(fill(edge, dark), clip(fill(path("M0 0H100L0 100Z"), light), edge));
}

export function surface(
  finish: Finish,
  colors: Colors,
  mark: Drawing,
  radius: number,
  small: boolean,
) {
  const [base, shine] = colors;
  const outline = squircle(radius);
  const ground =
    finish === "Ink"
      ? base
      : finish === "Satin"
        ? linear(shine, base)
        : glow([0.28, 0.08], 0.94, [0, shine], [1, base]);
  const glass =
    finish === "Glass" && !small ? fill(path("M0 66Q48 18 100 33V100H0Z"), shine + "4d") : group();
  const reflection =
    finish === "Gloss" && !small ? fill(path("M0 0H100V18Q50 56 0 36Z"), "#ffffff30") : group();
  const raised =
    finish === "Gloss" && !small ? shadow(mark, { blur: 2, dy: 3, opacity: 0.24 }) : mark;
  return clip(group(fill(rect(0, 0, 100, 100), ground), glass, reflection, raised), outline);
}
