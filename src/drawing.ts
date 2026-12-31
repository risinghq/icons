export type Point = readonly [number, number];
export type TaperPoint = readonly [x: number, y: number, width: number];
export type CornerPoint = readonly [x: number, y: number, radius: number];
type Stop = readonly [number, string];
type Gradient = Readonly<
  // angle is degrees clockwise from top-to-bottom; 90 runs left to right.
  | { kind: "linear"; angle?: number; stops: readonly Stop[] }
  | { kind: "radial"; center: Point; radius: number; stops: readonly Stop[] }
  // Blends four colours across the shape's bounds: [top-left, top-right,
  // bottom-left, bottom-right].
  | { kind: "corners"; colors: readonly [string, string, string, string] }
>;
export type Paint = string | Gradient;

export type Shape = Readonly<
  | { kind: "path"; d: string }
  | { kind: "taper"; points: readonly TaperPoint[] }
  | { kind: "blob"; points: readonly Point[] }
  | { kind: "polygon"; points: readonly CornerPoint[] }
  | { kind: "tile" }
  | { kind: "ellipse"; cx: number; cy: number; rx: number; ry: number }
  | { kind: "rect"; x: number; y: number; width: number; height: number; rx: number }
>;
type Transform = Readonly<{
  x?: number;
  y?: number;
  scale?: number | Point;
  angle?: number;
  pivot?: Point;
}>;
type Stroke = Readonly<{
  width: number;
  join?: "round" | "miter" | "bevel";
  cap?: "butt" | "round" | "square";
}>;
type Light = Readonly<{ blur?: number; dy?: number; opacity?: number }>;

type Addressable = Readonly<{ id?: string }>;
export type Drawing = Readonly<
  | (Addressable & { kind: "paint"; shape: Shape; paint: Paint; line?: Stroke })
  | (Addressable & { kind: "group"; children: readonly Drawing[] })
  | (Addressable & { kind: "move"; child: Drawing; transform: Transform })
  | (Addressable & { kind: "clip"; child: Drawing; boundary: Shape })
  | (Addressable & { kind: "cutout"; child: Drawing; holes: readonly Shape[] })
  | (Addressable & { kind: "screen"; child: Drawing })
  | (Addressable & { kind: "soften"; child: Drawing; radius: number })
  | (Addressable & { kind: "shadow"; child: Drawing; light: Light })
>;
export type Icon = (context: { readonly px: number; readonly ink?: string }) => Drawing;
export const icon = (recipe: Icon) => recipe;

export const path = (d: string): Shape => ({ kind: "path", d });
export const taper = (...points: TaperPoint[]): Shape => ({ kind: "taper", points });
export const blob = (...points: Point[]): Shape => ({ kind: "blob", points });
export const polygon = (...points: CornerPoint[]): Shape => ({ kind: "polygon", points });
export const ellipse = (cx: number, cy: number, rx: number, ry = rx): Shape => ({
  kind: "ellipse",
  cx,
  cy,
  rx,
  ry,
});
export const rect = (x: number, y: number, width: number, height: number, rx = 0): Shape => ({
  kind: "rect",
  x,
  y,
  width,
  height,
  rx,
});

export const linear = (top: string, bottom: string): Gradient => ({
  kind: "linear",
  stops: [
    [0, top],
    [1, bottom],
  ],
});
export const glow = (center: Point, radius: number, ...stops: Stop[]): Gradient => ({
  kind: "radial",
  center,
  radius,
  stops,
});
export const corners = (
  topLeft: string,
  topRight: string,
  bottomLeft: string,
  bottomRight: string,
): Paint => ({ kind: "corners", colors: [topLeft, topRight, bottomLeft, bottomRight] });
export const fill = (shape: Shape, paint: Paint): Drawing => ({ kind: "paint", shape, paint });
export const stroke = (shape: Shape, paint: Paint, line: Stroke): Drawing => ({
  kind: "paint",
  shape,
  paint,
  line,
});

export const group = (...children: Drawing[]): Drawing => ({ kind: "group", children });
export const empty = () => group();
export const move = (child: Drawing, transform: Transform): Drawing => ({
  kind: "move",
  child,
  transform,
});
export const clip = (child: Drawing, boundary: Shape): Drawing => ({
  kind: "clip",
  child,
  boundary,
});
export const cutout = (child: Drawing, ...holes: Shape[]): Drawing => ({
  kind: "cutout",
  child,
  holes,
});
export const screen = (child: Drawing): Drawing => ({ kind: "screen", child });
export const soften = (child: Drawing, radius: number): Drawing => ({
  kind: "soften",
  child,
  radius,
});

export const shadow = (child: Drawing, light: Light = {}): Drawing => ({
  kind: "shadow",
  child,
  light,
});

export function repeat(count: number, part: Drawing, pivot: Point = [50, 50]) {
  if (!Number.isInteger(count) || count < 1)
    throw new Error("repeat count must be a positive integer");
  return group(
    ...Array.from({ length: count }, (_, i) => move(part, { angle: (360 * i) / count, pivot })),
  );
}

export function mirrored(part: Drawing) {
  return group(part, move(part, { scale: [-1, 1] }));
}

export const tileOutline: Shape = { kind: "tile" };

export function tile(
  mark: Drawing,
  { background = linear("#fff", "#e6e6e8") }: { background?: Paint } = {},
) {
  return clip(group(fill(rect(0, 0, 100, 100), background), mark), tileOutline);
}
