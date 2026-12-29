import { gradient, shadow, tile, type Icon } from "../../src/art";

const bee = `
  <path fill="url(#wing)" d="M40 36Q50 4 62 13Q68 18 48 36Z"/>
  <ellipse cx="43" cy="58" rx="28" ry="26" fill="url(#honey)"/>
  <path fill="url(#stripe)" d="M37 32C55 41 51 70 32 80Q55 91 64 55L66 47Q55 30 37 32Z"/>
  <path fill="url(#wing)" d="M48 52L65 33C86 18 100 57 72 56Z"/>`;

export default ((detail) =>
  tile(
    `
  ${gradient("wing", "#fff", "#dcdcdc")}
  ${gradient("stripe", "#555", "#101011")}
  <radialGradient id="honey" cx=".42" cy=".2" r=".8">
    <stop stop-color="#ffbd53"/><stop offset=".55" stop-color="#ff8900"/>
    <stop offset="1" stop-color="#bc4200"/>
  </radialGradient>
  ${detail === "small" ? bee : shadow(bee)}`,
    "#ffcf46",
    "#ffab00",
  )) satisfies Icon;
