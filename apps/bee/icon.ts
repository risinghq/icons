import { ellipse, fill, glow, group, icon, linear, path, shadow, tile } from "../../src/drawing";

const wing = linear("#fff", "#dcdcdc");
const stripe = linear("#555", "#101011");
const honey = glow([0.42, 0.2], 0.8, [0, "#ffbd53"], [0.55, "#ff8900"], [1, "#bc4200"]);

const bee = group(
  fill(path("M40 36Q50 4 62 13Q68 18 48 36Z"), wing),
  fill(ellipse(43, 58, 28, 26), honey),
  fill(path("M37 32C55 41 51 70 32 80Q55 91 64 55L66 47Q55 30 37 32Z"), stripe),
  fill(path("M48 52L65 33C86 18 100 57 72 56Z"), wing),
);

export default icon(({ px }) =>
  tile(px <= 32 ? bee : shadow(bee), { background: linear("#ffcf46", "#ffab00") }),
);
