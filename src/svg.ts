import type { Drawing, Icon, Paint, Shape } from "./drawing";
import { shapePath } from "./shape-path";

export function svg(body: string, size: number) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${size}" height="${size}">${body}</svg>`;
}

function finite(property: string, value: number) {
  if (!Number.isFinite(value)) throw new Error(property + " must be finite");
  return value;
}

function attribute(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");
}

export function geometry(shape: Shape, style = ""): string {
  if ("points" in shape || shape.kind === "tile")
    return geometry({ kind: "path", d: shapePath(shape) }, style);

  const { kind, ...properties } = shape;
  const attributes = Object.entries(properties).map(([key, value]) => {
    if (typeof value === "number") finite(kind + "." + key, value);
    else if (
      /NaN|Infinity|undefined/.test(value) ||
      String(value)
        .match(/[-+]?(?:\d+\.?\d*|\.\d+)[eE][-+]?\d+/g)
        ?.some((token) => !Number.isFinite(Number(token)))
    )
      throw new Error("path.d contains an invalid coordinate");
    return `${key}="${attribute(String(value))}"`;
  });
  return `<${kind} ${attributes.join(" ")} ${style}/>`;
}

type NodeOf<K extends Drawing["kind"]> = Extract<Drawing, { kind: K }>;

function transform({
  x = 0,
  y = 0,
  scale = 1,
  angle = 0,
  pivot: [cx, cy] = [50, 50],
}: NodeOf<"move">["transform"]) {
  const [sx, sy] = typeof scale === "number" ? [scale, scale] : scale;
  for (const [key, value] of Object.entries({ x, y, sx, sy, angle, cx, cy }))
    finite("transform." + key, value);
  return `translate(${finite("translate.x", x + cx)} ${finite("translate.y", y + cy)}) rotate(${angle}) scale(${sx} ${sy}) translate(${-cx} ${-cy})`;
}

function gradient(paint: Exclude<Paint, string | { kind: "corners" }>, id: string) {
  if (paint.stops.length < 2) throw new Error("gradient requires two or more stops");
  let previous = 0;
  const stops = paint.stops
    .map(([offset, color]) => {
      if (!Number.isFinite(offset) || offset < previous || offset > 1 || !color.trim())
        throw new Error("invalid gradient stop at " + offset);
      previous = offset;
      return `<stop offset="${offset}" stop-color="${attribute(color)}"/>`;
    })
    .join("");

  if (paint.kind === "linear") {
    const radian = ((paint.angle ?? 0) * Math.PI) / 180;
    const dx = Math.sin(radian) / 2;
    const dy = Math.cos(radian) / 2;
    finite("angle", paint.angle ?? 0);
    return `<linearGradient id="${id}" x1="${0.5 - dx}" y1="${0.5 - dy}" x2="${0.5 + dx}" y2="${0.5 + dy}">${stops}</linearGradient>`;
  }
  const [cx, cy] = paint.center;
  if (finite("radius", paint.radius) <= 0) throw new Error("radius must be positive");
  return `<radialGradient id="${id}" cx="${finite("cx", cx)}" cy="${finite("cy", cy)}" r="${paint.radius}">${stops}</radialGradient>`;
}

// Room for a blur to fade out. It stays relative to the shape because resvg
// crops a clipped drawing when a filter reaches far outside the canvas.
const filterArea = 'x="-50%" y="-50%" width="200%" height="200%"';

function filter(id: string, { blur = 4, dy = 6, opacity = 0.28 }: NodeOf<"shadow">["light"]) {
  return `<filter id="${id}" ${filterArea}>
    <feGaussianBlur in="SourceAlpha" stdDeviation="${finite("blur", blur)}"/>
    <feOffset dy="${finite("dy", dy)}"/>
    <feComponentTransfer><feFuncA type="linear" slope="${finite("opacity", opacity)}"/></feComponentTransfer>
    <feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge>
  </filter>`;
}

// A mask paints in the local coordinate system, which can place the viewport
// anywhere relative to the origin. Bound it by undoing each parent transform.
function localRadius(
  radius: number,
  { x = 0, y = 0, pivot: [cx, cy] = [50, 50], scale = 1 }: NodeOf<"move">["transform"],
) {
  const [sx, sy] = typeof scale === "number" ? [scale, scale] : scale;
  const factor = Math.min(Math.abs(sx), Math.abs(sy));
  if (!factor) return 0;
  return Math.hypot(cx, cy) + (radius + Math.hypot(x + cx, y + cy)) / factor;
}

class Document {
  private ids = new Map<object, string>();
  private definitions: (() => string)[] = [];
  private masks = new Map<Drawing, number>();

  private define(key: object, build: (id: string) => string) {
    const previous = this.ids.get(key);
    if (previous) return "url(#" + previous + ")";
    const id = "d" + this.ids.size;
    this.ids.set(key, id);
    this.definitions.push(() => build(id));
    return "url(#" + id + ")";
  }

  private painted({ shape, paint, line }: NodeOf<"paint">) {
    if (typeof paint !== "string" && paint.kind === "corners")
      return this.cornered(shape, paint, line);
    const ink =
      typeof paint === "string"
        ? attribute(paint)
        : this.define(paint, (id) => gradient(paint, id));
    if (!line) return geometry(shape, `fill="${ink}"`);
    return geometry(
      shape,
      `fill="none" stroke="${ink}" stroke-width="${finite("stroke.width", line.width)}" stroke-linejoin="${line.join ?? "miter"}" stroke-linecap="${line.cap ?? "butt"}"`,
    );
  }

  // A four-colour blend painted as the top-row gradient, with the bottom-row
  // gradient laid over it through a vertical alpha fade of the same shape.
  private cornered(
    shape: Shape,
    paint: Extract<Paint, { kind: "corners" }>,
    line?: NodeOf<"paint">["line"],
  ) {
    const [tl, tr, bl, br] = paint.colors;
    const stop = (offset: number, color: string) =>
      `<stop offset="${offset}" stop-color="${attribute(color)}"/>`;
    const top = this.define(
      paint.colors,
      (id) =>
        `<linearGradient id="${id}" x2="1" y2="0">${stop(0, tl)}${stop(1, tr)}</linearGradient>`,
    );
    const veil = this.define(
      paint,
      (id) =>
        `<linearGradient id="${id}b" x2="1" y2="0">${stop(0, bl)}${stop(1, br)}</linearGradient>` +
        `<linearGradient id="${id}f" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff"/></linearGradient>` +
        `<mask id="${id}" maskUnits="userSpaceOnUse" x="-200" y="-200" width="500" height="500">${geometry(shape, `fill="url(#${id}f)"`)}</mask>`,
    );
    const veilId = veil.slice(5, -1);
    const style = (ink: string) =>
      line
        ? `fill="none" stroke="${ink}" stroke-width="${finite("stroke.width", line.width)}" stroke-linejoin="${line.join ?? "miter"}" stroke-linecap="${line.cap ?? "butt"}"`
        : `fill="${ink}"`;
    return (
      geometry(shape, style(top)) +
      `<g mask="${veil}">${geometry(shape, style(`url(#${veilId}b)`))}</g>`
    );
  }

  private draw(node: Drawing, radius = Math.hypot(100, 100)): string {
    switch (node.kind) {
      case "paint":
        return this.painted(node);
      case "group":
        return node.children.map((child) => this.draw(child, radius)).join("");
      case "move":
        return `<g transform="${transform(node.transform)}">${this.draw(node.child, localRadius(radius, node.transform))}</g>`;
      case "clip": {
        const ref = this.define(
          node.boundary,
          (id) => `<clipPath id="${id}">${geometry(node.boundary)}</clipPath>`,
        );
        return `<g clip-path="${ref}">${this.draw(node.child, radius)}</g>`;
      }
      case "cutout": {
        this.masks.set(node, Math.max(radius, this.masks.get(node) ?? 0));
        const holes = node.holes.map((shape) => geometry(shape, 'fill="black"')).join("");
        const ref = this.define(node, (id) => {
          const r = this.masks.get(node)!;
          return `<mask id="${id}"><rect x="${-r}" y="${-r}" width="${2 * r}" height="${2 * r}" fill="white"/>${holes}</mask>`;
        });
        return `<g mask="${ref}">${this.draw(node.child, radius)}</g>`;
      }
      case "screen":
        return `<g style="mix-blend-mode:screen">${this.draw(node.child, radius)}</g>`;
      case "soften": {
        const ref = this.define(
          node,
          (id) =>
            `<filter id="${id}" ${filterArea} color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="${finite("blur", node.radius)}"/></filter>`,
        );
        return `<g filter="${ref}">${this.draw(node.child, radius)}</g>`;
      }
      case "shadow": {
        const ref = this.define(node.light, (id) => filter(id, node.light));
        return `<g filter="${ref}">${this.draw(node.child, radius)}</g>`;
      }
    }
  }

  render(drawing: Drawing, px: number) {
    const body = this.draw(drawing);
    return svg("<defs>" + this.definitions.map((build) => build()).join("") + "</defs>" + body, px);
  }
}

export function renderIcon(name: string, recipe: Icon, px: number, ink?: string) {
  try {
    return new Document().render(recipe({ px, ink }), px);
  } catch (error) {
    throw new Error(`${name} at ${px}px: ${error}`, { cause: error });
  }
}
