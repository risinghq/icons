import { icon, move, path, repeat, type Drawing, type Point } from "./drawing";

const origin: Point = [0, 0];

export function mark(draw: (ink: string, px: number) => Drawing, span = 92) {
  return icon(({ px, ink = "#22232b" }) =>
    move(draw(ink, px), { pivot: origin, x: 50, y: 50, scale: 100 / span }),
  );
}

export const orbit = (count: number, part: Drawing) => repeat(count, part, origin);
export const turn = (part: Drawing, angle: number) => move(part, { angle, pivot: origin });

export function lens(length: number, width: number) {
  const end = length / 2;
  const depth = (width * 2) / 3;
  return path(
    `M0 -${end} C${depth} -${end * 0.55} ${depth} ${end * 0.55} 0 ${end} C-${depth} ${end * 0.55} -${depth} -${end * 0.55} 0 -${end}Z`,
  );
}
