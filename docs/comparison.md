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

The gallery builds all 355 positions from [drawing recipes](../src/references.ts).
The build stops if a position has no drawing. It uses the crop to measure
differences and sample the background for transparent marks. Only the
standalone trace command fits a drawing to pixels.

Edit a [scene](../src/scene.ts) through its palette and drawing tree.
Change the shared geometry in the TypeScript recipe. The [lettering
helper](../src/lettering.ts) converts Inter and Source Serif 4 glyphs to paths during the build.
Check letterforms, surface details and complex scenes against the original
before using a recreation as a master.

Open `out/comparison.png`. From left to right it shows the reference, render,
50% overlay and absolute channel differences multiplied by four. A black pixel
in the last panel means an exact match. Give `compare` a third argument such
as `'#242424'` to change the background behind transparency.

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
