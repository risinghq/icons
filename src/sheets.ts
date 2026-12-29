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
const grids: Grid[] = [
  [1, 300, 300, 344],
  [2, 300, 300, 206, 1, 1, 0, 0, "mark"],
  [3, 117, 119, 102, 4, 3, 122, 116],
  [4, 300, 250, 265],
  [5, 300, 250, 265],
  [6, 130.5, 156, 83, 4, 2, 113, 108],
  [7, 121, 96, 46, 5, 4, 89.3, 80, "mono"],
  [8, 300, 250, 265],
  [9, 110.5, 163.5, 74, 5, 2, 94.8, 97],
  [10, 58, 62, 27.4, 15, 8, 34.5, 36.1],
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
  [17, 352, 112, 18, 1, 2, 0, 35, "mono"],
  [17, 352, 196, 18, 1, 4, 0, 35.5, "mono"],
  [17, 352, 352, 18, 1, 2, 0, 36, "mono"],
  [17, 33, 420, 28, 1, 1, 0, 0, "mark"],
];
export const recipes: Record<number, string> = {
  1: "star",
  2: "stamp",
  4: "bee",
  5: "pond",
  8: "bird",
  16: "stride",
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
      yield { sheet, id: `${sheet}-${number}`, source, format };
    }
  }
}
