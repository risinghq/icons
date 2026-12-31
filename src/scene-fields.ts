import type { Drawing } from "./drawing";

type Fields = { required: readonly string[]; optional?: readonly string[] };

const kinds: Record<string, Fields> = {
  paint: { required: ["shape", "paint"], optional: ["line"] },
  group: { required: ["children"] },
  move: { required: ["child", "transform"] },
  clip: { required: ["child", "boundary"] },
  cutout: { required: ["child", "holes"] },
  screen: { required: ["child"] },
  soften: { required: ["child", "radius"] },
  shadow: { required: ["child", "light"] },
  path: { required: ["d"] },
  taper: { required: ["points"] },
  blob: { required: ["points"] },
  polygon: { required: ["points"] },
  tile: { required: [] },
  ellipse: { required: ["cx", "cy", "rx", "ry"] },
  rect: { required: ["x", "y", "width", "height", "rx"] },
  linear: { required: ["stops"], optional: ["angle"] },
  radial: { required: ["center", "radius", "stops"] },
  corners: { required: ["colors"] },
};

const settings: Record<string, Fields> = {
  transform: { required: [], optional: ["x", "y", "scale", "angle", "pivot"] },
  line: { required: ["width"], optional: ["join", "cap"] },
  light: { required: [], optional: ["blur", "dy", "opacity"] },
};

function checkObject(name: string, value: object, { required, optional = [] }: Fields) {
  const missing = required.find((field) => !Object.hasOwn(value, field));
  if (missing) throw new Error(`${name} needs ${missing}`);

  const known = [...required, ...optional, "kind", "id"];
  const unknown = Object.keys(value).find((field) => !known.includes(field));
  if (unknown) {
    const choices = [...required, ...optional].join(", ");
    throw new Error(`${name} has no field ${unknown}; it takes ${choices}`);
  }
}

function checkValue(value: unknown) {
  if (typeof value !== "object" || value === null) return;
  if (Array.isArray(value)) return value.forEach(checkValue);

  if ("kind" in value) {
    const kind = String(value.kind);
    if (!Object.hasOwn(kinds, kind)) throw new Error("Unknown kind " + kind);
    checkObject(kind, value, kinds[kind]);
  }
  for (const [field, child] of Object.entries(value)) {
    if (Object.hasOwn(settings, field)) checkObject(field, child, settings[field]);
    checkValue(child);
  }
}

/** The renderer ignores a field it does not know, so a misplaced one would vanish without a word. */
export function checkFields(drawing: Drawing) {
  checkValue(drawing);
}
