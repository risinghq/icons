import sharp from "sharp";
import { size } from "./compare";
import { loadProof } from "./proof-store";

export function proofImage(proof: string) {
  const encoded = proof.split(",")[1];
  if (!encoded) throw new Error("Invalid proof data");
  return sharp(Buffer.from(encoded, "base64"));
}

export async function proofReference(proof: string) {
  const pair = proofImage(proof);
  const reference = await pair
    .clone()
    .extract({ left: 0, top: 0, width: size, height: size })
    .png()
    .toBuffer();
  const pixel = await pair
    .clone()
    .extract({ left: 0, top: 0, width: 1, height: 1 })
    .removeAlpha()
    .raw()
    .toBuffer();
  return { reference, background: "#" + pixel.toString("hex") };
}

export async function referencePanel(id: string) {
  return proofReference(await loadProof(id));
}
