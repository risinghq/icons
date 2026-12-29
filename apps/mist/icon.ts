import { fill, group, icon, linear, move, path, shadow, tile } from "../../src/drawing";
import { face } from "../../src/parts";

const cloud = fill(
  path("M25 78C1 78 4 46 20 43C18 18 50 10 61 30Q85 22 82 48C100 54 93 78 77 78Z"),
  linear("#fff", "#adf6ff"),
);

export default icon(({ px }) => {
  const mascot = group(px > 32 ? shadow(cloud) : cloud, face(px, "#21348a", 25));
  return tile(move(mascot, { scale: 0.97, angle: 8 }), {
    background: linear("#25dcd4", "#2455be"),
  });
});
