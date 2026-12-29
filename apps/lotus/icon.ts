import { fill, path } from "../../src/drawing";
import { mark, orbit } from "../../src/marks";

const petal = path("M3 -9Q5 -29 22 -33Q23 -26 19 -19Q26 -23 33 -22Q29 -5 9 -3L12 -12Z");
export default mark((ink) => orbit(4, fill(petal, ink)));
