import { icon, fill, tile, group } from "../../src/drawing";
import { sprite } from "../../src/construction";

export default icon(() => {
  const shell = sprite(
    [
      "..#####..",
      ".#######.",
      "#########",
      "#########",
      "#########",
      "#########",
      "#########",
      ".#######.",
      ".#.#.#.#.",
      "..#.#.#..",
      "..#.#.#..",
    ],
    6.15,
  );
  const face = sprite(
    [
      ".........",
      "..#####..",
      ".#######.",
      ".##.#.##.",
      ".##.#.##.",
      ".#######.",
      ".#######.",
      ".........",
      ".........",
      ".........",
      ".........",
    ],
    6.15,
  );
  return tile(group(fill(shell, "#222222"), fill(face, "#ffffff")), { background: "#abff21" });
});
