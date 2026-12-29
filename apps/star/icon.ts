import { tile, gradient, type Icon } from "../../src/art";

export default ((detail) => {
  const radius = detail === "small" ? 10 : 8.6;
  const eyes = [
    [30, 60],
    [51, 55],
  ]
    .map(
      ([x, y]) => `
    <circle cx="${x}" cy="${y}" r="${radius}" fill="white"/>
    <circle cx="${x + 6}" cy="${y - 4}" r="${radius * 0.48}" fill="#181818"/>`,
    )
    .join("");

  return tile(`${gradient("ink", "#272727", "#101010")}
    <path fill="url(#ink)" d="M-4 24L18 32L25 16Q33 2 41 17L48 32L65 26Q81 22 75 39L69 54L85 60Q99 69 84 77L69 84L77 105H-4Z"/>
    ${eyes}`);
}) satisfies Icon;
