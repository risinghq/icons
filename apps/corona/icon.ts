import { fill, path } from "../../src/drawing";
import { mark, orbit } from "../../src/marks";

const crown = path("M-28 -23Q-21 -26 -10 -18Q-14 -29 -5 -36C6 -22 -14 -1 -28 -23Z");
export default mark((ink) => orbit(6, fill(crown, ink)));
