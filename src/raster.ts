export const size = 192;

export function distanceField(mask: Uint8Array) {
  const missing = 1e6;
  const diagonal = Math.SQRT2;
  const distance = new Float32Array(mask.length);
  for (let pixel = 0; pixel < mask.length; pixel++) distance[pixel] = mask[pixel] ? 0 : missing;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const pixel = y * size + x;
      if (!distance[pixel]) continue;
      let best = distance[pixel];
      if (x) best = Math.min(best, distance[pixel - 1] + 1);
      if (y) best = Math.min(best, distance[pixel - size] + 1);
      if (x && y) best = Math.min(best, distance[pixel - size - 1] + diagonal);
      if (x < size - 1 && y) best = Math.min(best, distance[pixel - size + 1] + diagonal);
      distance[pixel] = best;
    }
  }

  for (let y = size - 1; y >= 0; y--) {
    for (let x = size - 1; x >= 0; x--) {
      const pixel = y * size + x;
      if (!distance[pixel]) continue;
      let best = distance[pixel];
      if (x < size - 1) best = Math.min(best, distance[pixel + 1] + 1);
      if (y < size - 1) best = Math.min(best, distance[pixel + size] + 1);
      if (x < size - 1 && y < size - 1)
        best = Math.min(best, distance[pixel + size + 1] + diagonal);
      if (x && y < size - 1) best = Math.min(best, distance[pixel + size - 1] + diagonal);
      distance[pixel] = best;
    }
  }
  return distance;
}
