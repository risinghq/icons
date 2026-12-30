import { cutout, ellipse, fill, group, path, type Icon, type Point } from "./drawing";

export const birds = ["eider", "swan", "gull", "goose"] as const;

export function bird(name: (typeof birds)[number]): Icon {
  return ({ px, ink }) => {
    const small = px <= 24;
    const dark = ink ?? "#000000";
    const mid = ink ?? "#999999";
    function profile(outline: string, [x, y]: Point, r: number) {
      return cutout(fill(path(outline), dark), ellipse(x, y, small ? Math.max(4.7, r) : r));
    }
    switch (name) {
      case "eider":
        return group(
          fill(path("M17 31Q17 26 22 25L38 20Q41 19 41 22V31Z"), mid),
          profile(
            `M7 50H62A9.5 9.5 0 0 0 62 31H47Q44 31 44 28V19Q44 9 54 9A42 42 0 1 1 19 79Q18 77 21 77H44A3 3 0 0 0 44 ${small ? 68 : 72}H24Q7 72 7 50Z`,
            [53, 19],
            2.8,
          ),
        );
      case "swan":
        return group(
          fill(path(small ? "M78 10L96 15L78 20Z" : "M82 12L93 14Q89 17 82 18Z"), mid),
          fill(path(`M6 70Q49 68 59 36Q${small ? 75 : 81} ${small ? 88 : 94} 6 70Z`), mid),
          profile(
            "M10 75C32 83 79 87 61 37C58 17 59 6 71 6C82 6 84 18 75 20C68 21 69 30 77 49C94 96 41 113 10 75Z",
            [74, 13],
            1.6,
          ),
        );
      case "gull":
        return group(
          fill(path("M5 63L60 51V43H81V54C81 100 16 111 5 63Z"), dark),
          cutout(
            fill(path("M14 57L59 48V16A11 11 0 0 1 81 16V44L59 48A23 23 0 0 1 14 57Z"), mid),
            ellipse(71, 18, small ? 4.8 : 2.5),
          ),
          fill(path("M77 22H91Q95 22 95 26V30H77A4 4 0 0 1 77 22Z"), dark),
        );
      case "goose": {
        const head = profile(
          "M21 32Q24 27 35 27C42 0 88 25 70 70L88 72A45 45 0 0 1 30 92C25 72 47 66 36 59C62 57 65 37 21 32Z",
          [43, 26],
          2.4,
        );
        const moon = path(
          "M12 77A45 45 0 1 1 88 72L70 70C88 25 42 0 35 27Q24 27 21 32C65 37 62 57 36 59Q20 63 12 77Z",
        );
        return group(
          ink ? group() : fill(moon, "#cccccc"),
          small ? head : cutout(head, path("M42 36C55 37 44 19 55 23Q66 31 53 41Z")),
        );
      }
    }
  };
}
