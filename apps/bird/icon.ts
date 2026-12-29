import { gradient, tile, type Icon } from "../../src/art";

export default ((detail) =>
  tile(`
  ${gradient("plumage", "#48484a", "#080809")}
  <path fill="url(#plumage)" d="M12 79L66 25Q78 15 85 30Q74 29 75 36Q78 55 60 63Q50 68 61 79H54Q46 59 38 67L26 79Z"/>
  <circle cx="75" cy="26.5" r="${detail === "small" ? 3.5 : 1.5}" fill="white"/>`)) satisfies Icon;
