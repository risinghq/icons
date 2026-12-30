import { clip, ellipse, fill, glow, group, linear, move, path, type Paint } from "./drawing";
import { burst, iris, pupils, sticker } from "./construction";

export function flash(
  count: number,
  width: number,
  gap: number,
  paper: Paint,
  ink: Paint,
  small: boolean,
) {
  const contour = burst(small ? Math.min(count, 7) : count, 34, 23, -13);
  return group(
    sticker(contour, paper, ink, width),
    pupils([52, 45], 11 + gap, small ? 5.7 : 5.3, -23, ink, small),
  );
}

export function comet(width: number, gap: number, paper: Paint, ink: Paint, small: boolean) {
  const head = path("M29 20Q56 20 73 36L66 36C93 65 61 93 39 72Q30 64 27 46L33 48L24 31L35 34Z");
  return group(
    sticker(head, paper, ink, width),
    pupils([61, 54], 10 + gap, small ? 5.6 : 5.2, -13, ink, small),
  );
}

export function hatchling(
  body: Paint,
  shade: Paint,
  radius: number,
  spacing: number,
  small: boolean,
) {
  const silhouette = path(
    "M63 10C57 20 44 18 29 24C2 35 5 69 33 76L50 81Q48 88 47 103H63L68 84L75 104H104V54L81 50C85 30 76 14 63 10Z",
  );
  const freckles = [
    [65, 27, 3.2],
    [70, 35, 2.6],
    [62, 38, 3],
  ].map(([x, y, r]) => fill(ellipse(x, y, r), "#56890038"));
  return group(
    move(fill(silhouette, "#082a0044"), { y: 8 }),
    fill(silhouette, body),
    clip(
      group(
        fill(path("M22 70Q46 82 58 71Q53 75 49 87L18 80Z"), shade),
        fill(path("M68 84L69 77L80 102H72Z"), shade),
        small ? group() : group(...freckles),
      ),
      silhouette,
    ),
    iris([34 + spacing * 0.3, 54], radius, shade, small),
  );
}

export function lime(px: number) {
  return hatchling(
    glow([0.56, 0.55], 0.6, [0, "#c8fd59"], [0.67, "#aef144"], [1, "#61c000"]),
    linear("#469c00", "#8ae100"),
    px <= 24 ? 13 : 11,
    0,
    px <= 24,
  );
}
