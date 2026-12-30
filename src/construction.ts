import {
  clip,
  cutout,
  ellipse,
  fill,
  glow,
  group,
  linear,
  move,
  path,
  stroke,
  type Paint,
  type Point,
  type Shape,
} from "./drawing";

export function burst(points: number, outer: number, inner: number, phase = 0) {
  if (!Number.isInteger(points) || points < 3 || inner <= 0 || outer <= inner)
    throw new Error("Invalid burst");
  const vertices = Array.from({ length: points * 2 }, (_, i) => {
    const angle = ((phase - 90) * Math.PI) / 180 + (i * Math.PI) / points;
    const r = i % 2 ? inner : outer;
    return [50 + Math.cos(angle) * r, 50 + Math.sin(angle) * r].join(" ");
  });
  return path("M" + vertices.join("L") + "Z");
}

export function sticker(shape: Shape, paper: Paint, ink: Paint, width: number) {
  return group(stroke(shape, ink, { width: width * 2, join: "round" }), fill(shape, paper));
}

export function pupils(
  [x, y]: Point,
  spacing: number,
  r: number,
  angle: number,
  ink: Paint,
  small = false,
) {
  const pair = [-1, 1].map((side) => {
    const cx = x + (side * spacing) / 2;
    const pupil = fill(ellipse(cx, y, r, r * 1.4), ink);
    return small ? pupil : cutout(pupil, ellipse(cx - r, y - r * 0.33, r * 0.51));
  });
  return move(group(...pair), { angle, pivot: [x, y] });
}

export function iris([x, y]: Point, r: number, ring: Paint, small = false) {
  return group(
    fill(ellipse(x, y, r), ring),
    fill(ellipse(x, y + r * 0.09, r * 0.72), linear("#101114", "#303035")),
    fill(ellipse(x - r * 0.19, y, r * (small ? 0.33 : 0.23)), "white"),
    small ? group() : fill(ellipse(x + r * 0.16, y + r * 0.34, r * 0.1), "white"),
  );
}

export function bloomLight(
  shape: Shape,
  base: Paint,
  lights: readonly { at: Point; radius: number; color: string }[],
) {
  return clip(
    group(
      fill(shape, base),
      ...lights.map(({ at: [x, y], radius, color }) =>
        fill(ellipse(x, y, radius), glow([0.5, 0.5], 0.5, [0, color], [1, color + "00"])),
      ),
    ),
    shape,
  );
}

export function sprite(rows: string[], unit: number) {
  if (
    !rows.length ||
    !rows[0].length ||
    unit <= 0 ||
    rows.some((row) => row.length !== rows[0].length || /[^.#]/.test(row))
  )
    throw new Error("Invalid sprite");
  const runs = rows.flatMap((row, y) =>
    Array.from(row.matchAll(/#+/g), ({ index, 0: run }) => {
      const x = 50 + (index - row.length / 2) * unit;
      const top = 50 + (y - rows.length / 2) * unit;
      return `M${x} ${top}h${unit * run.length}v${unit}H${x}Z`;
    }),
  );
  if (!runs.length) throw new Error("Empty sprite");
  return path(runs.join(""));
}

export function softLight([x, y]: Point, [rx, ry]: Point, color: string) {
  if (!/^#[0-9a-f]{6}$/i.test(color)) throw new Error("Expected a six-digit light color");
  return fill(
    ellipse(x, y, rx, ry),
    glow([0.5, 0.5], 0.5, [0, color], [0.3, color + "dc"], [0.65, color + "62"], [1, color + "00"]),
  );
}

export function sparkle([x, y]: Point, r: number, curvature = 0.32) {
  const arm = r * curvature;
  return path(`M${x} ${y - r} q${arm} ${r - arm} ${r} ${r}
 q${arm - r} ${arm} ${-r} ${r}
 q${-arm} ${arm - r} ${-r} ${-r}
 q${r - arm} ${-arm} ${r} ${-r}Z`);
}
