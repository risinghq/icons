import { icon, ellipse, group, tile, linear, fill, move } from "../../src/drawing";
import { bloomLight } from "../../src/construction";

export default icon(({ px }) => {
  const orb = bloomLight(ellipse(50, 50, 34), "#edffff", [
    { at: [36, 72], radius: 42, color: "#e300ff" },
    { at: [53, 60], radius: 38, color: "#4130ff" },
    { at: [76, 49], radius: 28, color: "#07bbff" },
  ]);
  const eyes = [42, 59].map((x) => fill(ellipse(x, 37, px <= 24 ? 6.7 : 6, 8.6), "#0d0019"));
  return tile(group(orb, move(group(...eyes), { angle: -11 })), {
    background: linear("#160139", "#0a011a"),
  });
});
