# icons

Render favicons and app icons from editable SVG drawings. Each app has one
TypeScript file and can draw a simpler version for browser tabs.

```sh
bun install
bun run render
```

Open `out/preview.png` at 100% zoom. Each row shows the design at 160 pixels,
then at 16, 32 and 48 pixels on light and dark backgrounds.

![Bee, bird, stamp and star at app and tab sizes](docs/preview.png)

## Draw an icon

Copy [the star](apps/star/icon.ts) to `apps/my-app/icon.ts`. Draw inside a
100 × 100 square. The default export returns SVG elements. Use `tile` to
clip the drawing to a rounded background or leave the edges transparent
like [the stamp](apps/stamp/icon.ts).

Run `bun run render my-app` to update just `out/my-app/`. Run the full
command again to refresh the comparison sheet.

| Drawing | Files                                                                                                       |
| ------- | ----------------------------------------------------------------------------------------------------------- |
| Small   | `favicon.svg`, `icon-16.png`, `icon-32.png`                                                                 |
| Full    | `icon.svg`, `icon-48.png`, `apple-touch-icon.png` (180 px), `icon-192.png`, `icon-512.png`, `icon-1024.png` |
| Both    | `favicon.ico` contains the 16, 32 and 48 pixel PNGs                                                         |

The PNGs preserve transparency. For an opaque home screen icon, draw a
background that fills the square to the corners.
