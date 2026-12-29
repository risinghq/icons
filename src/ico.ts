export function ico(images: Map<number, Buffer>) {
  const directory = Buffer.alloc(6 + 16 * images.size);
  directory.writeUInt16LE(1, 2);
  directory.writeUInt16LE(images.size, 4);

  let entry = 6;
  let offset = directory.length;
  for (const [size, png] of images) {
    directory[entry] = size;
    directory[entry + 1] = size;
    directory.writeUInt16LE(1, entry + 4);
    directory.writeUInt16LE(32, entry + 6);
    directory.writeUInt32LE(png.length, entry + 8);
    directory.writeUInt32LE(offset, entry + 12);

    entry += 16;
    offset += png.length;
  }

  return Buffer.concat([directory, ...images.values()]);
}
