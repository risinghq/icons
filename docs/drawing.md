# Draw an icon

Create `apps/orbit/icon.ts` and run `bun run render orbit`. Open
`out/orbit/icon.svg` and `out/orbit/icon-16.png` together. This example
uses fewer dots and drops the shadow in a browser tab.

```ts
import { ellipse, fill, group, icon, linear, repeat, shadow, tile } from "../../src/drawing";
import { face } from "../../src/parts";

const dot = fill(ellipse(50, 16, 7), "#ffbd55");

export default icon(({ px }) => {
  const ring = repeat(px <= 16 ? 6 : 10, dot);
  const mark = group(px <= 32 ? ring : shadow(ring), face(px));
  return tile(mark, { background: linear("#fff2cf", "#ffc79f") });
});
```

## Share the outline

[Sunrise](../apps/sunrise/mark.ts) defines the disc and both ripples once.
[Horizon](../apps/horizon/icon.ts) gives them one ink on transparency.
[Sunrise's tile](../apps/sunrise/icon.ts) adds lighting.
[Doze](../apps/doze/icon.ts) adds a face and rotates the group. Each passes
the actual pixel width to the same function. At 16 px it drops one ripple.

## Draw a monochrome mark

[Wreath](../apps/wreath/icon.ts) and [Windmill](../apps/windmill/icon.ts)
use the same pointed oval. Change the length, width, angle and placement
of a pair of leaves, then repeat the pair around the center.

The [mark helpers](../src/marks.ts) place the origin at the center.
The default span of 92 units matches the square crops on sheet 7.
Pass a different span as the second argument to `mark` to adjust the margin.
Use `turn` to rotate one part and `orbit` to distribute copies.

```ts
import { fill, move } from "../../src/drawing";
import { lens, mark, orbit } from "../../src/marks";

export default mark((ink, px) => {
  const leaf = fill(lens(28, 14), ink);
  return orbit(px <= 16 ? 5 : 7, move(leaf, { y: -21 }));
});
```

Exports use dark ink by default. Call the recipe with `{ px, ink: "#ddd" }`
to reuse the same geometry on a dark background. The sheet 7 comparison
uses this light version for its SVG downloads.

## Compose a character scene

Use the [character parts](../src/characters.ts) to position expressions,
speech bubbles and accessories. `place` rotates and scales around a part's
local origin before moving it. The origin of an expression sits between
the eyes.

`scene` maps a 192 × 192 reference square onto the canvas. Its second
argument gives the center x, center y and width to use through 32 px.
[Typing](../apps/typing/icon.ts) keeps just the message bubble at that
size. [Crew](../apps/crew/icon.ts) enlarges the main character's smile.

## Compose the drawing

Use the [drawing functions](../src/drawing.ts) on a 100 × 100 canvas.
Coordinates start at the top left. A drawing can extend past the edge.

- Draw a contour with `path` using SVG path data, or use `rect` and
  `ellipse`. Omit the second ellipse radius for a circle. For a line that
  changes width, pass `[x, y, width]` points to `taper` and paint it with `fill`.
- For a lopsided round shape, pass `[x, y]` points on its edge to `blob`. The
  outline runs smoothly through all of them. For a shape with straight sides,
  pass `[x, y, radius]` corners to `polygon`. A radius of 0 keeps a corner sharp.
- Paint a shape with `fill` or `stroke`. Pass a color, a vertical
  `linear` gradient or a radial `glow`. A `linear` runs top to bottom
  by default; `angle` turns it in degrees clockwise, so 90 runs left
  to right. For a glow, express the center,
  radius and ordered stop offsets as fractions of the shape's bounds.
  For a background lit differently in every corner, `corners` blends the
  four colors [top-left, top-right, bottom-left, bottom-right] across the
  shape's bounds.
  Reuse the same paint object to share a definition, as in
  [Bee](../apps/bee/icon.ts).
- Stack drawings back to front with `group`. Apply `shadow` to the
  assembled group for a single shadow. Use `empty()` to omit a layer.
- `move(mark, { scale: 0.8, angle: 10, x: 4, y: -2 })` scales and rotates
  clockwise around the canvas center, then translates right and up.
  Set `pivot: [x, y]` for another center. Nested transforms act inside out.
- `mirrored` includes the original and its horizontal reflection.
  `repeat(count, mark, pivot)` distributes copies around the pivot.
  The pivot defaults to the center.
- `clip(drawing, shape)` keeps the inside. `cutout(drawing, ...holes)`
  removes alpha through the group. [Fold](../apps/fold/icon.ts) uses both.
  Return a drawing directly to keep transparency, or wrap it in `tile` to
  add a rounded background. For opaque square artwork, put a filled
  `rect(0, 0, 100, 100)` behind the mark.

## Reuse an existing drawing

For a sticker, pass the shapes that define the outside edge and the
finished drawing to [sticker](../src/stickers.ts). It draws rounded
white borders behind all the shapes before painting the artwork.
[Hash](../apps/hash/icon.ts) and [Sand](../apps/sand/icon.ts) share a
symbol with different paint, angle and scale. The [table helper](../src/table.ts)
rotates an action and the entire grid together. Its menu variant uses
thinner lines and lighter cell shading.

To reuse a drawing, copy the JSON from [the atlas](comparison.md) or
`out/trace.json` beside a new recipe as `art.json`. Use a monochrome trace
to recolor a silhouette. In a [color trace](../src/surface.ts) each palette
entry paints one contour in plane order. Changing a red, green or blue
level affects every region that shares it.

```ts
import { icon } from "../../src/drawing";
import { artwork, type Layers } from "../../src/layers";
import data from "./art.json";

const palette = data.palette.map((ink, i) => (i === 0 ? "#3555de" : ink));
export default icon(() => artwork(data as Layers, palette));
```

A trace captures color regions. It cannot identify a wing, a face or
which highlights belong to one light source. Use a named part when you
need to change those features independently.

Use [objective](../src/optics.ts) to place a lens by center and radius.
Its last two arguments set the highlight and reflection colors. For a
two-color grid, [pixelFigure](../src/models.ts) reads `#` as outline,
`o` as body and `.` as empty space.

## Build a character

Use the [construction functions](../src/construction.ts) to make a spiked
outline with `burst`, draw its rounded border with `sticker` and position a
pair of `pupils`. [Flash and Comet](../src/mascots.ts) share the eyes and
border. [Gecko](../apps/gecko/icon.ts) uses a separate ringed eye.
[Wisp](../apps/wisp/icon.ts) clips overlapping radial lights to a shape.
[Squid](../apps/squid/icon.ts) uses runs of filled cells on a centered grid.

For drawings that accept an ink override, compare both polarities.

```sh
bun src/polarity.ts eider swan gull goose
```

Open `out/polarity.png` at actual size. Each row shows 96, 16, 24, 32 and
60 px in black and white.

## Check the exports

Run `bun run render` to refresh the whole gallery. Inspect the first two
samples on each background at 100% zoom. The ICO can use a dedicated 16 px
drawing. A browser shrinking the SVG uses the 32 px composition.

| File                                                                                         | Drawing                      |
| -------------------------------------------------------------------------------------------- | ---------------------------- |
| `favicon.svg`                                                                                | 32 px                        |
| `icon.svg`                                                                                   | 1024 px                      |
| `icon-16.png`, `icon-32.png`, `icon-48.png`, `icon-192.png`, `icon-512.png`, `icon-1024.png` | Each at its own width        |
| `apple-touch-icon.png`                                                                       | 180 px                       |
| `favicon.ico`                                                                                | Native 16, 32 and 48 px PNGs |

[Compare a render with a reference](comparison.md) to check alignment and color.
