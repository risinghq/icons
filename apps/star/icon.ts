import { tile, gradient, type Icon } from "../../src/art";

export default ((detail) => {
  const radius = detail === "small" ? 10 : 8.6;
  const eyes = [
    [30, 60],
    [51, 55],
  ]
    .map(
      ([x, y]) => `
    <circle cx="${x}" cy="${y}" r="${radius}" fill="#e8e8e8"/>
    <circle cx="${x + 6}" cy="${y - 4}" r="${radius * 0.48}" fill="#181818"/>`,
    )
    .join("");

  return tile(
    `${gradient("ink", "#272727", "#101010")}
    <path fill="url(#ink)" d="M-4 24L16 31Q18 33 19 30Q27 9 33 10Q40 9 47 30Q48 33 50 32L65 26Q81 22 75 39L70 52Q69 54 71 55L85 60Q99 69 84 77L69 84L77 105H-4Z"/>
    ${eyes}`,
    "#f3f3f3",
    "#dedede",
  );
}) satisfies Icon;
