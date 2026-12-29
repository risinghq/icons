# Draw an icon

Copy [the star](../apps/star/icon.ts) to `apps/my-app/icon.ts`. Draw inside a
100 × 100 square. The default export returns SVG elements. Use `tile` to
clip the drawing to a rounded background or leave the edges transparent
like [the stamp](../apps/stamp/icon.ts).

Run `bun run render my-app` to update just `out/my-app/`. Run the full
command again to refresh the comparison sheet.

| Drawing | Files                                                                                                       |
| ------- | ----------------------------------------------------------------------------------------------------------- |
| Small   | `favicon.svg`, `icon-16.png`, `icon-32.png`                                                                 |
| Full    | `icon.svg`, `icon-48.png`, `apple-touch-icon.png` (180 px), `icon-192.png`, `icon-512.png`, `icon-1024.png` |
| Both    | `favicon.ico` contains the 16, 32 and 48 pixel PNGs                                                         |

The PNGs preserve transparency. For an opaque home screen icon, draw a
background that fills the square to the corners.

## Compose a new mark

[The drawing parts](../src/parts.ts) use the center of the 100 × 100 canvas
as their pivot. Try this in `apps/my-app/icon.ts`.

```ts
import { tile, type Icon } from "../../src/art";
import { face, place, radial } from "../../src/parts";

const dot = '<circle cx="50" cy="17" r="8" fill="#ffbd55"/>';

export default ((detail) => {
  const ring = radial(detail === "small" ? 6 : 10, dot);
  const expression = place(face(detail), 50, 50, 0.82, -8);
  return tile(ring + expression, "#fff2cf", "#ffc79f");
}) satisfies Icon;
```

Change the dot or the repeat count to vary the ring. `place` takes the new
center, scale and rotation in degrees. `mirrored` draws a second copy across
the vertical centerline. [Pond](../apps/pond/icon.ts) uses it for the eyes.

[See the original examples](../apps) for more combinations.
