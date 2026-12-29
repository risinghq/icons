# Trace and compare

```sh
bun run render bloom
bun run trace out/bloom/icon-192.png tile
bun run compare out/bloom/icon-192.png out/trace.svg
bun run render out/trace.svg
```

Substitute any square PNG or JPEG for the first image. The trace writes
SVG paths to `out/trace.svg`. Each run replaces the previous trace.
Rendering a square SVG writes the same drawing at every size in
`out/imported/`. Supply your own square SVG to skip tracing.

| Mode              | Use                                                        |
| ----------------- | ---------------------------------------------------------- |
| `image` (default) | Keep the whole square.                                     |
| `tile`            | Clip an app icon to the rounded tile.                      |
| `mark`            | Remove colors close to the upper left corner.              |
| `mono`            | Separate a single ink color from a contrasting background. |

Check thin strokes and highlights. Color tracing approximates gradients with
bands of flat color. The two background removal modes can also remove matching
colors inside a shape.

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

Open `out/atlas/index.html` in a browser. Choose Hand drawn for the
six individual studies, Sheet 7 · drawn marks for the 20 monochrome
recipes or Sheet 13 · characters for the nine scenes. The traced sheets
follow the same order as the drawings. Choose
New designs to see drawings without a reference. Move Overlay from 0%
(reference) to 100% (render). Save any SVG or render one by its sheet and
position, for example `bun run render out/atlas/10-102.svg`.

The 264 positions include repeated designs. The RGB error in
`out/atlas/results.json` averages the absolute differences across all
channels of a 192 × 192 image before amplification. A lower number means
closer pixels. A missing eye on a large background can still score well.
