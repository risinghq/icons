import type { Point } from "./drawing";

// Lengths are canvas units. An arm this short sees a corner before it sees the
// bend of a small round tip.
const cornerArm = 2.2;
const cornerTurn = Math.PI / 3.6;
const cornerSharpness = 0.8;
const bluntReach = 0.9;
const tangentArm = 1.6;
const knotSpacing = 1;

// A side is straight when it bows less than this. Few arcs are this flat over
// the shortest side.
const shortestSide = 8;
const sideBow = 0.06;

// A longer span can fit where a shorter one failed, but rarely after this many.
const failuresBeforeStop = 10;
const fitSamples = 20;

type Span = { controls: [Point, Point] | null; error: number };
type Knot = { index: number; arriving: Point; leaving: Point; breaks: boolean };
type Side = { from: number; to: number; along: Point };

const add = (a: Point, b: Point, scale = 1): Point => [a[0] + b[0] * scale, a[1] + b[1] * scale];
const dot = (a: Point, b: Point) => a[0] * b[0] + a[1] * b[1];
const distance = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);

function direction(from: Point, to: Point): Point {
  const length = distance(from, to) || 1;
  return [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
}

// Stops at a corner, so that a tangent never reaches across it.
function armEnd(loop: Point[], from: number, step: 1 | -1, arm: number, corners?: Set<number>) {
  let at = from;
  for (let walked = 0; walked < loop.length / 2; walked++) {
    at = (at + step + loop.length) % loop.length;
    if (corners?.has(at) || distance(loop[from], loop[at]) >= arm) break;
  }
  return loop[at];
}

function turnAt(loop: Point[], index: number, arm: number) {
  const before = direction(armEnd(loop, index, -1, arm), loop[index]);
  const after = direction(loop[index], armEnd(loop, index, 1, arm));
  return Math.acos(Math.max(-1, Math.min(1, dot(before, after))));
}

// A corner makes its whole turn at one point. A round stroke end spreads it, so
// half the arm sees half the turn.
function findCorners(loop: Point[], sharpShare: number) {
  const turns = loop.map((_, index) => {
    const turn = turnAt(loop, index, cornerArm);
    return turnAt(loop, index, cornerArm / 2) >= turn * sharpShare ? turn : 0;
  });

  const corners = new Set<number>();
  const sharpestFirst = [...turns.keys()].sort((a, b) => turns[b] - turns[a]);
  for (const index of sharpestFirst) {
    if (turns[index] < cornerTurn) break;
    const taken = [...corners].some((corner) => distance(loop[corner], loop[index]) < cornerArm);
    if (!taken) corners.add(index);
  }
  return corners;
}

// The point where the edges on both sides of a corner would meet.
function edgesMeet(loop: Point[], corner: number): Point | undefined {
  const nearBefore = armEnd(loop, corner, -1, bluntReach);
  const nearAfter = armEnd(loop, corner, 1, bluntReach);
  const before = direction(armEnd(loop, corner, -1, cornerArm), nearBefore);
  const after = direction(armEnd(loop, corner, 1, cornerArm), nearAfter);

  const cross = before[0] * after[1] - before[1] * after[0];
  if (Math.abs(cross) < 0.1) return undefined;
  const gap = add(nearAfter, nearBefore, -1);
  const along = (gap[0] * after[1] - gap[1] * after[0]) / cross;
  const meeting = add(nearBefore, before, along);
  return along > 0 && distance(meeting, loop[corner]) <= bluntReach ? meeting : undefined;
}

// Pixels blunt a sharp corner. Extending its two edges until they meet restores
// it, and drops the bent points that would bow the straight side next to it.
function sharpenCorners(loop: Point[], sharpShare: number) {
  const corners = findCorners(loop, sharpShare);
  const meetings = new Map<number, Point>();
  for (const corner of corners) {
    const meeting = edgesMeet(loop, corner);
    if (meeting) meetings.set(corner, meeting);
  }

  const sharpened: Point[] = [];
  const sharpenedCorners = new Set<number>();
  loop.forEach((point, index) => {
    const isCorner = corners.has(index);
    const isBlunted = [...meetings.keys()].some(
      (corner) => distance(loop[corner], point) < bluntReach,
    );
    if (isBlunted && !isCorner) return;
    if (isCorner) sharpenedCorners.add(sharpened.length);
    sharpened.push(meetings.get(index) ?? point);
  });
  return { loop: sharpened, corners: sharpenedCorners };
}

function straightReach(loop: Point[], from: number, corners: Set<number>, bow: number) {
  const twice = [...loop, ...loop];
  let to = from + 1;
  while (to < from + loop.length - 1 && !corners.has(to % loop.length)) {
    if (lineError(twice.slice(from, to + 2)) > bow) break;
    to++;
  }
  return to;
}

// The straight sides, longest first. A curve that covered a side and the round
// corner beside it would bow the side. `to` may run past the end of the loop.
function findSides(loop: Point[], corners: Set<number>, bow: number): Side[] {
  const candidates = loop
    .map((point, from): Side => {
      const to = straightReach(loop, from, corners, bow);
      return { from, to, along: direction(point, loop[to % loop.length]) };
    })
    .filter(({ from, to }) => distance(loop[from], loop[to % loop.length]) >= shortestSide)
    .sort((a, b) => b.to - b.from - (a.to - a.from));

  const sides: Side[] = [];
  const taken = new Set<number>();
  for (const side of candidates) {
    const points = sidePoints(side, loop.length);
    if (points.some((index) => taken.has(index))) continue;
    points.forEach((index) => taken.add(index));
    sides.push(side);
  }
  return sides;
}

function sidePoints({ from, to }: Side, count: number) {
  return Array.from({ length: to - from + 1 }, (_, step) => (from + step) % count);
}

function findKnots(loop: Point[], corners: Set<number>, sides: Side[]) {
  const sideFrom = new Map(sides.map((side) => [side.from, side.along]));
  const sideTo = new Map(sides.map((side) => [side.to % loop.length, side.along]));
  const inside = new Set(sides.flatMap((side) => sidePoints(side, loop.length).slice(1, -1)));

  const starts = [...corners, ...sideFrom.keys()];
  const start = starts.length ? Math.min(...starts) : 0;
  const knots: Knot[] = [];
  let last = loop[start];

  for (let offset = 0; offset <= loop.length; offset++) {
    const index = (start + offset) % loop.length;
    const point = loop[index];
    const corner = corners.has(index);
    const end = offset === 0 || offset === loop.length;
    const side = sideTo.get(index) ?? sideFrom.get(index);
    const breaks = corner || side !== undefined;
    if (!breaks && !end && (inside.has(index) || distance(last, point) < knotSpacing)) continue;

    const before = armEnd(loop, index, -1, tangentArm, corners);
    const after = armEnd(loop, index, 1, tangentArm, corners);
    const through = side ?? direction(before, after);
    knots.push({
      index: start + offset,
      arriving: corner ? (sideTo.get(index) ?? direction(before, point)) : through,
      leaving: corner ? (sideFrom.get(index) ?? direction(point, after)) : through,
      breaks,
    });
    last = point;
  }
  return knots;
}

function cubicAt([a, b, c, d]: Point[], t: number): Point {
  const s = 1 - t;
  const weights = [s * s * s, 3 * s * s * t, 3 * s * t * t, t * t * t];
  return [
    a[0] * weights[0] + b[0] * weights[1] + c[0] * weights[2] + d[0] * weights[3],
    a[1] * weights[0] + b[1] * weights[1] + c[1] * weights[2] + d[1] * weights[3],
  ];
}

function pathLength(points: Point[]) {
  let length = 0;
  for (let i = 1; i < points.length; i++) length += distance(points[i - 1], points[i]);
  return length;
}

// Least-squares handle lengths along fixed tangents (Schneider, Graphics Gems).
// A handle longer than the span itself would swing the curve outside the edge.
function handles(
  points: Point[],
  times: number[],
  leaving: Point,
  arriving: Point,
): [Point, Point] {
  const first = points[0];
  const last = points[points.length - 1];
  const between = dot(leaving, arriving);
  let nearNear = 0;
  let nearFar = 0;
  let farFar = 0;
  let nearRest = 0;
  let farRest = 0;

  for (let i = 0; i < points.length; i++) {
    const t = times[i];
    const near = 3 * (1 - t) * (1 - t) * t;
    const far = 3 * (1 - t) * t * t;
    const rest = add(points[i], cubicAt([first, first, last, last], t), -1);

    nearNear += near * near;
    nearFar -= near * far * between;
    farFar += far * far;
    nearRest += near * dot(leaving, rest);
    farRest -= far * dot(arriving, rest);
  }

  const determinant = nearNear * farFar - nearFar * nearFar;
  const nearLength = (nearRest * farFar - farRest * nearFar) / determinant;
  const farLength = (nearNear * farRest - nearFar * nearRest) / determinant;
  const chord = distance(first, last);
  const shortest = chord * 0.01;
  const longest = pathLength(points);
  const usable = (length: number) => length > shortest && length < longest;
  if (usable(nearLength) && usable(farLength))
    return [add(first, leaving, nearLength), add(last, arriving, -farLength)];
  return [add(first, leaving, chord / 3), add(last, arriving, -chord / 3)];
}

function nearerTime(curve: Point[], point: Point, t: number) {
  const step = 1e-3;
  const change = add(cubicAt(curve, t + step), cubicAt(curve, t - step), -1);
  const speed: Point = [change[0] / (2 * step), change[1] / (2 * step)];
  const moved = dot(add(point, cubicAt(curve, t), -1), speed) / (dot(speed, speed) || 1);
  return Math.max(0, Math.min(1, t + moved));
}

function lineError(points: Point[]) {
  const first = points[0];
  const last = points[points.length - 1];
  if (distance(first, last) < 0.01)
    return Math.max(...points.map((point) => distance(first, point)));

  const along = direction(first, last);
  const offsets = points.map((point) => {
    const offset = add(point, first, -1);
    return Math.abs(offset[0] * along[1] - offset[1] * along[0]);
  });
  return Math.max(...offsets);
}

function arcTimes(points: Point[]) {
  const lengths = [0];
  for (let i = 1; i < points.length; i++)
    lengths.push(lengths[i - 1] + distance(points[i - 1], points[i]));
  return lengths.map((length) => length / lengths[lengths.length - 1]);
}

function sampleEvenly(points: Point[], count: number) {
  if (points.length <= count) return points;
  const stride = (points.length - 1) / (count - 1);
  return Array.from({ length: count }, (_, i) => points[Math.round(i * stride)]);
}

function curveError(curve: Point[], points: Point[], times: number[]) {
  return Math.max(...points.map((point, i) => distance(point, cubicAt(curve, times[i]))));
}

// Handles come from a few samples, because most spans fail. A span that passes
// is then measured against every point.
function fitSpan(points: Point[], leaving: Point, arriving: Point, tolerance: number): Span {
  const straight = lineError(points);
  if (straight <= tolerance / 2) return { controls: null, error: straight };

  const samples = sampleEvenly(points, fitSamples);
  let times = arcTimes(samples);
  let best: Span = { controls: null, error: straight };
  for (let round = 0; round < 6; round++) {
    const controls = handles(samples, times, leaving, arriving);
    const curve = [points[0], ...controls, points[points.length - 1]];
    times = samples.map((point, i) => nearerTime(curve, point, times[i]));

    const error = curveError(curve, samples, times);
    if (error < best.error) best = { controls, error };
    if (error > tolerance * 8) break;
  }
  if (!best.controls || best.error > tolerance || samples.length === points.length) return best;

  const curve = [points[0], ...best.controls, points[points.length - 1]];
  let allTimes = arcTimes(points);
  for (let round = 0; round < 4; round++)
    allTimes = points.map((point, i) => nearerTime(curve, point, allTimes[i]));
  return { controls: best.controls, error: curveError(curve, points, allTimes) };
}

// The cheapest spans that reach the last knot. A span that uses the whole
// tolerance costs as much as two exact ones, so a loose fit must save a curve.
function fewestSpans(loop: Point[], knots: Knot[], tolerance: number) {
  const cost = knots.map((_, index) => (index ? Infinity : 0));
  const arrivals: { from: number; span: Span }[] = [];
  const twice = [...loop, ...loop, loop[0]];

  for (let from = 0; from < knots.length - 1; from++) {
    let failures = 0;
    for (let to = from + 1; to < knots.length && failures < failuresBeforeStop; to++) {
      const points = twice.slice(knots[from].index, knots[to].index + 1);
      const span = fitSpan(points, knots[from].leaving, knots[to].arriving, tolerance);
      failures = span.error <= tolerance ? 0 : failures + 1;

      const total = cost[from] + 1 + span.error / tolerance;
      const usable = !failures || to === from + 1;
      if (usable && total < cost[to]) {
        cost[to] = total;
        arrivals[to] = { from, span };
      }
      if (knots[to].breaks) break;
    }
  }

  const spans: { to: number; span: Span }[] = [];
  for (let to = knots.length - 1; to > 0; to = arrivals[to].from)
    spans.unshift({ to, span: arrivals[to].span });
  return spans;
}

// The lengths above suit a mark that fills the canvas. A letter is fitted at
// `magnification` times its size, so that they stay shorter than its strokes.
export function fitCurves(edge: Point[], tolerance: number, magnification = 1) {
  const magnified = edge.map(([x, y]): Point => [x * magnification, y * magnification]);
  const sharpShare = magnification === 1 ? cornerSharpness : 0;
  const { loop, corners } = sharpenCorners(magnified, sharpShare);
  const sides = findSides(loop, corners, sideBow * magnification);
  const knots = findKnots(loop, corners, sides);
  const spans = fewestSpans(loop, knots, tolerance * magnification);
  const pointText = (point: Point) =>
    point.map((value) => Math.round((value / magnification) * 100) / 100).join(" ");

  let d = "M" + pointText(loop[knots[0].index % loop.length]);
  for (const { to, span } of spans) {
    const end = pointText(loop[knots[to].index % loop.length]);
    d += span.controls ? `C${span.controls.map(pointText).join(" ")} ${end}` : "L" + end;
  }
  return { d: d + "Z", curves: spans.length };
}
