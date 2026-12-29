import { fill, move, group } from "../../src/drawing";
import { mark, lens, orbit, turn } from "../../src/marks";

export default mark((ink) => {
  const leaf = fill(lens(26, 12), ink);
  const outer = move(turn(leaf, 60), { x: -18, y: -23 });
  const inner = move(turn(leaf, 60), { x: 1, y: -23 });
  return orbit(4, group(outer, inner));
});
