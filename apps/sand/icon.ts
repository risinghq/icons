import { icon, linear, tile } from "../../src/drawing";
import { hash } from "../../src/relief";

const ink = linear("#282629", "#595959");
export default icon(() => tile(hash(ink, 18, 0.94), { background: linear("#fff1c4", "#e8d3a3") }));
