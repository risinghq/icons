import { icon, linear, tile } from "../../src/drawing";
import { sunrise } from "./mark";

export default icon(({ px }) =>
  tile(
    sunrise({
      px,
      sun: linear("#fff490", "#ff893b"),
      water: "#fff9ed",
      lift: true,
    }),
    { background: linear("#512786", "#191141") },
  ),
);
