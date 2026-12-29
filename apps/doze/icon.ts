import {
  ellipse,
  empty,
  fill,
  group,
  icon,
  linear,
  mirrored,
  move,
  path,
  stroke,
  tile,
} from "../../src/drawing";
import { sunrise } from "../sunrise/mark";

function sleepy(px: number) {
  const lid = stroke(path("M31 39Q36 46 41 39"), "#431747", {
    width: px <= 16 ? 5 : 3.5,
    cap: "round",
  });
  const blush = px <= 32 ? empty() : fill(ellipse(29, 47, 5, 2.6), "#ff815b");
  return group(mirrored(group(lid, blush)), fill(ellipse(50, 46, 2.7, 3.6), "#431747"));
}

export default icon(({ px }) => {
  const dawn = sunrise({ px, sun: linear("#fffba4", "#ffbc43"), water: "#fff6d8" });
  return tile(move(group(dawn, sleepy(px)), { angle: -8 }), {
    background: linear("#ff7958", "#c22168"),
  });
});
