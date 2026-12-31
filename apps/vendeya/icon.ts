import { fill, icon, move, path, tile } from "../../src/drawing";

// A V that is also a check mark: the sale is closed.
const check = path("M8 30H33L47 62L69 8H94L59 92H36Z");

export default icon(({ px }) =>
  tile(move(fill(check, "#fff"), { scale: px <= 32 ? 0.7 : 0.6 }), { background: "#161618" }),
);
