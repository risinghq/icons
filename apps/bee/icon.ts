import { gradient, shadow, tile, type Icon } from "../../src/art";

const bee = `
  <path fill="url(#wing)" d="M40 36Q48 5 60 13Q71 20 48 37Z"/>
  <ellipse cx="43" cy="58" rx="28" ry="26" fill="url(#honey)"/>
  <path fill="url(#stripe)" d="M37 32Q60 49 32 82C51 90 71 74 64 41Q53 29 37 32Z"/>
  <path fill="url(#wing)" d="M48 49L65 34C86 17 99 57 72 56L49 53Z"/>`;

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
