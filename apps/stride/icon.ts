import { gradient, tile, type Icon } from "../../src/art";
import { place } from "../../src/parts";

export default ((detail) => {
  const head = place(
    '<ellipse cx="50" cy="50" rx="8" ry="10" fill="#393939"/>',
    49.5,
    30.5,
    1,
    -33,
  );
  const body =
    '<path fill="url(#ink)" d="M58 22C55 14 63 14 65 21Q72 36 63 46Q59 50 61 57Q69 57 77 63L81 60Q86 58 88 62L79 71Q77 73 74 71C62 64 51 69 45 77C38 87 25 84 22 72Q22 69 20 68Q12 67 12 61Q12 59 15 60L26 62Q28 62 28 66C27 75 36 76 39 69C44 56 40 48 34 49C27 49 30 60 23 58C17 56 23 44 31 41Q38 38 46 42C57 47 64 37 60 28Z"/>';
  const trademark =
    detail === "full"
      ? '<path d="M69.5 20.5H73M71.25 20.5V24M74 24V20.5L75.5 23L77 20.5V24" stroke="#393939" stroke-width=".9" fill="none"/>'
      : "";
  return tile(
    gradient("ink", "#424242", "#050505") + head + body + trademark,
    "#b6ed68",
    "#abef56",
  );
}) satisfies Icon;
