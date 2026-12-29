import { group, icon, path, stroke } from "../../src/drawing";
import { gear } from "../../src/table";

export default icon(({ ink = "#333336" }) =>
  group(
    stroke(
      path("M76 37V23Q76 17 70 17H21Q14 17 14 24V74Q14 80 20 80H35V17M14 38H76M14 59H35M55 17V38"),
      ink,
      { width: 7 },
    ),
    gear(ink),
  ),
);
