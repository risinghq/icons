import type { Point } from "./drawing";

type Vec = [number, number];

type Segment =
  | { kind: "line"; from: Vec; to: Vec }
  | { kind: "arc"; center: Vec; radius: number; sweep: 1 | -1; from: Vec; to: Vec };

const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1]];
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1];
const cross = (a: Vec, b: Vec) => a[0] * b[1] - a[1] * b[0];
const distance = (a: Vec, b: Vec) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const unit = (a: Vec): Vec => {
  const length = Math.hypot(a[0], a[1]);
  return length < 1e-9 ? [1, 0] : [a[0] / length, a[1] / length];
};
const direction = (from: Vec, to: Vec): Vec => unit(sub(to, from));
const perpendicular = (a: Vec): Vec => [-a[1], a[0]];
const signedAngle = (from: Vec, to: Vec) => Math.atan2(cross(from, to), dot(from, to));

const cornerArm = 2.2;
const cornerTurn = Math.PI / 3.6;
const cornerSharpness = 0.8;
const tangentArm = 1.6;
const straightLine = 60; // an arc flatter than this radius is a line

function armEnd(loop: Vec[], from: number, step: 1 | -1, arm: number) {
  let i = ((from % loop.length) + loop.length) % loop.length;
  let walked = 0;
  // Zero-length steps can stall the walk — cap it at a circuit of the loop.
  for (let steps = 0; walked < arm && steps < loop.length; steps++) {
    const next = (((i + step) % loop.length) + loop.length) % loop.length;
    walked += distance(loop[i], loop[next]);
    i = next;
  }
  return loop[i];
}

function turnAt(loop: Vec[], index: number, arm: number) {
  const before = armEnd(loop, index, -1, arm);
  const after = armEnd(loop, index, 1, arm);
  const heading = direction(before, loop[index]);
  return cross(heading, direction(loop[index], after));
}

export function arcCorners(loop: Vec[]) {
  const corners = new Set<number>();
  for (let i = 0; i < loop.length; i++) {
    const turn = turnAt(loop, i, cornerArm);
    const long = turnAt(loop, i, cornerArm * 2.4);
    if (Math.abs(turn) > cornerTurn && Math.abs(long) > cornerSharpness) corners.add(i);
  }
  return corners;
}

// The circle through `base`, tangent to `t` there, and passing `q`. The center
// sits on the normal through base, so one scalar fixes it.
function circleThrough(base: Vec, t: Vec, q: Vec) {
  const n = perpendicular(t);
  const d = sub(q, base);
  const denominator = 2 * dot(d, n);
  if (Math.abs(denominator) < 1e-9) return undefined;
  const u = dot(d, d) / denominator;
  return { center: [base[0] + n[0] * u, base[1] + n[1] * u] as Vec, radius: Math.abs(u), u };
}

// The circle's tangent direction at `to` when traveling `from -> to`.
function tangentAt(center: Vec, from: Vec, to: Vec): Vec {
  const incoming = direction(center, from);
  const outgoing = direction(center, to);
  const sweep = cross(incoming, outgoing) > 0 ? 1 : -1;
  return [-outgoing[1] * sweep, outgoing[0] * sweep];
}

// The tangent at `from` for the same motion — the second arc of a biarc needs
// its START tangent at the joint, not its end tangent.
function tangentAtStart(center: Vec, from: Vec, to: Vec): Vec {
  const incoming = direction(center, from);
  const outgoing = direction(center, to);
  const sweep = cross(incoming, outgoing) > 0 ? 1 : -1;
  return [-incoming[1] * sweep, incoming[0] * sweep];
}

// Joints on the joint circle can also make the two arcs meet antiparallel — a
// cusp, not a join. Only aligned tangents are true G1 joints.
function joins(first: { center: Vec }, second: { center: Vec }, a: Vec, b: Vec, joint: Vec) {
  const u1 = tangentAt(first.center, a, joint);
  const u2 = tangentAtStart(second.center, joint, b);
  return dot(u1, u2) > 0.9;
}

// A biarc joins (A, tA) to (B, tB) with two arcs sharing a tangent at joint J.
// The valid joints lie on the circle through A and B whose center sees them
// under the directed angle from tA to tB.
function jointCircle(a: Vec, tA: Vec, b: Vec, tB: Vec) {
  const psi = signedAngle(tA, tB);
  const chord = direction(a, b);
  const span = distance(a, b);
  if (span < 1e-9) return undefined;

  if (Math.abs(psi) < 1e-3) {
    // Parallel tangents: the joint circle degenerates to the chord line.
    return { line: true as const, a, b };
  }

  const half = Math.abs(Math.tan(psi / 2));
  const height = span / 2 / half;
  if (!Number.isFinite(height) || height > 1e6) return undefined;
  const mid: Vec = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const up = perpendicular(chord);

  // The directed angle IA->IB must equal psi; try both sides, comparing angles
  // modulo a turn since psi near +-pi sits on the wrap boundary.
  const angleClose = (a0: number, a1: number) =>
    Math.abs(
      ((((a0 - a1 + 3 * Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI,
    ) < 1e-4;
  for (const side of [1, -1]) {
    const center: Vec = [mid[0] + up[0] * height * side, mid[1] + up[1] * height * side];
    const rA = direction(center, a);
    const rB = direction(center, b);
    if (angleClose(signedAngle(rA, rB), psi))
      return { line: false as const, center, radius: distance(center, a) };
  }
  return undefined;
}

type Biarc = {
  joint: Vec;
  first: { center: Vec; radius: number };
  second: { center: Vec; radius: number };
  error: number;
};

// Each run point belongs to whichever arc's endpoint it precedes: the run
// index nearest the joint marks the handoff. `run` is an index range into the
// contour so spans never copy their points.
function splitIndex(at: (i: number) => Vec, from: number, to: number, joint: Vec) {
  let nearest = from;
  let best = Infinity;
  for (let i = from; i <= to; i++) {
    const d = distance(at(i), joint);
    if (d < best) {
      best = d;
      nearest = i;
    }
  }
  return Math.min(to, Math.max(from + 1, nearest));
}

// Scan joint candidates along the joint circle (or the chord for parallel
// tangents) and keep the biarc with the smallest worst radial miss. The run
// points are indices from..to on the contour, exclusive of the endpoints.
function biarc(
  a: Vec,
  tA: Vec,
  b: Vec,
  tB: Vec,
  at: (i: number) => Vec,
  from: number,
  to: number,
  tolerance: number,
): (Biarc & { splitAt: number }) | undefined {
  const jc = jointCircle(a, tA, b, tB);
  if (!jc) return undefined;
  const span = to - from - 1;

  const evaluate = (joint: Vec): (Biarc & { splitAt: number }) | undefined => {
    const first = circleThrough(a, tA, joint);
    const second = circleThrough(b, tB, joint);
    if (!first || !second || !joins(first, second, a, b, joint)) return undefined;
    const splitAt = splitIndex(at, from + 1, to - 1, joint);
    // The joint is emitted as a vertex — off-curve joints leave bumps. Keep
    // joints on the data, inside the run.
    if (span > 0 && distance(joint, at(splitAt)) > tolerance) return undefined;
    const mid = (splitAt - from) / (to - from);
    if (to - from >= 6 && (mid < 0.05 || mid > 0.95)) return undefined;
    let error = 0;
    for (let i = from + 1; i < to; i++) {
      const arc = i <= splitAt ? first : second;
      error = Math.max(error, Math.abs(distance(arc.center, at(i)) - arc.radius));
    }
    return { joint, first, second, error, splitAt };
  };

  let best: (Biarc & { splitAt: number }) | undefined;
  if (jc.line) {
    for (let step = 1; step <= 19; step++) {
      const joint: Vec = [a[0] + ((b[0] - a[0]) * step) / 20, a[1] + ((b[1] - a[1]) * step) / 20];
      const candidate = evaluate(joint);
      if (candidate && (!best || candidate.error < best.error)) best = candidate;
    }
    return best;
  }

  const a0 = Math.atan2(a[1] - jc.center[1], a[0] - jc.center[0]);
  const a1 = Math.atan2(b[1] - jc.center[1], b[0] - jc.center[0]);
  for (const sweep of [1, -1]) {
    const span = ((a1 - a0) * sweep + 8 * Math.PI) % (2 * Math.PI);
    for (let step = 1; step <= 39; step++) {
      const angle = a0 + (span * sweep * step) / 40;
      const joint: Vec = [
        jc.center[0] + jc.radius * Math.cos(angle),
        jc.center[1] + jc.radius * Math.sin(angle),
      ];
      const candidate = evaluate(joint);
      if (candidate && (!best || candidate.error < best.error)) best = candidate;
    }
  }
  return best;
}

function lineSpan(at: (i: number) => Vec, from: number, to: number) {
  if (to <= from) return Infinity;
  const first = at(from);
  const along = direction(first, at(to));
  let worst = 0;
  for (let i = from + 1; i < to; i++)
    worst = Math.max(worst, Math.abs(cross(along, sub(at(i), first))));
  return worst;
}

// Raster noise shatters straights into per-point stubs — rejoin line
// neighbors while every vertex on the run stays within tolerance of the
// combined chord.
function mergeLines(segments: Segment[], tolerance: number) {
  const merged: Segment[] = [];
  const vertices: Vec[][] = [];
  const lineFits = (from: Vec, to: Vec, run: Vec[]) =>
    run.every((p) => Math.abs(cross(direction(from, to), sub(p, from))) <= tolerance);
  for (const seg of segments) {
    const last = merged[merged.length - 1];
    const run = vertices[vertices.length - 1];
    if (seg.kind === "line" && last?.kind === "line" && lineFits(last.from, seg.to, run)) {
      last.to = seg.to;
      run.push(seg.to);
      continue;
    }
    merged.push(seg);
    vertices.push([seg.from, seg.to]);
  }

  // The merge can leave the first and last lines unjoined across the wrap.
  if (merged.length > 1 && merged[0].kind === "line" && merged[merged.length - 1].kind === "line") {
    const head = merged[0];
    const tail = merged[merged.length - 1];
    const run = [...vertices[0].slice(1, -1), ...vertices[vertices.length - 1]];
    if (lineFits(tail.from, head.to, run)) {
      merged.pop();
      head.from = tail.from;
    }
  }
  return merged;
}

const pos = (p: Vec) => `${Math.round(p[0] * 100) / 100} ${Math.round(p[1] * 100) / 100}`;

function angleOf(center: Vec, p: Vec) {
  return Math.atan2(p[1] - center[1], p[0] - center[0]);
}

// Rasterized contours carry pixel-scale noise that shatters tangent fitting.
// A short windowed average removes it while real turns survive.
function smoothLoop(loop: Vec[], radius: number) {
  const at = (index: number) => loop[((index % loop.length) + loop.length) % loop.length];
  return loop.map((_, index) => {
    let x = 0,
      y = 0,
      n = 0;
    for (let step = -radius; step <= radius; step++) {
      x += at(index + step)[0];
      y += at(index + step)[1];
      n++;
    }
    return [x / n, y / n] as Vec;
  });
}

// A construction grid uses a few circle sizes, not one per curve. Radii that
// cluster within a third of each other collapse to their median — the family
// the shape already implies.
function radiusFamily(segments: Segment[]) {
  const radii = segments
    .filter((s): s is Extract<Segment, { kind: "arc" }> => s.kind === "arc")
    .map((s) => s.radius)
    .sort((a, b) => a - b);
  const family: { from: number; to: number }[] = [];
  for (const radius of radii) {
    const last = family[family.length - 1];
    if (last && radius <= last.to * 1.3) last.to = radius;
    else family.push({ from: radius, to: radius });
  }
  return family.map(({ from, to }) => (from + to) / 2);
}

export function fitArcs(
  loopIn: readonly Point[],
  tolerance: number,
  ladder?: readonly number[] | "auto",
) {
  const raw = loopIn.map((p): Vec => [p[0], p[1]]);
  const loop = smoothLoop(raw, 3);
  const count = loop.length;
  const corners = arcCorners(loop);
  const joints = corners.size ? [...corners].sort((a, b) => a - b) : [0];

  const at = (index: number): Vec => raw[((index % count) + count) % count];
  // The secant through both arms cancels the inward tilt a forward chord has;
  // arms walk the smoothed loop so pixel noise can't steer the estimate.
  const tangent = (index: number): Vec =>
    direction(armEnd(loop, index, -1, tangentArm), armEnd(loop, index, 1, tangentArm));

  const segments: Segment[] = [];
  const sweepOf = (center: Vec, p: Vec, q: Vec) =>
    (cross(direction(center, p), direction(center, q)) > 0 ? 1 : -1) as 1 | -1;

  // The total direction change across the run; near a full turn no biarc can
  // answer (the tangents coincide) so the span must split first.
  const turnOf = (start: number, end: number) => {
    let turn = 0;
    let heading = direction(at(start), at(start + 1));
    for (let i = start + 1; i < end; i++) {
      const next = direction(at(i), at(i + 1));
      turn += signedAngle(heading, next);
      heading = next;
    }
    return turn;
  };

  // Emit one arc, or a biarc's two arcs, turning pieces flatter than a line
  // into chords.
  const emitPiece = (center: Vec, radius: number, from: Vec, to: Vec) => {
    if (radius > straightLine) segments.push({ kind: "line", from, to });
    else
      segments.push({
        kind: "arc",
        center,
        radius,
        sweep: sweepOf(center, from, to),
        from,
        to,
      });
  };
  const emitBiarc = (
    fitted: {
      first: { center: Vec; radius: number };
      second: { center: Vec; radius: number };
      joint: Vec;
    },
    fromPoint: Vec,
    toPoint: Vec,
  ) => {
    const sweep1 = sweepOf(fitted.first.center, fromPoint, fitted.joint);
    const sweep2 = sweepOf(fitted.second.center, fitted.joint, toPoint);
    const sameCircle =
      distance(fitted.first.center, fitted.second.center) < 0.05 * fitted.first.radius &&
      Math.abs(fitted.first.radius - fitted.second.radius) < 0.05 * fitted.first.radius &&
      sweep1 === sweep2;
    if (sameCircle) emitPiece(fitted.first.center, fitted.first.radius, fromPoint, toPoint);
    else {
      emitPiece(fitted.first.center, fitted.first.radius, fromPoint, fitted.joint);
      emitPiece(fitted.second.center, fitted.second.radius, fitted.joint, toPoint);
    }
  };

  // One biarc covers a span; too much error splits it at the worst point and
  // both halves take their tangent from the data, keeping every join G1.
  const emitSpan = (start: number, end: number, depth: number) => {
    const fromPoint = at(start);
    const toPoint = at(end);
    if (end - start > 8 && Math.abs(turnOf(start, end)) > 1.7 * Math.PI) {
      const mid = start + Math.floor((end - start) / 2);
      emitSpan(start, mid, depth + 1);
      emitSpan(mid, end, depth + 1);
      return;
    }

    if (lineSpan(at, start, end) <= tolerance / 2 || end - start < 4 || depth > 24) {
      segments.push({ kind: "line", from: fromPoint, to: toPoint });
      return;
    }

    const fitted = biarc(
      fromPoint,
      tangent(start),
      toPoint,
      tangent(end),
      at,
      start,
      end,
      tolerance,
    );
    if (fitted && fitted.error <= tolerance) {
      emitBiarc(fitted, fromPoint, toPoint);
      return;
    }

    // Split where the fitted curve misses worst, measured along the run.
    let worst = start + Math.floor((end - start) / 2);
    if (fitted) {
      let farthest = -1;
      for (let i = start + 1; i < end; i++) {
        const arc = i <= fitted.splitAt ? fitted.first : fitted.second;
        const miss = Math.abs(distance(arc.center, at(i)) - arc.radius);
        if (miss > farthest) {
          farthest = miss;
          worst = i;
        }
      }
    }
    emitSpan(start, worst, depth + 1);
    emitSpan(worst, end, depth + 1);
  };

  for (let k = 0; k < joints.length; k++) {
    const from = joints[k];
    const to = k + 1 < joints.length ? joints[k + 1] : joints[0] + count;
    emitSpan(from, to, 0);
  }

  const merged = mergeLines(segments, tolerance);

  const effectiveLadder = ladder === "auto" ? radiusFamily(merged) : ladder;
  let d = "M" + pos(merged[0].from);
  for (const seg of merged) {
    if (seg.kind === "line") d += "L" + pos(seg.to);
    else {
      const a0 = angleOf(seg.center, seg.from);
      const a1 = angleOf(seg.center, seg.to);
      const span = ((a1 - a0) * seg.sweep + 8 * Math.PI) % (2 * Math.PI);
      const large = span > Math.PI ? 1 : 0;
      const radius =
        Math.round(
          (effectiveLadder ? snapRadius(seg, seg.from, seg.to, effectiveLadder) : seg.radius) * 100,
        ) / 100;
      d += `A${radius} ${radius} 0 ${large} ${seg.sweep > 0 ? 1 : 0} ${pos(seg.to)}`;
    }
  }
  return { d: d + "Z", curves: merged.length };
}

// A snap moves the rendered curve, so only nearby family members are worth it.
// Near a half-circle the sagitta swings sharply with radius — require the bulge
// to stay within a fraction of itself, not just the radius.
function snapRadius(arc: { radius: number }, from: Vec, to: Vec, ladder: readonly number[]) {
  const nearest = ladder.reduce((best, r) =>
    Math.abs(r - arc.radius) < Math.abs(best - arc.radius) ? r : best,
  );
  if (Math.abs(nearest - arc.radius) / arc.radius > 0.12) return arc.radius;
  const chord = distance(from, to);
  if (chord > nearest * 2) return arc.radius;
  const sagitta = (r: number) => r - Math.sqrt(Math.max(0, r * r - (chord / 2) ** 2));
  if (Math.abs(sagitta(nearest) - sagitta(arc.radius)) > 0.15 * sagitta(arc.radius) + 0.05)
    return arc.radius;
  return nearest;
}
