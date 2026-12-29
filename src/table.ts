import { ellipse, empty, fill, group, icon, move, path, rect, repeat, stroke } from "./drawing";

type Action = "insert" | "delete" | "move";
type Side = "top" | "bottom" | "left" | "right";
const dark = "#333336";

function symbol(action: Action, ink: string, width: number) {
  if (action === "move")
    return fill(path("M46 46V30H37Q33 30 36 26L48 12Q50 9 52 12L64 26Q67 30 63 30H54V46Z"), ink);
  const plus = stroke(path("M50 10V46M32 28H68"), ink, { width });
  return action === "delete" ? move(plus, { angle: 45, pivot: [50, 28] }) : plus;
}

export function table(action: Action, side: Side, menu = false) {
  const angle = { top: 0, left: -90, bottom: 180, right: 90 }[side];
  return icon(({ px, ink = dark }) => {
    const width = px <= 16 ? 8 : menu ? 5 : 6.5;
    const offset = action === "insert" || side === "top" ? 0 : -5;
    const grid = path(
      `M26 ${20 + offset}H21Q15 ${20 + offset} 15 ${26 + offset}V77Q15 84 22 84H78Q85 84 85 77V${26 + offset}Q85 ${20 + offset} 79 ${20 + offset}H74M15 56H85M50 56V84`,
    );
    const cells = px <= 16 ? empty() : fill(rect(15, 56, 70, 28, 6), menu ? "#eee" : "#c9c9c9");
    return move(group(cells, stroke(grid, ink, { width }), symbol(action, ink, width)), {
      angle,
      scale: menu ? 0.94 : 1,
    });
  });
}

export function gear(ink: string) {
  const tooth = fill(rect(64, 48, 6, 13), ink);
  return group(repeat(8, tooth, [67, 68]), stroke(ellipse(67, 68, 11), ink, { width: 8 }));
}
