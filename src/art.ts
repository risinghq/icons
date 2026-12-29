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

export function tile(mark: string, top = "#fff", bottom = "#e6e6e8") {
  return `${gradient("paper", top, bottom)}
  <clipPath id="tile"><path d="M32 0H68Q100 0 100 32V68Q100 100 68 100H32Q0 100 0 68V32Q0 0 32 0"/></clipPath>
  <g clip-path="url(#tile)">
    <rect width="100" height="100" fill="url(#paper)"/>${mark}
  </g>`;
}
