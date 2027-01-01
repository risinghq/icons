import { pixels, rgbError } from "./compare";
import { coordinateSearch } from "./coordinate-search";
import type { Drawing } from "./drawing";
import { alphaMask, rasterize } from "./fit-paint";
import type { Layers } from "./layers";
import { outlineMatch } from "./outline";
import { pathTokens } from "./path-joints";
import { size } from "./raster";

type Scene = Extract<Layers, { model: "scene" }>;
type Vec = readonly [number, number];
type Channels = [number, number, number];
type ArmKind = "line" | "axis" | "quad" | "cubic" | "arc" | "close";

type Segment = {
  command: "L" | "H" | "V" | "Q" | "C" | "A" | "close";
  kind: ArmKind;
  params: number[];
  start: Vec;
  end: Vec;
  leave: Vec;
  arrive: Vec;
};

type Contour = { start: Vec; segments: Segment[]; closed: boolean };
type Join = { contour: Contour; index: number; vertex: Vec; turn: number };

// solve-corners rounds sharp path joins where the reference cuts the corner.
// fit-path can only move numbers that exist, so a vertex joined with no curve
// can never pick up the reference's radius. For each join that turns sharply
// this inserts a cubic round — arms cut back along their end tangents, the
// curve's handles on the same rays — then coordinate-searches the cut and
// handle distances against the reference pixels. Tangent-ray handles keep
// the inserted curve tangent-continuous at both ends, and a handle reaching
// past the vertex can bulge the round beyond the sharp corner when the
// reference's silhouette sits outside ours. Arc-armed joins are reported and
// skipped. Adopted rounds must improve the crescent's RGB error, and the
// whole file then passes the same per-lane outline gate as solve-paint.

const argCounts: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, Q: 4, C: 6, A: 7, Z: 0 };
const samePoint = 0.01;

const minus = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1]];
const along = (from: Vec, direction: Vec, distance: number): Vec => [
  from[0] + direction[0] * distance,
  from[1] + direction[1] * distance,
];

function unit([x, y]: Vec): Vec {
  const length = Math.hypot(x, y) || 1;
  return [x / length, y / length];
}

function fallback(direction: Vec, spare: Vec): Vec {
  return Math.hypot(direction[0], direction[1]) > samePoint ? unit(direction) : spare;
}

// Endpoint tangents of an SVG elliptical arc, from the center parametrization.
// Travel follows the sweep direction, so the derivative's sign flips with it.
function arcTangents(
  [x1, y1]: Vec,
  rx0: number,
  ry0: number,
  rotation: number,
  large: number,
  sweep: number,
  [x2, y2]: Vec,
): { leave: Vec; arrive: Vec } {
  const chord = unit(minus([x2, y2], [x1, y1]));
  if (!rx0 || !ry0 || Math.hypot(x2 - x1, y2 - y1) < samePoint)
    return { leave: chord, arrive: chord };

  const phi = (rotation * Math.PI) / 180;
  const cosP = Math.cos(phi);
  const sinP = Math.sin(phi);
  const dx = (x1 - x2) / 2;
  const dy = (y1 - y2) / 2;
  const x1p = cosP * dx + sinP * dy;
  const y1p = -sinP * dx + cosP * dy;
  let rx = Math.abs(rx0);
  let ry = Math.abs(ry0);
  const lambda = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
  if (lambda > 1) {
    rx *= Math.sqrt(lambda);
    ry *= Math.sqrt(lambda);
  }

  const num = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p;
  const den = rx * rx * y1p * y1p + ry * ry * x1p * x1p;
  const co = (large !== sweep ? 1 : -1) * Math.sqrt(Math.max(0, num / (den || 1)));
  const cxp = (co * rx * y1p) / ry;
  const cyp = (-co * ry * x1p) / rx;
  const th1 = Math.atan2((y1p - cyp) / ry, (x1p - cxp) / rx);
  const th2 = Math.atan2((-y1p - cyp) / ry, (-x1p - cxp) / rx);
  const sign = sweep ? 1 : -1;
  const tangent = (th: number): Vec => {
    const ex = -rx * Math.sin(th);
    const ey = ry * Math.cos(th);
    return unit([sign * (cosP * ex - sinP * ey), sign * (sinP * ex + cosP * ey)]);
  };
  return { leave: tangent(th1), arrive: tangent(th2) };
}

function parsePath(d: string): Contour[] {
  const tokens = pathTokens(d);
  const contours: Contour[] = [];
  let segments: Segment[] = [];
  let start: Vec = [0, 0];
  let at = start;
  let index = 0;
  let command = "";

  const finish = (closed: boolean) => {
    if (!segments.length) return;
    contours.push({ start, segments, closed });
    segments = [];
  };

  while (index < tokens.length) {
    if (/[a-zA-Z]/.test(tokens[index])) command = tokens[index++];
    if (command !== command.toUpperCase())
      throw new Error("solve-corners needs an absolute path, found " + command);
    const count = argCounts[command];
    if (count === undefined) throw new Error("solve-corners does not read " + command);
    const values = tokens.slice(index, index + count).map(Number);
    index += count;

    if (command === "M") {
      finish(false);
      start = at = [values[0], values[1]];
      command = "L";
      continue;
    }
    if (command === "Z") {
      if (Math.hypot(at[0] - start[0], at[1] - start[1]) > samePoint) {
        const direction = unit(minus(start, at));
        segments.push({
          command: "close",
          kind: "close",
          params: [],
          start: at,
          end: start,
          leave: direction,
          arrive: direction,
        });
      }
      finish(true);
      at = start;
      continue;
    }

    const built = segmentShape(command, values, at);
    segments.push({
      command: command as Segment["command"],
      kind: built.kind,
      params: values,
      start: at,
      end: built.end,
      leave: built.leave,
      arrive: built.arrive,
    });
    at = built.end;
  }
  finish(false);
  return contours;
}

// End point, arm kind and the unit tangents at both ends of one command's
// segment. Smooth arms carry their real curve tangent; degenerate controls
// fall back on the chord so the join turn still reads honestly.
function segmentShape(
  command: string,
  values: number[],
  at: Vec,
): { end: Vec; kind: ArmKind; leave: Vec; arrive: Vec } {
  if (command === "H" || command === "V") {
    const end: Vec = command === "H" ? [values[0], at[1]] : [at[0], values[0]];
    return { end, kind: "axis", leave: unit(minus(end, at)), arrive: unit(minus(end, at)) };
  }
  if (command === "L") {
    const end: Vec = [values[0], values[1]];
    return { end, kind: "line", leave: unit(minus(end, at)), arrive: unit(minus(end, at)) };
  }
  if (command === "Q") {
    const ctrl: Vec = [values[0], values[1]];
    const end: Vec = [values[2], values[3]];
    return {
      end,
      kind: "quad",
      leave: fallback(minus(ctrl, at), unit(minus(end, at))),
      arrive: fallback(minus(end, ctrl), unit(minus(end, at))),
    };
  }
  if (command === "C") {
    const c1: Vec = [values[0], values[1]];
    const c2: Vec = [values[2], values[3]];
    const end: Vec = [values[4], values[5]];
    return {
      end,
      kind: "cubic",
      leave: fallback(minus(c1, at), unit(minus(end, at))),
      arrive: fallback(minus(end, c2), unit(minus(end, at))),
    };
  }
  const end: Vec = [values[5], values[6]];
  const { leave, arrive } = arcTangents(
    at,
    values[0],
    values[1],
    values[2],
    values[3],
    values[4],
    end,
  );
  return { end, kind: "arc", leave, arrive };
}

const round3 = (value: number) => Math.round(value * 1000) / 1000;
const text = ([x, y]: Vec) => `${round3(x)} ${round3(y)}`;

// A close pseudo-segment emits nothing: the contour's Z already draws it.
// When it is the arriving arm of a rounded join it becomes an explicit line
// to the cut point, since the moved M no longer sits at the old vertex.
function emit(segment: Segment, end: Vec): string | undefined {
  const p = segment.params;
  if (segment.command === "close") return end === segment.end ? undefined : `L ${text(end)}`;
  if (segment.command === "H") return `H ${round3(end[0])}`;
  if (segment.command === "V") return `V ${round3(end[1])}`;
  if (segment.command === "Q") return `Q ${text([p[0], p[1]])} ${text(end)}`;
  if (segment.command === "C") return `C ${text([p[0], p[1]])} ${text([p[2], p[3]])} ${text(end)}`;
  if (segment.command === "A") return `A ${p.slice(0, 5).join(" ")} ${text(end)}`;
  return `L ${text(end)}`;
}

// Serializes the contours with one join rounded: the arriving segment ends at
// p1, `C c1 c2 p2` joins it, and the leaving segment picks up at p2. The
// handles sit on the two tangent rays, so the round is tangent-continuous at
// both ends; a handle longer than its cut pushes the curve past the vertex
// when the reference's silhouette bulges beyond the sharp corner. For a
// wrap-around join the contour's M moves to p2 so the close lands on it.
function serialize(
  contours: readonly Contour[],
  round?: { join: Join; p1: Vec; p2: Vec; c1: Vec; c2: Vec },
): string {
  const parts: string[] = [];
  for (const contour of contours) {
    const active = round && round.join.contour === contour ? round : undefined;
    const wrap = Boolean(active && active.join.index === contour.segments.length - 1);
    parts.push(`M ${text(wrap && active ? active.p2 : contour.start)}`);
    contour.segments.forEach((segment, index) => {
      const isArrive = Boolean(active && active.join.index === index);
      const emitted = emit(segment, isArrive && active ? active.p1 : segment.end);
      if (emitted) parts.push(emitted);
      if (isArrive && !wrap && active)
        parts.push(`C ${text(active.c1)} ${text(active.c2)} ${text(active.p2)}`);
    });
    if (wrap && active) parts.push(`C ${text(active.c1)} ${text(active.c2)} ${text(active.p2)}`);
    if (contour.closed) parts.push("Z");
  }
  return parts.join(" ");
}

// Arm reach for a cut: a line arm can give half its length before it eats the
// join at the other end; a bezier arm stays smooth while the cut point is
// inside its control ray, so the limit is the control distance.
function armCap(segment: Segment, atVertex: "start" | "end"): number {
  if (segment.kind === "line" || segment.kind === "axis" || segment.kind === "close")
    return Math.hypot(...minus(segment.end, segment.start)) * 0.49;
  if (segment.kind === "quad" || segment.kind === "cubic") {
    const ctrl: Vec =
      segment.kind === "quad"
        ? [segment.params[0], segment.params[1]]
        : atVertex === "end"
          ? [segment.params[2], segment.params[3]]
          : [segment.params[0], segment.params[1]];
    return Math.hypot(...minus(atVertex === "end" ? segment.end : segment.start, ctrl)) * 0.95;
  }
  return 0;
}

function findJoins(contours: readonly Contour[], minTurn: number): Join[] {
  const joins: Join[] = [];
  for (const contour of contours) {
    const last = contour.closed ? contour.segments.length : contour.segments.length - 1;
    for (let index = 0; index < last; index++) {
      const before = contour.segments[index];
      const after = contour.segments[(index + 1) % contour.segments.length];
      const [ax, ay] = before.arrive;
      const [bx, by] = after.leave;
      const turn = Math.abs(Math.atan2(ax * by - ay * bx, ax * bx + ay * by));
      if (turn >= minTurn && turn <= Math.PI - 0.15)
        joins.push({ contour, index, vertex: before.end, turn });
    }
  }
  return joins;
}

function findNode(root: Drawing, id: string): Drawing | undefined {
  if (root.id === id) return root;
  if (root.kind === "group") {
    for (const child of root.children) {
      const found = findNode(child, id);
      if (found) return found;
    }
    return undefined;
  }
  return root.kind === "paint" ? undefined : findNode(root.child, id);
}

// Moves above the target that actually transform, since a fit region is in
// canvas units while join vertices are in path units.
function movedOwners(root: Drawing, id: string, chain: Drawing[] = []): string[] | undefined {
  const move = (node: Drawing) => {
    if (node.kind !== "move") return false;
    const t = node.transform;
    const scale = Array.isArray(t.scale) ? t.scale : [t.scale ?? 1, t.scale ?? 1];
    return Boolean(t.x || t.y || t.angle || scale[0] !== 1 || scale[1] !== 1);
  };
  const next = root.id && move(root) ? [...chain, root] : chain;
  if (root.id === id) return next.map((node) => node.id!);
  if (root.kind === "group") {
    for (const child of root.children) {
      const found = movedOwners(child, id, next);
      if (found) return found;
    }
    return undefined;
  }
  return root.kind === "paint" ? undefined : movedOwners(root.child, id, next);
}

// Premultiplied rgb composited over the panel background — what a tile-less
// render would show, so the score isn't measured against transparent black.
function compositeOn(rgba: Uint8Array, bg: Channels) {
  const rgb = Buffer.alloc(size * size * 3);
  for (let pixel = 0; pixel < size * size; pixel++) {
    const a = rgba[pixel * 4 + 3] / 255;
    for (let channel = 0; channel < 3; channel++)
      rgb[pixel * 3 + channel] = rgba[pixel * 4 + channel] + (1 - a) * bg[channel];
  }
  return rgb;
}

function hexChannels(ink: string): Channels {
  const value = parseInt(ink.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

// A corner's scoring field: probes at full cut and at full outward reach
// find the pixels a round can remove or add, and every candidate is judged
// by the reference error over just those pixels — a small round is not
// diluted by unrelated edges elsewhere. Returns the masked score function
// and the sharp path's score over the same mask.
function crescentScore(
  id: string,
  working: Scene,
  bg: Channels,
  contours: Contour[],
  join: Join,
  arriving: Segment,
  leaving: Segment,
  cap: number,
  original: Buffer,
  shape: { kind: "path"; d: string },
): { score: (rgb: Buffer) => number; baseline: number } {
  const p1max = along(join.vertex, arriving.arrive, -cap);
  const p2max = along(join.vertex, leaving.leave, cap);
  const render = (round?: { join: Join; p1: Vec; p2: Vec; c1: Vec; c2: Vec }) => {
    shape.d = serialize(contours, round);
    return compositeOn(rasterize(id, working, working.drawing), bg);
  };
  const sharpRgb = render();
  const probeIn = render({
    join,
    p1: p1max,
    p2: p2max,
    c1: along(p1max, arriving.arrive, cap * 0.55),
    c2: along(p2max, leaving.leave, -cap * 0.55),
  });
  // Handles run past the vertex, so the probe's curve bulges outward and the
  // mask covers material a round could add, not only remove.
  const probeOut = render({
    join,
    p1: p1max,
    p2: p2max,
    c1: along(p1max, arriving.arrive, cap * 1.4),
    c2: along(p2max, leaving.leave, -cap * 1.4),
  });

  const mask = new Float32Array(size * size);
  let maskWeight = 0;
  for (let pixel = 0; pixel < size * size; pixel++) {
    let weight = 0;
    for (const probe of [probeIn, probeOut])
      for (let channel = 0; channel < 3; channel++)
        weight = Math.max(
          weight,
          Math.abs(probe[pixel * 3 + channel] - sharpRgb[pixel * 3 + channel]),
        );
    mask[pixel] = weight;
    maskWeight += weight;
  }

  const score = (rgb: Buffer) => {
    let total = 0;
    for (let pixel = 0; pixel < size * size; pixel++) {
      const weight = mask[pixel];
      if (!weight) continue;
      for (let channel = 0; channel < 3; channel++)
        total += weight * Math.abs(original[pixel * 3 + channel] - rgb[pixel * 3 + channel]);
    }
    return total / maskWeight;
  };
  return { score, baseline: score(sharpRgb) };
}

export type CornerJoin = {
  vertex: Vec;
  turn: number;
  cuts: [number, number] | null;
  before: number;
  after: number;
  note?: string;
};

export type CornersResult = {
  scene: Scene;
  joins: CornerJoin[];
  before: { rgb: number };
  after: { rgb: number };
  refused: boolean;
};

export async function solveCorners(
  id: string,
  scene: Scene,
  { reference, background }: { reference: Buffer; background: string },
  targetId: string,
  { minTurn = 0.3, maxCut = 12 }: { minTurn?: number; maxCut?: number } = {},
): Promise<CornersResult> {
  const working = structuredClone(scene);
  const original = await pixels(reference, background);
  const bg = hexChannels(background);

  const target = findNode(working.drawing, targetId);
  if (!target) throw new Error("Unknown node " + targetId);
  if (target.kind !== "paint")
    throw new Error("solve-corners needs a paint node, not " + target.kind);
  if (target.line) throw new Error("solve-corners needs a filled node, not a stroke");
  if (target.shape.kind !== "path")
    throw new Error("solve-corners needs a path shape, not " + target.shape.kind);
  const moved = movedOwners(working.drawing, targetId);
  if (moved?.length)
    throw new Error(
      "solve-corners fits in canvas coordinates; reset transform " + moved.join(", ") + " first",
    );

  const tile = (rgba: Uint8Array) => (scene.tile ? alphaMask(rgba) : undefined);
  const beforeRgba = rasterize(id, working, working.drawing);
  const beforeRgb = compositeOn(beforeRgba, bg);
  const beforeMatch = outlineMatch(original, { rgb: beforeRgb, tile: tile(beforeRgba) });
  const beforeScore = { rgb: rgbError(original, beforeRgb) };

  const joins: CornerJoin[] = [];
  const done: Vec[] = [];
  const shape = target.shape as { kind: "path"; d: string };

  for (;;) {
    const contours = parsePath(shape.d);
    const join = findJoins(contours, minTurn).find(
      (candidate) => !done.some((at) => Math.hypot(...minus(candidate.vertex, at)) < 1),
    );
    if (!join) break;
    done.push(join.vertex);

    const arriving = join.contour.segments[join.index];
    const leaving = join.contour.segments[(join.index + 1) % join.contour.segments.length];
    const report: CornerJoin = {
      vertex: join.vertex,
      turn: join.turn,
      cuts: null,
      before: NaN,
      after: NaN,
    };
    joins.push(report);

    const cap = Math.min(maxCut, armCap(arriving, "end"), armCap(leaving, "start"));
    if (arriving.kind === "arc" || leaving.kind === "arc") {
      report.note = "skipped: an arm is an arc";
      continue;
    }
    if (cap < 0.4) {
      report.note = "skipped: arms too short to round";
      continue;
    }

    const { score: scored, baseline: baselineScore } = crescentScore(
      id,
      working,
      bg,
      contours,
      join,
      arriving,
      leaving,
      cap,
      original,
      shape,
    );

    const bound = (value: number) => Math.min(cap, Math.max(0, value));
    // A zero handle has no end tangent — it would leave a flagged kink.
    const handle = (value: number) => Math.min(cap * 1.5, Math.max(0.3, value));
    const evaluate = async (cuts: readonly number[]) => {
      const [cut1, cut2, h1, h2] = cuts;
      const p1 = along(join.vertex, arriving.arrive, -bound(cut1));
      const p2 = along(join.vertex, leaving.leave, bound(cut2));
      shape.d = serialize(contours, {
        join,
        p1,
        p2,
        c1: along(p1, arriving.arrive, handle(h1)),
        c2: along(p2, leaving.leave, -handle(h2)),
      });
      return scored(compositeOn(rasterize(id, working, working.drawing), bg));
    };

    const [ax, ay] = arriving.arrive;
    const [bx, by] = leaving.leave;
    const spread = Math.abs(ax * by - ay * bx) / Math.max(1 + ax * bx + ay * by, 0.2);
    const seed = Math.min(cap, 1.6 / (spread || 1));
    const fit = await coordinateSearch(
      [seed, seed, seed * 0.55, seed * 0.55],
      evaluate,
      [
        Math.max(cap / 3, 0.3),
        Math.max(cap / 3, 0.3),
        Math.max(cap / 4, 0.3),
        Math.max(cap / 4, 0.3),
      ],
      [0.05, 0.05, 0.08, 0.08],
      14,
    );
    report.before = baselineScore;
    report.after = fit.score;

    if (fit.score >= baselineScore - Math.max(2, baselineScore * 0.12)) {
      shape.d = serialize(contours);
      report.note = "kept sharp";
      continue;
    }

    const [cut1, cut2, h1, h2] = fit.values;
    const p1 = along(join.vertex, arriving.arrive, -bound(cut1));
    const p2 = along(join.vertex, leaving.leave, bound(cut2));
    shape.d = serialize(contours, {
      join,
      p1,
      p2,
      c1: along(p1, arriving.arrive, handle(h1)),
      c2: along(p2, leaving.leave, -handle(h2)),
    });
    report.cuts = [round3(bound(cut1)), round3(bound(cut2))];
  }

  if (!joins.some((join) => join.cuts !== null))
    return { scene, joins, before: beforeScore, after: beforeScore, refused: true };

  const afterRgba = rasterize(id, working, working.drawing);
  const afterRgb = compositeOn(afterRgba, bg);
  const afterMatch = outlineMatch(original, { rgb: afterRgb, tile: tile(afterRgba) });
  const afterScore = { rgb: rgbError(original, afterRgb) };

  const lane = (a: number | null | undefined, b: number | null | undefined, margin: number) =>
    a !== null && a !== undefined && b !== null && b !== undefined && a > b * margin;
  const regressed =
    lane(afterMatch.gap, beforeMatch.gap, 1.02) ||
    lane(afterMatch.far, beforeMatch.far, 1.02) ||
    lane(afterMatch.soft, beforeMatch.soft, 1.02) ||
    lane(afterMatch.color?.mean, beforeMatch.color?.mean, 1.005) ||
    lane(afterMatch.color?.far, beforeMatch.color?.far, 1.005) ||
    afterScore.rgb > beforeScore.rgb * 1.005;
  if (regressed) return { scene, joins, before: beforeScore, after: beforeScore, refused: true };

  return { scene: working, joins, before: beforeScore, after: afterScore, refused: false };
}
