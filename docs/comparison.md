# Trace and compare

```sh
bun run render bloom
bun run trace out/bloom/icon-192.png tile
bun run compare out/bloom/icon-192.png out/trace.svg
bun run render out/trace.svg
```

Substitute any square PNG or JPEG for the first image. The trace writes
SVG paths to `out/trace.svg` and editable layers to `out/trace.json`.
Each run replaces both files.
Rendering a square SVG writes the same drawing at every size in
`out/imported/`. Supply your own square SVG to skip tracing.

| Mode              | Use                                                        |
| ----------------- | ---------------------------------------------------------- |
| `image` (default) | Keep the whole square.                                     |
| `tile`            | Clip an app icon to the rounded tile.                      |
| `mark`            | Remove colors close to the upper left corner.              |
| `mono`            | Separate a single ink color from a contrasting background. |

The [fitter](../src/reconstruct.ts) samples at 192 px. It fits curves around
each ink or tone with [interpolated contours](../src/contour.ts). Color
drawings combine red, green and blue layers with screen blending and a slight
blur. Inspect gradients for banding and small features for lost detail.
Background removal can also remove matching colors inside a shape.

The [library](../library) is the editable master for all 355 reference
positions. A build reads the master for each position, measures it against the
crop and samples the background for transparent marks. The constructors in
[references.ts](../src/references.ts) bootstrap a position only when its library
entry is absent; that bootstrapped drawing is stored as scene geometry. Only
the standalone trace command fits a drawing to pixels.

Edit a master as a [scene](../src/scene.ts): a canonical hex palette and a
tree of paths, tapers, blobs, polygons, rectangles, ellipses, transforms, clips, cutouts,
shadows and lights. The [lettering helper](../src/lettering.ts) converts Inter and Source
Serif 4 glyphs to paths during construction. Check letterforms, surface
details and complex scenes against the original before publishing a recreation.

## Edit a reference as an agent

```sh
bun run edit open app11-1
bun run edit inspect out/editor/app11-1.json
bun run edit render out/editor/app11-1.json --size 512 --grid
bun run edit compare app11-1 out/editor/app11-1.json
bun run edit set out/editor/app11-1.json n16 shape.cy 28.5
bun run edit palette out/editor/app11-1.json 5 '#79c609aa'
bun run edit publish out/editor/app11-1.json app11-1
```

`open` copies the master to a working scene and gives every drawing node a
stable ID. `inspect` prints the palette, tree structure, node IDs and
geometry. `render --grid` adds a diagnostic 10-unit grid over the 100 × 100
canvas. `compare` writes the four-panel proof and prints the mean RGB error.

Use `set` for shape, paint, stroke, transform, clip, hole, shadow or radius
properties. A complete paint value passed to `set`, or a paint inside a node
passed to `add`, joins the palette and the node stores its index. Use
`transform` to replace a node's transform or wrap an untransformed node in one.
Pass `sx,sy` as the scale for anamorphic correction. Both forms accept an
optional pivot. When the command wraps a node it prints the wrapper's new ID;
target that wrapper for later transform changes and the original ID for its
geometry. Use `add` and `reorder` for children of a group. `remove` deletes a
node, including wrappers it leaves empty. Each accepted edit is validated by
rasterizing the scene. `undo` restores the previous scene.

Use `fit` when a whole contour or part is correctly drawn but sits at the
wrong position, scale or angle:

```sh
bun run edit fit app4p-6 out/editor/app4p-6.json n3 --freeze angle
```

It coordinate-searches the node's transform against the reference pixels and
accepts the lowest continuous RGB error. Pass `--uniform` to keep horizontal
and vertical scale equal. Pass `--freeze angle` (or `x`, `y` and `scale`) when
a degree of freedom would compensate for a wrong curve instead of correcting
placement. Always inspect the comparison afterward. `undo` restores the
unfitted scene.

Fit the innermost node that owns the misplaced geometry. In particular, do not
fit a `cutout` when its holes align with separate nodes outside it: the holes
inherit the transform and drift out of alignment. Fit the child contour, then
fit the separate part if the reference needs that.

When placement is right but the contour is wrong, fit the path coordinates
themselves:

```sh
bun run edit fit-path app4p-6 out/editor/app4p-6.json n3
```

`fit-path` keeps the path command structure and coordinate-searches its numeric
coordinates. Use `--indexes` to move only selected numbers; `inspect` shows the
path so the numbers can be counted from zero. Arc paths require `--indexes`
because their boolean flags must not be continuous fit parameters. Reduce
`--rounds` for a quick probe, then inspect the proof. The optimizer minimizes
pixels, not elegance, so reject a self-intersecting or overfit path with `undo`
and fit fewer indexes.

When every part exists but the lines sit slightly off, fit the whole drawing to
the outline of its reference:

```sh
bun run edit fit-outline 17-4 out/editor/17-4.json
```

`fit-outline` moves and stretches each part, then moves each line, and keeps
what brings the outline closer. Coordinates that start out equal move together,
so straight edges stay straight, and a smooth joint may not turn into a kink.
Identical shapes, such as a fill and its rim, also move together. Node names and
colors stay as they are. It cannot add a missing part or turn a wrong shape into
the right one, so redraw those first. It leaves paths with relative commands
alone.

Enlarge the result before publishing, because a lower distance can hide damage:

```sh
bun run edit enlarge 17-4 out/editor/17-4.json --region 10,10,40,40
```

`enlarge` shows the reference, the drawing, and the drawing's bare lines over the
reference, on one grid. Blob, polygon and taper points appear as dots, so you can
read a correction straight off the grid. Leave out `--region` for the whole canvas.
Look hardest at a busy scene such as the photo tile `10-28`, where a small part
can move onto a nearby edge that is not its own.

Draw a lopsided round part as a `blob`, whose edge runs smoothly through its
`[x, y]` points, and a straight-sided part as a `polygon` of `[x, y, radius]`
corners. `fit-path` and `fit-outline` move both. An ellipse cannot fit a lopsided
part, however it is moved.

Draw a limb, tail or brush mark that narrows as a `taper` shape. Its `points`
are `[x, y, width]` values along the centerline, and the curve passes through
each one. `fit-path` moves and widens those points, so place them roughly and
let it refine them. Start the taper inside the part it grows from to hide the
join. The chameleon `app11-2p-1` is a body, an eye and a tapered tail.

Fit the parts of a drawing one at a time. Name each with
`bun run edit rename <file> <node> <name>`, then score it against its own part
of the reference. The chameleon's parts are already named:

```sh
bun run edit open app11-2p-1 out/editor/app11-2p-1.json
bun run edit fit-path app11-2p-1 out/editor/app11-2p-1.json head --hole 0 --region 10,22,25,24
```

A name replaces the node ID and stays in the published master. `--hole` fits
one hole of a cutout, counted from zero, and leaves the shape around it alone.
`--region` takes `x,y,width,height` in canvas units and also works with `fit`.
Leave room around the part, because errors outside the region do not count.
`fit-path` gives a circle one radius, so it stays a circle.

When the path structure itself cannot express the reference contour, replace it
from the reference ink mask:

```sh
bun run edit trace-shape app14-7 out/editor/app14-7.json n6 --fill-holes
```

`trace-shape` chooses the largest matching ink component that does not touch the
canvas edge. `--component 2` selects the second-largest component and
`--include-edges` admits shapes cropped by the canvas. The target may be a
single paint node or a uniform group, move or cutout subtree. Replacing a
subtree collapses it to one filled paint path, which is the right representation
for traced line art, boolean unions and final silhouettes; use `undo` if that
loses construction you meant to keep. A cutout target should usually be traced
without `--fill-holes`, because the traced contour can then own the holes. Pass
`--fill-holes` only when the vector shape is solid underneath later foreground
parts: the raster shows a hole because those parts cover it, not because the
underlying contour is open.

The traced path uses canvas coordinates, so reset a non-identity wrapper
transform before tracing. The tracer finds the corners, then draws the fewest
curves between them that stay `--within` 0.3 canvas units of the reference edge.
It prints the number of curves. Raise the limit for fewer curves and lower it
when small details matter. Pass `--ink` when the node's paint is a gradient or
when the automatic solid color is not the reference ink. Comma-separated colors
form a gradient color path, as in `--ink '#ffffff,#ffd2cc'`. For a bright
multicolored mark on a dark ground, `--min-channel 80` traces every pixel whose
strongest channel reaches that threshold, independent of hue; choose the
threshold so the background stays below it. Inspect the proof afterward; tracing copies
reference raster artifacts as faithfully as it copies the intended contour.

When the whole reference is one ink on a plain ground, such as a white mark or
a wordmark, rebuild all of it at once:

```sh
bun run edit trace-flat app4p-8 out/editor/app4p-8.json
```

`trace-flat` replaces every node in the working scene. Each separate part
becomes one node, its openings become holes, and a round part becomes an
ellipse. It places the edge inside each antialiased pixel, so it follows the
reference more closely than `trace-shape`. It refuses a reference with a second
ink and a drawing with a tile. Names are lost, so keep a drawing with named
parts and fit those parts instead.

```sh
bun run edit fit-paint 10-40 out/editor/10-40.json
```

`fit-paint` solves the color slots instead of the shapes. It renders each
paint node alone, gives every pixel to its topmost node, and solves each
palette color and gradient stop from the original by least squares. Nodes that
share a paint keep sharing it. It reports the flat-area colour error before
and after.

`publish` writes the scene to the compressed library and refreshes its gallery
proof. It compacts the palette to the colors still used and rewrites the color
indexes in the working copy and master. Files under `out/` are working copies;
the library entry is the master after publishing.

Open the comparison path printed by `compare`. From left to right it shows the
reference, render, 50% overlay and absolute channel differences multiplied by
four. A black pixel in the last panel means an exact match. The standalone
compare command accepts a third argument such as `'#242424'` to change the
background behind transparency.

For line art or another single ink, pass it to the editor:

```sh
bun run edit compare app4p-6 out/editor/app4p-6.json --ink '#ffffff'
```

The ink report measures coverage, bounding box, center and overlap in canvas
units. Its contour mismatch line is the mean, p90 and maximum distance from one
ink boundary to the other, also in canvas units; use it to separate a wrong
outline from a merely misplaced one. For artwork cropped by the canvas it also
reports central overlap, which excludes edge-touching ink such as black
background corners; use that number for the mark itself. When one ink forms
several disconnected shapes, the report lists the largest central components
with their own boxes and centers; use those lines rather than the aggregate box
for eyes, letters and separated marks. It also writes an ink proof beside the
comparison. Its panels show the reference mask, render mask and overlap: white
is agreement, red is missing ink and blue is extra ink. Comma-separated ink
follows the color path between gradient stops rather than treating each stop as
an independent target. Change `--tolerance` when antialiasing or a nearby
palette color needs a wider or narrower color match.

## Audit shape mismatches

```sh
bun run shape-audit
bun run shape-audit --ids app8p-2,app4p-8,app7-1 --limit 20
```

The shape audit compares the outlines of every library master with its proof and
ignores color. It finds the clear edges in both pictures and measures how far
each edge sits from the nearest edge in the other picture, in canvas units.
`missing` is the mean distance from the reference edges to the drawing, and
`extra` is the mean distance from the drawing's edges to the reference. `gap` is
the larger of the two. A mean hides one misplaced part in a long outline, so the
audit also reports the distance that 95% of the edges stay within, saved as
`far`. It ranks the drawings by that distance, worst first. The full table goes
to `out/shape-audit.json`; use `--out` for a different path.

A clear edge may match a fainter one, so a lower contrast does not count as a
wrong shape. Edges too faint to be clear are still checked: `soft` is the mean
distance those faint edges sit from any edge in the other picture, so a blurred
feature that is missing entirely stands out even though it never forms a clear
edge. An edge that is faint in both pictures does not affect `gap` or `far`,
but it does affect `soft`. The sheet behind a tile and the outer rim of the
canvas are left out, because crops do not frame every tile alike. When a
blurred or pale reference has too few clear edges, the audit uses its softer
edges instead. A reference without enough of those either is listed at the end
instead of ranked; review it by eye.

Colour is measured separately, away from every edge: `colour` is the mean
absolute RGB error over pixels at least a few pixels from any edge in either
picture, followed by the error 95% of them stay within. Antialiasing and a
slightly misplaced edge cannot leak into it, while the inside of a wrong or
missing part still counts.

The gap measures distance, not cause. A highlight or bevel that the drawing
leaves out raises it as much as a wrong curve does. To see which one it is, open
the drawing in the gallery or run `bun run edit compare`, which prints the same
gap and writes an outline picture. Red edges are missing from the drawing, blue
edges are extra and dark edges agree.

`library/outline-limits.json` holds the largest `gap`, `far`, `soft` and
`colour` each drawing may have, and the tests check every drawing against them.
`publish` lowers a limit when a drawing improves and refuses one that is over
any limit. After a change that does not go through `publish`, run
`bun run shape-audit --tighten`. A `null` limit marks a drawing with too little
to measure in that lane.

A test compares the limits with the last commit and lets one rise only when that
drawing's reference changed too. To replace a badly cut reference, pass the new
192-pixel crop to `publish`. It stores the crop and measures a new limit from it:

```sh
bun run edit publish out/editor/10-6.json 10-6 --reference out/recrop/10-6.png
```

Tiles on sheet 10 do not sit on an even grid. `tileCenters` in [the crop
definitions](../src/sheets.ts) lists where each one is, and a test fails when a
stored reference is more than 1 unit off center.

## Review the reference sheets

```sh
bun run atlas /mnt/c/Users/david/Downloads/refs
```

Run this where the original 17 numbered files are available. [The crop
definitions](../src/sheets.ts) use coordinates normalized to a 600-pixel
sheet width. The original files stay outside the repository.

Open `out/atlas/index.html`. The 17 numbered collections cover every
position. Six other collections compare 63 named recipes with the same
source crops. New designs contains the remaining recipes.

| Collection              | What to check                                                 |
| ----------------------- | ------------------------------------------------------------- |
| Hand drawn              | The six individual studies on sheets 1, 2, 4, 5, 8 and 16     |
| Sheet 7 · drawn marks   | Petal spacing and open centers                                |
| Sheet 11 · stickers     | Rounded white borders around overlapping shapes               |
| Sheet 13 · characters   | Expression, pose and the color of overlaps                    |
| Sheet 15 · shaded icons | Highlight direction, shadow depth and soft edges              |
| Sheet 17 · actions      | Row and column direction, menu stroke weight and cell shading |

Move Overlay from 0% (reference) to 100% (render). Save SVG gives you the
drawing shown in that row. On numbered sheets, Layers downloads the editable
palette and geometry. When a larger copy exists, its sheet and position appear
beside Layers. For example, `bun run render 10-102` uses 14-37.
To work with the original small crop, run
`bun run render out/atlas/10-102.json`.

Run `bun run audit` after building the atlas. It checks that all the shared
sources exist and that each layer file reproduces its own SVG at
192 px. The drawing can differ from the original.

The 264 positions include repeated designs. The RGB error in
`out/atlas/results.json` averages the absolute differences across all
channels of a 192 × 192 image before amplification. A lower number means
closer pixels. A missing eye on a large background can still score well.

## Render a packaged drawing

```sh
bun run render app11-1
bun run render logo4p-2
bun run render 10-102
```

Each run writes the editable drawing and palette to `out/imported/layers.json`
alongside SVG, PNG and ICO files. The [library](../library) includes the
264 original positions and 91 additional drawings. It includes repeats.

| Prefix  | Example    | Source                                                 |
| ------- | ---------- | ------------------------------------------------------ |
| Numeric | `10-102`   | Original sheets. The phone preview labels these R.     |
| app     | `app4-1`   | First drawing in 4.jpg                                 |
| app     | `app4p-1`  | First mark in 4.png. A p suffix identifies PNG sheets. |
| logo    | `logo4p-1` | Mark with its lettering. The preview labels these L.   |

## Compare the additional sheets

```sh
bun run collection /mnt/c/Users/david/Downloads/icons
```

Open `out/collection/index.html` for the 69 standalone crops and 22
lockups. The comparison strips use the same four panels as `compare`.
Ten positions also show a named TypeScript drawing. The [crop
list](../src/collection.ts) uses reading order. 11-3 is the placement
reference for the [mobile simulation](studio.md#mobile-preview).

After building both collections, run these commands in order. They pack
the editable drawings, save lossless pairs for the gallery and build the
studio.

```sh
bun src/library.ts
bun src/pack-proofs.ts
bun run studio
```
