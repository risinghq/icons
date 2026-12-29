// Count foreground islands and enclosed spaces separately. A diagonal
// contact connects ink but still blocks the background from flowing through.
export function features(mask: boolean[], size: number) {
  const seen = new Set<number>();
  let islands = 0,
    holes = 0;

  for (let i = 0; i < mask.length; i++) {
    if (seen.has(i)) continue;
    const pending = [i];
    let border = false;
    seen.add(i);

    while (pending.length) {
      const index = pending.pop()!;
      const x = index % size,
        y = Math.floor(index / size);
      if (x === 0 || y === 0 || x === size - 1 || y === size - 1) border = true;

      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          if (!mask[i] && dx && dy) continue;
          if (x + dx < 0 || x + dx >= size || y + dy < 0 || y + dy >= size) continue;
          const next = index + dx + dy * size;
          if (!seen.has(next) && mask[next] === mask[i]) {
            seen.add(next);
            pending.push(next);
          }
        }
    }

    if (mask[i]) islands++;
    else if (!border) holes++;
  }
  return { islands, holes };
}

export async function raster(image: HTMLImageElement) {
  await image.decode();
  const size = image.naturalWidth;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const context = canvas.getContext("2d")!;
  context.drawImage(image, 0, 0);
  return canvas;
}

export async function inspect(image: HTMLImageElement, ink: string) {
  const canvas = await raster(image);
  const context = canvas.getContext("2d")!;
  const size = canvas.width;
  const pixels = context.getImageData(0, 0, size, size).data;

  const rgb = [1, 3, 5].map((i) => parseInt(ink.slice(i, i + 2), 16));
  const mask = Array.from(
    { length: size * size },
    (_, i) => pixels[i * 4 + 3] > 128 && rgb.every((c, k) => Math.abs(pixels[i * 4 + k] - c) < 58),
  );
  return features(mask, size);
}
