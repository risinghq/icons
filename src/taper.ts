import type { TaperPoint } from "./drawing";

const samplesPerSpan = 12;

type Section = { x: number; y: number; radius: number };

// A Catmull-Rom spline passes through every point, so an edited point stays
// where it was put. The first and last points repeat to end the spline there.
function sections(points: readonly TaperPoint[]): Section[] {
  const at = (index: number) => points[Math.max(0, Math.min(points.length - 1, index))];
  const sampled: Section[] = [];

  for (let span = 0; span < points.length - 1; span++) {
    const neighbors = [at(span - 1), at(span), at(span + 1), at(span + 2)];
    const last = span === points.length - 2;
    for (let step = 0; step < samplesPerSpan + Number(last); step++) {
      const t = step / samplesPerSpan;
      const [x, y, width] = [0, 1, 2].map((axis) => {
        const [a, b, c, d] = neighbors.map((point) => point[axis]);
        const slope = c - a;
        const bend = 2 * a - 5 * b + 4 * c - d;
        const twist = 3 * b - a - 3 * c + d;
        return b + (slope * t + bend * t * t + twist * t * t * t) / 2;
      });
      sampled.push({ x, y, radius: Math.max(0, width / 2) });
    }
  }
  return sampled;
}

function coordinates(x: number, y: number) {
  return Math.round(x * 100) / 100 + " " + Math.round(y * 100) / 100;
}

function sidePoint(sampled: Section[], index: number, sign: 1 | -1) {
  const before = sampled[Math.max(0, index - 1)];
  const after = sampled[Math.min(sampled.length - 1, index + 1)];
  const length = Math.hypot(after.x - before.x, after.y - before.y) || 1;
  const { x, y, radius } = sampled[index];
  const offset = (sign * radius) / length;
  return coordinates(x + (before.y - after.y) * offset, y + (after.x - before.x) * offset);
}

export function taperOutline(points: readonly TaperPoint[]) {
  if (points.length < 2) throw new Error("taper needs two or more points");
  if (points.some((point) => point.length !== 3 || !point.every(Number.isFinite)))
    throw new Error("taper points must be finite [x, y, width] values");
  if (points.some(([, , width]) => width < 0)) throw new Error("taper width must not be negative");

  const sampled = sections(points);
  const indexes = [...sampled.keys()];
  const left = indexes.map((index) => sidePoint(sampled, index, 1));
  const right = indexes.map((index) => sidePoint(sampled, index, -1)).reverse();

  const cap = ({ radius }: Section) => `A${radius} ${radius} 0 0 0 `;
  const endCap = cap(sampled[sampled.length - 1]);
  const startCap = cap(sampled[0]);
  return `M${left.join("L")}${endCap}${right.join("L")}${startCap}${left[0]}Z`;
}
