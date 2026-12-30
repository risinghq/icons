import {
  clip,
  ellipse,
  fill,
  glow,
  group,
  linear,
  move,
  path,
  rect,
  shadow,
  stroke,
  tile,
  type Point,
} from "./drawing";
import { softLight, sparkle } from "./construction";

export function objective(at: Point, r: number, highlight: string, reflection: string) {
  const glass = ellipse(0, 0, 35);
  const element = group(
    fill(ellipse(0, 0, 60), linear("#292a2e", "#191a1e")),
    fill(ellipse(0, 0, 49), linear("#12141b", "#39393e")),
    stroke(ellipse(0, 0, 48), "#131217", { width: 1.5 }),
    clip(
      group(
        fill(glass, "#141522"),
        softLight([-7, -13], [31, 29], highlight),
        softLight([3, 11], [30, 24], reflection),
      ),
      glass,
    ),
    stroke(glass, "#06071799", { width: 1.2 }),
  );
  return move(element, { pivot: [0, 0], scale: r / 60, x: at[0], y: at[1] });
}

function chrome(at: Point, r: number) {
  const ring = ellipse(...at, r);
  return group(
    fill(ring, linear("#ffffff80", "#69442a88")),
    stroke(ring, linear("#ffffffbb", "#ffffff33"), { width: 0.55 }),
  );
}

export function sunset([top, bottom, warm, cool]: string[]) {
  const panel = rect(9.2, 10, 81, 81, 14);
  const body = clip(
    group(
      fill(panel, linear("#ffdfbc", "#855124")),
      softLight([13, 8], [62, 45], cool),
      move(softLight([17, 14], [45, 24], cool), { pivot: [17, 14], angle: -32 }),
      move(softLight([62, 30], [60, 18], warm), { pivot: [62, 30], angle: -42 }),
      softLight([22, 61], [45, 40], "#ffdeac"),
      fill(rect(15, 56.5, 55, 28.5, 7), "#b9763836"),
      stroke(rect(15, 56.5, 55, 28.5, 7), "#fff6", { width: 0.5 }),
      ...[20, 36].map((x) => fill(rect(x, 61.5, 13.5, 18, 3), "#ffefd869")),
    ),
    panel,
  );
  const lens = group(
    chrome([69, 69.5], 27),
    stroke(ellipse(69, 69.5, 24), linear("#ffecce66", "#511d0066"), { width: 4 }),
    objective([69, 69.5], 21, "#388fcc", "#5015a2"),
    stroke(ellipse(69, 69.5, 23.5), glow([0.8, 0.86], 0.35, [0, "#ffffff"], [1, "#ffffff00"]), {
      width: 4,
    }),
  );
  return tile(
    group(
      stroke(panel, "#45454530", { width: 6 }),
      body,
      shadow(lens, { dy: 3, blur: 4, opacity: 0.5 }),
    ),
    {
      background: linear(top, bottom),
    },
  );
}

export function graphite([top, bottom, light]: string[]) {
  const housing = rect(7, 45, 85.5, 48, 15);
  const barrel = ellipse(50, 50.5, 32.4);
  const dot = ellipse(83.5, 16.6, 4.2);
  const lens = group(
    fill(barrel, linear("#373737", "#5b5b5b")),
    stroke(barrel, "#999999", { width: 0.5 }),
    fill(ellipse(50, 50.5, 26.5), linear("#555555", "#252525")),
    stroke(ellipse(50, 50.5, 26.5), "#151515", { width: 0.5 }),
    objective([50, 50.5], 20, "#4492bc", "#632999"),
    fill(ellipse(50, 46, 19), glow([0.5, 0.3], 0.6, [0, "#56bec654"], [1, "#56bec600"])),
  );
  return tile(
    group(
      shadow(fill(housing, linear("#474747", "#393939")), { blur: 5, dy: 0 }),
      fill(rect(35, 7.5, 29, 5.8, 3), "#525252"),
      softLight([83.5, 16.6], [9, 9], "#b56826"),
      fill(dot, light),
      stroke(dot, "#161618", { width: 0.55 }),
      shadow(lens, { blur: 5, dy: 1, opacity: 0.46 }),
    ),
    { background: linear(top, bottom) },
  );
}

export function instant([top, bottom, band]: string[], star: boolean) {
  const badge = path("M27 -5H73L71 6Q70 11 65 11H35Q30 11 29 6Z");
  const rim = ellipse(50, 50, 31.5);
  const optics = group(
    fill(rim, linear("#fafafa", "#a4a7ac")),
    fill(ellipse(50, 50, 28), linear("#eeeeee", "#ffffff")),
    objective([50, 50], 24.5, "#9177b2", "#388b94"),
  );
  const body = group(
    fill(rect(-5, star ? 33 : 29, 110, star ? 55.5 : 59.5), linear("#43444b", band)),
    clip(
      group(
        fill(badge, "#f5eb7c"),
        softLight([27, 5], [21, 25], "#ff469f"),
        softLight([73, 6], [24, 20], "#43d4fa"),
      ),
      badge,
    ),
    shadow(optics, { blur: 7, dy: 0, opacity: 0.48 }),
    star ? fill(sparkle([82, 17], 10), "#22232b") : group(),
  );
  return tile(body, { background: linear(top, bottom) });
}
