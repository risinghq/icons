import { fill, move, group } from "../../src/drawing";
import { mark, lens, orbit, turn } from "../../src/marks";

export default mark((ink) => {
  const large = move(turn(fill(lens(32, 17), ink), -47), { x: -9, y: -21 });
  const small = move(turn(fill(lens(25, 10), ink), 30), { x: 13, y: -22 });
  return orbit(4, group(large, small));
});
