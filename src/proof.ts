import sharp from "sharp";
import { compare, size } from "./compare";
import { crops, recipes } from "./sheets";
import { loadIcon } from "./catalog";

export async function writeProofs(folder: string) {
  const entries = [];
  const backgrounds: Record<number, string> = {
    2: "#041e04",
    4: "#000000",
    5: "#123907",
    7: "#101010",
    13: "#000000",
    16: "#242424",
  };
  const groups: Record<number, string> = { 7: "marks", 13: "characters" };
  const strips: Buffer[] = [];
  for await (const { source, sheet, recipe: name } of crops(
    folder,
    Object.keys(recipes).map(Number),
  )) {
    if (!name) continue;
    const drawing = (await loadIcon(name))(1024, sheet === 7 ? "#dddddd" : undefined);
    const background = backgrounds[sheet] ?? "#bdbdbd";
    const { strip, error } = await compare(source, drawing, background);
    await Bun.write("out/atlas/" + name + ".png", strip);
    await Bun.write("out/atlas/" + name + ".svg", drawing);
    entries.push({
      id: name,
      group: groups[sheet] ?? "recipes",
      error: Number(error.toFixed(2)),
    });
    console.log(name, error.toFixed(2));
    strips.push(strip);
  }

  const canvas = sharp({
    create: { width: size * 4, height: size * strips.length, channels: 3, background: "black" },
  });
  const proof = canvas.composite(
    strips.map((input, index) => ({ input, top: index * size, left: 0 })),
  );
  await Bun.write("out/proof.png", await proof.png().toBuffer());
  return entries;
}

if (import.meta.main) await writeProofs(process.argv[2]);
