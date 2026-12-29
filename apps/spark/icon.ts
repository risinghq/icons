import {
  ellipse,
  fill,
  group,
  icon,
  linear,
  move,
  path,
  repeat,
  shadow,
  tile,
} from "../../src/drawing";
import { face } from "../../src/parts";

const ray = fill(path("M35 26L45 10Q50 2 55 10L65 26Z"), linear("#ff9352", "#ffcd49"));

export default icon(({ px }) => {
  const sun = group(repeat(px <= 32 ? 6 : 8, ray), fill(ellipse(50, 50, 31), "#ffcd49"));
  const mascot = group(px <= 32 ? sun : shadow(sun), face(px));
  return tile(move(mascot, { angle: -12 }), { background: linear("#5030a2", "#200f51") });
});
