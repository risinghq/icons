import { gradient, shadow, type Icon } from "../../src/art";

function perforations(count: number) {
  return Array.from({ length: count }, (_, index) => {
    const position = ((index + 0.5) * 100) / count;
    return [0, 90, 180, 270]
      .map(
        (angle) =>
          `<circle transform="rotate(${angle} 50 50)" cx="${position}" cy="0" r="${26 / count}" fill="black"/>`,
      )
      .join("");
  }).join("");
}

export default ((detail) => {
  const eyes = [30, 61]
    .map(
      (x) => `<rect x="${x}" y="22" width="22" height="36" rx="11" fill="url(#eye)"/>
    <ellipse cx="${x + 16}" cy="29" rx="3.5" ry="3" fill="white"/>`,
    )
    .join("");

  return `${gradient("lime", "#c2ff65", "#74bd09")}
    ${gradient("eye", "#050801", "#2e420f")}
    <mask id="edge"><rect width="100" height="100" rx="6" fill="white"/>${perforations(detail === "small" ? 3 : 4)}</mask>
    <g transform="translate(50 50) rotate(-8) scale(.88) translate(-50 -50)">
      <rect width="100" height="100" fill="url(#lime)" mask="url(#edge)"/>
      <g transform="rotate(-12 50 50)">${detail === "small" ? eyes : shadow(eyes)}
        <path d="M21 56Q25 67 36 67" fill="none" stroke="#131b06" stroke-width="6" stroke-linecap="round"/>
      </g>
    </g>`;
}) satisfies Icon;
