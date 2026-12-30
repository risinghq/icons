import {
  clip,
  cutout,
  ellipse,
  fill,
  group,
  glow,
  linear,
  path,
  shadow,
  stroke,
  type Paint,
} from "./drawing";
import { softLight, sparkle } from "./construction";

export const cameraLayers = {
  model: "camera" as const,
  tile: true,
  palette: ["#363636", "#131313", "#fea9c5", "#ffcf99", "#adffd9", "#74dffb"],
};

const shell = path(
  "M15 42A11.5 11.5 0 0 1 26.5 30.5H28C35 30.5 32 20.2 42 20.2H58C68 20.2 65 30.5 72 30.5H73.2A11.5 11.5 0 0 1 84.7 42V70.7A11.5 11.5 0 0 1 73.2 82.2H26.5A11.5 11.5 0 0 1 15 70.7Z",
);
const lens = ellipse(50, 54.6, 14.65);
const finder = ellipse(74.8, 40.8, 3.75);

export function camera(colors: readonly Paint[]) {
  if (colors.length !== 6) throw new Error("Camera needs six colors");
  const [top, bottom, pink, gold, mint, blue] = colors.map((color) => {
    if (typeof color !== "string" || !/^#[0-9a-f]{6}$/i.test(color))
      throw new Error("Expected camera colors");
    return color;
  });

  const body = clip(
    group(
      fill(shell, linear("#ffffff", "#e3e2ec")),
      softLight([38, 67], [25, 39], gold),
      softLight([61, 68], [22, 39], mint),
      softLight([21, 60], [17, 33], pink),
      softLight([75, 63], [17, 30], blue),
      softLight([50, 84], [60, 13], "#ffffff"),
      fill(
        ellipse(50, 57, 23),
        glow(
          [0.5, 0.5],
          0.5,
          [0, "#00000055"],
          [0.55, "#00000038"],
          [0.8, "#0000000e"],
          [1, "#00000000"],
        ),
      ),
      stroke(lens, "#ffffff77", { width: 1 }),
      stroke(shell, "#ffffff88", { width: 1.1 }),
    ),
    shell,
  );

  const frame = shadow(cutout(body, lens, finder), { blur: 3.6, dy: 2.2, opacity: 0.55 });
  const star = sparkle([83.1, 19.1], 7.6);

  return group(
    fill(path("M26 .55H74Q99.8 .55 99.8 26V74Q99.8 100 74 100H26Q0 100 0 74V26Q0 .55 26 .55Z"), {
      kind: "linear",
      stops: [
        [0, top],
        [0.54, "#212121"],
        [1, bottom],
      ],
    }),
    frame,
    fill(star, linear("#ffffff", "#bcbcbc")),
    stroke(star, "#dddddd", { width: 0.55, join: "round" }),
  );
}
