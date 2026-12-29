export type Detail = "small" | "full";
export type Icon = (detail: Detail) => string;

export function svg(body: string, size: number) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${size}" height="${size}">${body}</svg>`;
}

export function gradient(id: string, top: string, bottom: string) {
  return `<linearGradient id="${id}" x2="0" y2="1">
    <stop stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/>
  </linearGradient>`;
}

export function shadow(art: string) {
  return `<filter id="lift" x="-50%" y="-50%" width="200%" height="200%">
    <feGaussianBlur in="SourceAlpha" stdDeviation="4"/>
    <feOffset dy="6"/>
    <feComponentTransfer><feFuncA type="linear" slope=".28"/></feComponentTransfer>
    <feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge>
  </filter><g filter="url(#lift)">${art}</g>`;
}

export const tilePath =
  '<path d="M30 0H70C91 0 100 9 100 30V70C100 91 91 100 70 100H30C9 100 0 91 0 70V30C0 9 9 0 30 0"/>';

export function tile(mark: string, top = "#fff", bottom = "#e6e6e8") {
  return `${gradient("paper", top, bottom)}
  <clipPath id="tile">${tilePath}</clipPath>
  <g clip-path="url(#tile)">
    <rect width="100" height="100" fill="url(#paper)"/>${mark}
  </g>`;
}
