import { icon, linear, tile } from "../../src/drawing";
import { lime } from "../../src/mascots";

export default icon(({ px }) => tile(lime(px), { background: linear("#00a900", "#057406") }));
