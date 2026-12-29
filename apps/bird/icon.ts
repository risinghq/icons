import { tile, type Icon } from "../../src/art";

export default ((detail) =>
  tile(`
  <radialGradient id="plumage" cx=".68" cy=".36" r=".55"><stop stop-color="#555"/><stop offset="1" stop-color="#070707"/></radialGradient>
  <path fill="url(#plumage)" d="M14 78L68 24Q78 17 84 29Q74 28 75 35Q79 54 61 63Q49 69 60 78H54Q46 58 38 67L27 78Z"/>
  <circle cx="74.5" cy="26" r="${detail === "small" ? 3 : 1.15}" fill="white"/>`)) satisfies Icon;
