import { fill, path } from "../../src/drawing";
import { mark, orbit } from "../../src/marks";

const bud = path(
  "M2 -7 Q1 -28 20 -34 Q24 -36 21 -21 Q36 -25 34 -20 Q29 -3 9 -2 Q5 -2 8 -8 Q2 -5 2 -7Z",
);
export default mark((ink) => orbit(4, fill(bud, ink)));
