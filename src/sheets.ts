import sharp from "sharp";
import { join } from "node:path";

import type { Format } from "./trace";
type Grid = [
  sheet: number,
  x: number,
  y: number,
  width: number,
  columns?: number,
  rows?: number,
  dx?: number,
  dy?: number,
  format?: Format,
];

// Measured from the tile edges on sheet 10, because its columns do not line up
// between rows. An even grid cuts some tiles 4% off center.
export const tileCenters = [
  {
    y: 61.97,
    xs: [
      57.86, 92.38, 127.29, 161.8, 196.31, 230.8, 265.29, 300.14, 334.71, 369.23, 403.73, 438.53,
      473, 507.52, 542,
    ],
  },
  {
    y: 98.13,
    xs: [
      57.87, 92.28, 127.04, 161.62, 196.12, 230.62, 265.14, 299.94, 334.45, 368.99, 403.52, 438.31,
      472.78, 507.38, 541.88,
    ],
  },
  {
    y: 134.35,
    xs: [
      58.27, 92.95, 127.62, 161.66, 195.69, 230.2, 264.72, 299.51, 334.06, 368.61, 403.13, 438.08,
      472.46, 506.97, 541.54,
    ],
  },
  {
    y: 170.51,
    xs: [
      58.44, 92.94, 127.74, 162.34, 196.88, 231.39, 265.91, 300.71, 335.32, 369.68, 404.01, 438.61,
      472.91, 507.21, 541.54,
    ],
  },
  {
    y: 206.34,
    xs: [
      59.11, 93.38, 127.93, 162.28, 196.68, 231.02, 265.38, 300.04, 334.38, 368.69, 403, 437.65,
      472, 506.3, 540.65,
    ],
  },
  {
    y: 242.45,
    xs: [
      59.12, 93.42, 128.09, 162.46, 196.8, 231.08, 265.35, 299.98, 334.28, 368.57, 402.89, 437.57,
      471.91, 506.26, 540.65,
    ],
  },
  {
    y: 278.58,
    xs: [
      58.83, 93.25, 127.95, 162.29, 196.6, 230.98, 265.31, 299.92, 334.35, 368.7, 403.12, 437.73,
      472.1, 506.42, 540.88,
    ],
  },
  {
    y: 314.78,
    xs: [
      58.61, 92.98, 127.62, 162, 196.4, 230.79, 265.16, 299.8, 334.17, 368.53, 402.86, 437.53,
      472.06, 506.6, 541.13,
    ],
  },
];

const grids: Grid[] = [
  [1, 300, 300, 344],
  [2, 300, 300, 206, 1, 1, 0, 0, "mark"],
  [3, 117, 119, 102, 4, 3, 122, 116],
  [4, 300, 250, 265],
  [5, 300, 250, 265],
  [6, 130.5, 156, 83, 4, 2, 113, 108],
  ...[
    [96.5, 96.5, 96.5, 96.5, 96.5],
    [176, 176, 180, 178.5, 177.5],
    [256.5, 256.5, 256.5, 256.5, 256.5],
    [336.5, 336.5, 336.5, 336, 336.5],
  ].flatMap((row) =>
    [121.5, 210, 296.5, 388.5, 478.5].map((x, i): Grid => [7, x, row[i], 46, 1, 1, 0, 0, "mono"]),
  ),
  [8, 300, 250, 265],
  [9, 110.5, 163.5, 74, 5, 2, 94.8, 97],
  ...tileCenters.flatMap(({ y, xs }) => xs.map((x): Grid => [10, x, y, 27.2])),
  [11, 112, 207, 76, 1, 1, 0, 0, "mark"],
  [11, 211, 207, 76, 1, 1, 0, 0, "mark"],
  [11, 307, 207, 76, 1, 1, 0, 0, "mark"],
  [11, 403, 207, 76, 1, 1, 0, 0, "mark"],
  [11, 493, 207, 76, 1, 1, 0, 0, "mark"],
  [12, 170, 186, 93, 3, 3, 130, 123.4],
  [13, 168, 113, 85, 3, 3, 130, 96, "mark"],
  [14, 94, 117, 49, 7, 6, 68.6, 67.5],
  [15, 126, 122, 139, 3, 2, 174, 176],
  [16, 300, 234.5, 265],
  [17, 120, 116, 27, 2, 4, 78, 74, "mono"],
  [17, 353, 111, 18, 1, 2, 0, 36, "mono"],
  [17, 353, 196, 18, 1, 4, 0, 35.5, "mono"],
  [17, 353, 352, 18, 1, 2, 0, 35, "mono"],
  [17, 33, 420, 28, 1, 1, 0, 0, "mark"],
];
export const positions = grids.flatMap(([sheet, , , , columns = 1, rows = 1]) =>
  Array<number>(columns * rows).fill(sheet),
);
const marks = [
  "floret",
  "prism",
  "nova",
  "compass",
  "echo",
  "trefoil",
  "grove",
  "loops",
  "clover",
  "junction",
  "corona",
  "honeycomb",
  "eddy",
  "beam",
  "spindle",
  "bolt",
  "wreath",
  "windmill",
  "lattice",
  "lotus",
];
export const recipes: Record<number, string[]> = {
  1: ["star"],
  2: ["stamp"],
  4: ["bee"],
  5: ["pond"],
  7: marks,
  8: ["bird"],
  11: ["banter", "pennant", "pocket", "tags", "hotline"],
  13: ["wallet", "crew", "chatter", "approved", "shelter", "typing", "duet", "dialogue", "credit"],
  15: ["hash", "memo", "ribbon", "notify", "sand", "voices"],
  16: ["stride"],
  17: [
    "add-row",
    "add-column",
    "remove-row",
    "remove-column",
    "row-up",
    "row-down",
    "options",
    "borders",
    "add-row-menu",
    "add-column-menu",
    "row-up-menu",
    "row-down-menu",
    "column-left-menu",
    "column-right-menu",
    "remove-row-menu",
    "remove-column-menu",
    "quartet",
  ],
};

export async function* crops(folder: string, selection?: number[]) {
  const counts = new Map<number, number>();

  for (const [
    sheet,
    x,
    y,
    width,
    columns = 1,
    rows = 1,
    dx = 0,
    dy = 0,
    format = "tile",
  ] of grids) {
    if (selection && !selection.includes(sheet)) continue;

    const file = join(folder, sheet + ([1, 7, 8].includes(sheet) ? ".png" : ".jpg"));
    const image = sharp(file);
    const scale = (await image.metadata()).width / 600;
    const side = Math.round(width * scale);

    for (let index = 0; index < rows * columns; index++) {
      const left = Math.round((x + (index % columns) * dx) * scale - side / 2);
      const top = Math.round((y + Math.floor(index / columns) * dy) * scale - side / 2);
      const source = await image
        .clone()
        .extract({ left, top, width: side, height: side })
        .png()
        .toBuffer();

      const number = (counts.get(sheet) ?? 0) + 1;
      counts.set(sheet, number);
      yield {
        sheet,
        recipe: recipes[sheet]?.[number - 1],
        id: `${sheet}-${number}`,
        source,
        format,
      };
    }
  }
}
