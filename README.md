# icons

Render favicons and app icons from TypeScript drawings. Combine shapes,
gradients and cutouts, then adjust details for each export size.

```sh
bun install
bun run render
```

[Sign in to Icon studio](https://icons.rising.sh) or [deploy the service](docs/deploy.md).

Run `bun run studio` and open `out/studio.html` for the offline
[icon studio](docs/studio.md).

Use **Mobile preview** to try a drawing on a phone or browse the
[reference library](docs/comparison.md#render-a-packaged-drawing).
For logo selection, use the [logo design skill](.agents/skills/logo-design/SKILL.md).

Open `out/preview.png` at 100% zoom. Each row shows the design at 160 pixels,
then four samples on each background. Compare the native 16 px drawing with
the SVG scaled to 16 px, followed by the 32 and 48 px drawings.

The dark panel uses light ink for monochrome marks.

[Reuse a drawing](docs/drawing.md#reuse-an-existing-drawing), download
editable color layers for any position in the reference sheets, or
[edit a reference scene](docs/comparison.md#edit-a-reference-as-an-agent)
through the agent editing loop.

![Drawings at app and tab sizes](docs/preview.png)

[Draw an icon](docs/drawing.md) with repeated shapes, mirrored details and faces.
[Trace and compare](docs/comparison.md) a new sketch or review the 17 reference sheets.
