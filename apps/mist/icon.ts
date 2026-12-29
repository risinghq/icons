import { gradient, shadow, tile, type Icon } from "../../src/art";
import { face, place } from "../../src/parts";

export default ((detail) => {
  const cloud =
    gradient("cloud", "#fff", "#adf6ff") +
    '<path fill="url(#cloud)" d="M25 78C1 78 4 46 20 43C18 18 50 10 61 30Q85 22 82 48C100 54 93 78 77 78Z"/>';
  return tile(
    place(
      (detail === "full" ? shadow(cloud) : cloud) + face(detail, "#21348a", 25),
      50,
      50,
      0.97,
      8,
    ),
    "#25dcd4",
    "#2455be",
  );
}) satisfies Icon;
