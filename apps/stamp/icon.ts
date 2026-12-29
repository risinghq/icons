import { gradient, shadow, type Icon } from "../../src/art";

function perforations(count: number) {
  return Array.from({ length: count }, (_, index) => {
    const position = ((index + 0.5) * 100) / count;
    return [0, 90, 180, 270]
      .map(
        (angle) =>
          `<circle transform="rotate(${angle} 50 50)" cx="${position}" cy="0" r="${23 / count}" fill="black"/>`,
      )
      .join("");
  }).join("");
}

export default ((detail) => {
  const eyes = [32, 61]
    .map(
      (x) => `<rect x="${x}" y="21" width="22" height="36" rx="11" fill="url(#eye)"/>
    <ellipse cx="${x + 16}" cy="27" rx="3.5" ry="3" fill="white"/>`,
    )
    .join("");

  return `${gradient("lime", "#bcff54", "#68a81b")}
    ${gradient("eye", "#050801", "#2e420f")}
    <mask id="edge"><rect width="100" height="100" rx="6" fill="white"/>${perforations(detail === "small" ? 2 : 3)}</mask>
    <g transform="translate(50 50) rotate(-7.5) scale(.85 .88) translate(-50 -50)">
      <rect width="100" height="100" fill="url(#lime)" mask="url(#edge)"/>
      <g transform="rotate(-12 50 50)">${detail === "small" ? eyes : shadow(eyes)}
        <path d="M22 56Q26 66 38 67" fill="none" stroke="#131b06" stroke-width="6" stroke-linecap="round"/>
      </g>
    </g>`;
}) satisfies Icon;
