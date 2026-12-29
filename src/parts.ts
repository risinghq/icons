import type { Detail } from "./art";

export function place(art: string, x: number, y: number, scale = 1, angle = 0) {
  return `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${scale}) translate(-50 -50)">${art}</g>`;
}

export function radial(count: number, motif: string, angle = 0) {
  if (!Number.isInteger(count) || count < 1) throw new Error("Expected a positive repeat count");
  return Array.from({ length: count }, (_, index) =>
    place(motif, 50, 50, 1, angle + (360 * index) / count),
  ).join("");
}

export function mirrored(art: string) {
  return art + `<g transform="translate(100 0) scale(-1 1)">${art}</g>`;
}

export function smile(width: number, depth: number, stroke: number, ink: string) {
  return `<path d="M${50 - width / 2} 50q${width / 2} ${depth * 2} ${width} 0" fill="none" stroke="${ink}" stroke-width="${stroke}" stroke-linecap="round"/>`;
}

export function face(detail: Detail, ink = "#151228", spacing = 30) {
  const left = `<ellipse cx="${50 - spacing / 2}" cy="44" rx="6" ry="9" fill="${ink}"/>`;
  const glint =
    detail === "full" ? `<circle cx="${52 - spacing / 2}" cy="40" r="2.3" fill="white"/>` : "";
  return mirrored(left + glint) + place(smile(22, 7, detail === "small" ? 6 : 4, ink), 50, 61);
}
