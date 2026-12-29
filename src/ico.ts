export function ico(images: ReadonlyMap<number, Uint8Array>) {
  const header = 6 + 16 * images.size;
  const total = Array.from(images.values()).reduce((bytes, png) => bytes + png.length, header);
  const file = new Uint8Array(total);
  const directory = new DataView(file.buffer);
  directory.setUint16(2, 1, true);
  directory.setUint16(4, images.size, true);

  let entry = 6;
  let offset = header;
  for (const [size, png] of images) {
    file[entry] = size;
    file[entry + 1] = size;
    directory.setUint16(entry + 4, 1, true);
    directory.setUint16(entry + 6, 32, true);
    directory.setUint32(entry + 8, png.length, true);
    directory.setUint32(entry + 12, offset, true);
    file.set(png, offset);
    entry += 16;
    offset += png.length;
  }
  return file;
}
