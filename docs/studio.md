# Icon studio

Choose Lunario, Verbatim, Tasks, Flower or Mascots. Each family starts with 30
directions. Select a tile to edit its motif, finish, colors and proportions.
On a phone, swipe the row to see more tiles.

**Vary selection** keeps the current drawing in the first slot and makes
29 alternatives with the same motif. **Back** returns to the previous sheet
and discards edits on the new one. **Reset** restores the selected slot.
Edits live in this tab until you reload. Use **Save recipe** to keep a design.
**Open recipe** puts it in the current slot number of its family.

## Check a favicon

The two tabs show the 16 px drawing. Small-size corrections apply through
24 px. Depending on the motif, they widen strokes or gaps, reduce the number
of petals or bars, or remove reflections and shadows.

The [detail check](../src/detail.ts) counts connected regions close to the
mark color and the holes inside them. It flags a drop from the 140 px
preview. Intentional simplification can trigger the warning. Gradients and
low contrast can hide changes. Inspect the six samples at 100% zoom.

## Mobile preview

Select **Mobile preview** beside the large icon. The angled phone is a
simulation. The separate 60 CSS pixel sample shows the flat artwork.
**Backdrop** adjusts the presentation without changing the export.

Choose a reference below to inspect the vector, download its SVG or save
its editable layers. The preview samples the top of a reference tile or
uses a neutral backing for a transparent mark. **Use selection** returns
to your current edit. Press Escape or Close to leave the preview.

## Export

- **Save ICO** packs the browser's 16, 32 and 48 px previews into one file.
- **SVG** saves the 1024 px drawing. Scaling it down preserves its details.
- **Save recipe** keeps the settings for each size. To generate the full
  icon set, pass the downloaded JSON to the renderer.

```sh
bun run render out/example.json
```

Replace the example path with your download. The renderer writes to
`out/imported/`. Browser and command-line rasterization can differ at edges.

## Add a motif

[The family definitions](../src/study.ts) map each product to three motifs.
The position of each motif is part of the saved recipe. Keep the order stable.
Use the [drawing primitives](drawing.md) and [finishes](../src/finish.ts)
to build a new family. The studio and CLI both call `design`.
