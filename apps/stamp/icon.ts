import {
  cutout,
  ellipse,
  fill,
  group,
  icon,
  linear,
  move,
  path,
  rect,
  shadow,
  stroke,
} from "../../src/drawing";

function paper(count: number) {
  const holes = Array.from({ length: count }, (_, i) => {
    const offset = ((i + 0.5) * 100) / count;
    const radius = 23 / count;
    return [
      ellipse(offset, 0, radius),
      ellipse(offset, 100, radius),
      ellipse(0, offset, radius),
      ellipse(100, offset, radius),
    ];
  });
  const sheet = fill(rect(0, 0, 100, 100, 6), linear("#bcff54", "#68a81b"));
  return cutout(sheet, ...holes.flat());
}

const ink = linear("#050801", "#2e420f");
const eyes = group(
  ...[32, 61].map((x) =>
    group(fill(rect(x, 21, 22, 36, 11), ink), fill(ellipse(x + 16, 27, 3.5, 3), "white")),
  ),
);
const mouth = stroke(path("M22 56Q26 66 38 67"), "#131b06", { width: 6, cap: "round" });

export default icon(({ px }) => {
  const expression = move(group(px <= 32 ? eyes : shadow(eyes), mouth), { angle: -12 });
  return move(group(paper(px <= 32 ? 2 : 3), expression), { angle: -7.5, scale: [0.85, 0.88] });
});
