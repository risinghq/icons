import {
  clip,
  fill,
  group,
  move,
  path,
  rect,
  screen,
  soften,
  tileOutline,
  type Paint,
} from "./drawing";

export type Surface = {
  model: "surface";
  tile: boolean;
  palette: string[];
  boundary?: string;
  span: number;
  planes: string[][];
};

export function surface(data: Surface, palette: readonly Paint[]) {
  if (
    !Number.isFinite(data.span) ||
    data.span <= 0 ||
    ![1, 3].includes(data.planes.length) ||
    data.planes.reduce((count, plane) => count + plane.length, 0) !== palette.length
  )
    throw new Error("Invalid surface dimensions, planes or palette");
  if (data.boundary === "") return group();
  let offset = 0;
  const channels = data.planes.map((plane) => {
    const parts = plane.map((d) => fill(path(d), palette[offset++]));
    return group(...parts);
  });
  const base =
    data.planes.length === 1
      ? channels[0]
      : soften(
          group(fill(rect(-2, -2, data.span + 4, data.span + 4), "#000"), ...channels.map(screen)),
          0.24,
        );
  const drawing = data.boundary ? clip(base, path(data.boundary)) : base;
  const scaled = move(drawing, { pivot: [0, 0], scale: 100 / data.span });
  return data.tile ? clip(scaled, tileOutline) : scaled;
}
