import { icon, linear, tile } from "../../src/drawing";
import { comet } from "../../src/mascots";

export default icon(({ px }) =>
  tile(comet(4.1, 4, linear("#fff", "#ffe4e9"), "#0c0809", px <= 24), { background: "#ff3859" }),
);
