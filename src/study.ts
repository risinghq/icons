import { comet, flash, hatchling } from "./mascots";
import { cutout, ellipse, fill, group, move, path, rect, repeat, type Icon } from "./drawing";
import { finishes, fold, petal, ribbon, surface, type Colors, type Finish } from "./finish";

export const families = {
  Lunario: ["Eclipse", "Orbit", "Nightfall"],
  Verbatim: ["Wave", "Playback", "Dialogue"],
  Tasks: ["Done", "Stack", "List"],
  Flower: ["Bloom", "Pinwheel", "Daisy"],
  Mascots: ["Gecko", "Flash", "Comet"],
} as const;
export type Family = keyof typeof families;
export const limits = {
  count: [3, 10],
  weight: [6, 16],
  gap: [3, 15],
  angle: [-45, 45],
  scale: [75, 110],
  x: [-6, 6],
  y: [-6, 6],
  radius: [0, 50],
} as const;
type Controls = Record<keyof typeof limits, number>;
export type Study = Controls & {
  family: Family;
  variant: number;
  finish: Finish;
  colors: Colors;
  optical: boolean;
};
const palettes: Colors[] = [
  ["#281465", "#786aff", "#fff4bc"],
  ["#003c4b", "#00ae93", "#befff2"],
  ["#b31f44", "#ff8051", "#fff6df"],
  ["#152036", "#495879", "#f8faff"],
  ["#2745ce", "#61baff", "#f7fffe"],
  ["#ffbe37", "#ffe68b", "#52202e"],
  ["#6737d7", "#ff89c4", "#fff5f9"],
  ["#08462e", "#72bd51", "#efffb6"],
  ["#64233b", "#e76280", "#ffdeba"],
  ["#c5e4ff", "#f5fbff", "#172b88"],
];

export function directions(family: Family): Study[] {
  return Array.from({ length: 30 }, (_, i) => ({
    family,
    variant: i % 3,
    finish: finishes[(i + 2) % 4],
    colors: [...palettes[(i + Object.keys(families).indexOf(family) * 2) % 10]] as Colors,
    count: 3 + ((i * 5) % 8),
    weight: 8 + ((i * 3) % 7),
    gap: 5 + ((i * 5) % 9),
    angle: family === "Flower" ? (i * 11) % 45 : [0, -10, 6, 0, 12][i % 5],
    scale: 94 + (i % 4) * 4,
    x: 0,
    y: 0,
    radius: [32, 50, 22, 38, 12][i % 5],
    optical: true,
  }));
}

export function readStudy(value: Study) {
  if (
    !value ||
    typeof value.family !== "string" ||
    !Object.hasOwn(families, value.family) ||
    ![0, 1, 2].includes(value.variant) ||
    !finishes.includes(value.finish) ||
    typeof value.optical !== "boolean" ||
    !Array.isArray(value.colors) ||
    value.colors.length !== 3 ||
    !value.colors.every((c) => typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c))
  )
    throw new Error("Invalid studio design");
  for (const [key, [min, max]] of Object.entries(limits)) {
    const n = value[key as keyof Controls];
    if (!Number.isInteger(n) || n < min || n > max) throw new Error("Invalid " + key);
  }
  return value;
}

export function variations(parent: Study): Study[] {
  return directions(parent.family).map((direction, i) => {
    if (!i) return structuredClone(parent);
    const relative = (key: keyof Controls, spread: number) => {
      const [min, max] = limits[key];
      return Math.max(
        min,
        Math.min(max, parent[key] + (direction[key] % (2 * spread + 1)) - spread),
      );
    };
    return {
      ...parent,
      finish: i % 3 ? direction.finish : parent.finish,
      colors: i % 2 ? ([...parent.colors] as Colors) : direction.colors,
      count: relative("count", 3),
      gap: relative("gap", 5),
      angle: relative("angle", 14),
      weight: relative("weight", 4),
      radius: direction.radius,
      scale: relative("scale", 8),
    };
  });
}

const star = path("M72 12Q74 27 87 29Q74 31 72 46Q70 31 57 29Q70 27 72 12Z");
const bubble = path("M15 38Q15 19 34 19H66Q85 19 85 38V54Q85 73 66 73H48L27 86V72Q15 70 15 54Z");

export function design(study: Study): Icon {
  const { family, variant, weight, count, angle, x, y, scale, radius, finish, colors, optical } =
    readStudy(study);
  return ({ px }) => {
    const small = optical && px <= 24;
    const w = small ? Math.max(10, weight) : weight;
    const gap = small ? Math.max(9, study.gap) : study.gap;
    const [, shine, ink] = colors;
    const tint = finish === "Glass" ? ink + "91" : shine;
    const check = ribbon("M25 50L43 68L76 32", w, ink);

    function motif() {
      switch (families[family][variant]) {
        case "Gecko":
          return move(hatchling(ink, colors[0], w + 2, gap, small), { scale: 0.83, y: -5 });
        case "Flash":
          return flash(count, w * 0.32, gap, ink, colors[0], small);
        case "Comet":
          return comet(w * 0.35, gap, ink, colors[0], small);
        case "Eclipse":
          return group(
            cutout(fill(ellipse(49, 51, 30 + w * 0.35), ink), ellipse(60 + gap, 36, 30)),
            fill(star, ink),
          );
        case "Orbit":
          return group(
            move(ribbon("M14 50A36 14 0 1 0 86 50A36 14 0 1 0 14 50", w * 0.48, ink), {
              angle: -35,
            }),
            fill(ellipse(50, 50, 14 + gap * 0.6), ink),
          );
        case "Nightfall":
          return group(
            cutout(fill(ellipse(50, 43, 20 + gap * 0.6), ink), rect(10, 54, 80, 40)),
            ribbon("M20 64H80", w * 0.58, ink),
            ribbon("M35 78H65", w * 0.48, ink),
          );
        case "Wave": {
          const bars = small ? Math.min(5, count) : count;
          const step = (52 + gap) / (bars - 1);
          return group(
            ...Array.from({ length: bars }, (_, i) => {
              const h = 12 + 20 * Math.sin((Math.PI * i) / (bars - 1)) ** 2 * (i % 2 ? 0.65 : 1);
              return ribbon(
                `M${50 + (i - (bars - 1) / 2) * step} ${50 - h}v${2 * h}`,
                Math.min(step * 0.68, w),
                ink,
              );
            }),
          );
        }
        case "Playback":
          return cutout(
            fill(bubble, ink),
            path(`M42 ${32 - gap / 2}L${63 + gap / 2} 46L42 ${60 + gap / 2}Z`),
          );
        case "Dialogue":
          return group(
            move(fill(bubble, tint), { scale: 0.79, x: 9, y: -9 }),
            move(cutout(fill(bubble, ink), rect(29, 40, 42, w, gap)), { scale: 0.8, x: -9, y: 9 }),
          );
        case "Done":
          return group(fold(rect(16, 16, 68, 68, gap), ink + "38", colors[0]), check);
        case "Stack":
          return group(
            ...[0, 1, 2].map((i) =>
              move(fill(rect(25, 23, 50, 54, gap), [tint, colors[0], ink][i]), {
                angle: (i - 1) * 15,
                x: (i - 1) * 9,
                y: (i - 1) * 4,
              }),
            ),
            move(ribbon("M31 47L46 61L71 34", w, colors[0]), { scale: 0.75, x: 8, y: 5 }),
          );
        case "List":
          return group(
            ...[30, 50, 70].map((cy, i) =>
              group(
                fill(ellipse(24, cy, w * 0.47), ink),
                fill(rect(39, cy - w * 0.45, 42 - i * gap * 0.6, w * 0.9, 5), ink),
              ),
            ),
          );
        default: {
          const size = small ? Math.min(count, 7) : count;
          const shape =
            variant === 2 ? ellipse(50, 26, w * 0.64, 16) : petal(w, variant === 1 ? 15 : 0);
          const petals = repeat(size, fill(shape, finish === "Glass" ? ink + "bf" : ink));
          return cutout(group(petals, fill(ellipse(50, 50, 13), ink)), ellipse(50, 50, gap * 0.78));
        }
      }
    }

    return surface(
      finish,
      colors,
      move(motif(), { angle, x, y, scale: scale / 100 }),
      radius,
      small,
    );
  };
}
