import {
  clip,
  cutout,
  ellipse,
  fill,
  group,
  icon,
  linear,
  path,
  rect,
  shadow,
  tile,
} from "../../src/drawing";

const outline = path("M50 90C45 90 15 56 15 39A35 32 0 0 1 85 39C85 56 55 90 50 90Z");
const crease = path("M35 0L62 0L68 100L41 100Z");
const turn = path("M62 0H100V100H68Z");

export default icon(({ px }) => {
  const paper = group(
    fill(rect(0, 0, 100, 100), linear("#c9ffcd", "#2acba2")),
    fill(crease, linear("#52edcc", "#067990")),
    fill(turn, linear("#caffdf", "#30e2c3")),
  );
  const pin = cutout(clip(paper, outline), ellipse(50, 39, px <= 16 ? 16 : 13));
  return tile(px <= 32 ? pin : shadow(pin), { background: linear("#15385c", "#0a1236") });
});
