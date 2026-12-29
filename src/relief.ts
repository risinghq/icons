import { group, move, shadow, stroke, path, type Paint, type Drawing, linear } from "./drawing";

export const mint = linear("#5bf38b", "#00b686");
export const aqua = linear("#0dd7e3", "#00ccac");
export const strokeLine = (d: string, paint: Paint, width = 10) =>
  stroke(path(d), paint, { width, cap: "round" });
export function hash(paint: Paint, angle: number, scale = 1, x = 0, y = 0) {
  const grid = strokeLine("M41 20V58M59 20V58M30 30H70M30 48H70", paint, 11);
  const smile = strokeLine("M30 74Q50 90 70 74", paint, 11);
  return move(group(grid, smile), { angle, scale, x, y });
}

export const chart = (ink: Paint) =>
  strokeLine("M29 62L44 46Q46 43 49 46L59 55Q62 58 65 54L86 28", ink, 10);

export function lift(mark: Drawing, px: number) {
  return px <= 32 ? mark : shadow(mark, { dy: 5, blur: 4, opacity: 0.21 });
}
