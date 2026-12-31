type Vector = readonly [number, number];
type Segment = { leaves: Vector; arrives: Vector } | undefined;

const numberOrCommand = /[a-zA-Z]|-?(?:\d*\.\d+|\d+\.?)(?:e[-+]?\d+)?/g;
const argumentCounts: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, Q: 4, C: 6, A: 7, Z: 0 };

// Points closer than this carry no direction of their own.
const samePoint = 0.01;

export function pathTokens(d: string): string[] {
  return d.match(numberOrCommand) ?? [];
}

function direction(points: Vector[]): Vector | undefined {
  const [start] = points;
  const next = points.find(([x, y]) => Math.hypot(x - start[0], y - start[1]) > samePoint);
  return next && [next[0] - start[0], next[1] - start[1]];
}

function segment(points: Vector[]): Segment {
  const leaves = direction(points);
  const back = direction(points.toReversed());
  return leaves && back && { leaves, arrives: [-back[0], -back[1]] };
}

function turn(before: Segment, after: Segment) {
  if (!before || !after) return Math.PI;
  const [ax, ay] = before.arrives;
  const [bx, by] = after.leaves;
  return Math.abs(Math.atan2(ax * by - ay * bx, ax * bx + ay * by));
}

// How sharply an absolute path turns where two segments meet, in radians. Arcs
// and unknown commands count as sharp, because their direction is not worked out.
export function jointTurns(d: string): number[] {
  const tokens = pathTokens(d);
  const turns: number[] = [];
  let contour: Segment[] = [];
  let start: Vector = [0, 0];
  let at = start;
  let index = 0;
  let command = "";

  const finishContour = (closed: boolean) => {
    contour.forEach((after, joint) => {
      if (joint || closed) turns.push(turn(contour.at(joint - 1), after));
    });
    contour = [];
  };

  while (index < tokens.length) {
    if (/[a-zA-Z]/.test(tokens[index])) command = tokens[index++].replace("z", "Z");
    const count = argumentCounts[command];
    if (count === undefined) return [];
    const values = tokens.slice(index, index + count).map(Number);
    index += count;

    if (command === "M") {
      finishContour(false);
      start = at = [values[0], values[1]];
      command = "L";
      continue;
    }
    if (command === "Z") {
      if (Math.hypot(at[0] - start[0], at[1] - start[1]) > samePoint)
        contour.push(segment([at, start]));
      finishContour(true);
      at = start;
      continue;
    }

    const points: Vector[] = [at];
    if (command === "H") points.push([values[0], at[1]]);
    else if (command === "V") points.push([at[0], values[0]]);
    else if (command === "A") points.push([values[5], values[6]]);
    else for (let pair = 0; pair < count; pair += 2) points.push([values[pair], values[pair + 1]]);

    contour.push(command === "A" ? undefined : segment(points));
    at = points[points.length - 1];
  }
  finishContour(false);
  return turns;
}
