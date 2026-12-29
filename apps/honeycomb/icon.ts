import { fill, path, cutout } from "../../src/drawing";
import { mark } from "../../src/marks";

const hex = path(
  "M-3 -34Q0 -36 3 -34L27 -20Q30 -18 30 -15V15Q30 18 27 20L3 34Q0 36 -3 34L-27 20Q-30 18 -30 15V-15Q-30 -18 -27 -20Z",
);
export default mark((ink) => {
  const petals = Array.from({ length: 6 }, (_, i) => {
    const angle = (i * Math.PI) / 3;
    const point = (x: number, y: number) =>
      [x * Math.cos(angle) - y * Math.sin(angle), x * Math.sin(angle) + y * Math.cos(angle)].join(
        " ",
      );
    return path(
      `M${point(0, -31)}C${point(8, -25)} ${point(8, -12)} ${point(0, -5)} C${point(-8, -12)} ${point(-8, -25)} ${point(0, -31)}Z`,
    );
  });
  return cutout(fill(hex, ink), ...petals);
});
