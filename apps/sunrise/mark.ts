import { empty, fill, group, move, path, shadow, stroke, type Paint } from "../../src/drawing";

const disc = path("M14 55 A36 36 0 0 1 86 55 Z");
const wave = path("M17 68 Q33 61 50 68 T83 68");

type Dawn = { px: number; sun: Paint; water: Paint; lift?: boolean };

export function sunrise({ px, sun, water, lift }: Dawn) {
  const horizon = fill(disc, sun);
  const ripple = stroke(wave, water, { width: px <= 16 ? 9 : 6, cap: "round" });
  return group(
    lift && px > 32 ? shadow(horizon, { dy: 4, blur: 3 }) : horizon,
    ripple,
    px <= 16 ? empty() : move(ripple, { y: 14 }),
  );
}
