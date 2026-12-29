import sharp from "sharp";
import { compare, size } from "./compare";
import { crops, recipes } from "./sheets";
import { loadIcon } from "./catalog";

export async function writeProofs(folder: string) {
  const entries: { id: string; source?: string; group: string; error: number }[] = [];
  const backgrounds: Record<number, string> = {
    2: "#041e04",
    4: "#000000",
    5: "#123907",
    7: "#101010",
    11: "#9949f5",
    15: "#282828",
    17: "#f1f1f1",
    13: "#000000",
    16: "#242424",
  };
  const groups: Record<number, string> = {
    7: "marks",
    11: "stickers",
    13: "characters",
    15: "relief",
    17: "actions",
  };
  const strips: Buffer[] = [];
  for await (const { source, sheet, recipe: id } of crops(
    folder,
    Object.keys(recipes).map(Number),
  )) {
    if (!id) continue;
    const drawing = (await loadIcon(id))(1024, sheet === 7 ? "#dddddd" : undefined);
    const background =
      id.endsWith("-menu") && id !== "row-up-menu" ? "white" : (backgrounds[sheet] ?? "#bdbdbd");
    const { strip, error } = await compare(source, drawing, background);
    await Bun.write("out/atlas/" + id + ".png", strip);
    await Bun.write("out/atlas/" + id + ".svg", drawing);
    entries.push({
      id,
      group: groups[sheet] ?? "recipes",
      error: Number(error.toFixed(2)),
    });
    console.log(id, error.toFixed(2));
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
