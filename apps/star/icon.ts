import { ellipse, fill, group, icon, linear, path, tile } from "../../src/drawing";

const outline = path(
  "M-4 24L16 31Q18 33 19 30Q27 9 33 10Q40 9 47 30Q48 33 50 32L65 26Q81 22 75 39L70 52Q69 54 71 55L85 60Q99 69 84 77L69 84L77 105H-4Z",
);
const star = fill(outline, linear("#272727", "#101010"));

function eye(x: number, y: number, radius: number) {
  return group(
    fill(ellipse(x, y, radius), "#e8e8e8"),
    fill(ellipse(x + 6, y - 4, radius * 0.48), "#181818"),
  );
}

export default icon(({ px }) => {
  const radius = px <= 32 ? 10 : 8.6;
  return tile(group(star, eye(30, 60, radius), eye(51, 55, radius)), {
    background: linear("#f3f3f3", "#dedede"),
  });
});
