import { tile, type Icon, gradient } from "../../src/art";
import { mirrored, place } from "../../src/parts";

export default ((detail) => {
  const eye = `
    <ellipse cx="21.5" cy="50" rx="25" ry="25" fill="#26cd09"/>
    <ellipse cx="21.5" cy="51" rx="21" ry="19" fill="url(#rim)"/>
    <ellipse cx="21.5" cy="54" rx="17.5" ry="18" fill="url(#white)"/>
    <ellipse cx="26.5" cy="56.5" rx="9" ry="9.5" fill="url(#iris)"/>
    <circle cx="28.5" cy="52.5" r="2.6" fill="white"/>
    <circle cx="24" cy="56.5" r="1.3" fill="white"/>`;
  const marks = `<circle cx="39.5" cy="17.5" r="3.5"/><ellipse cx="46.5" cy="69.5" rx="1.5" ry="2.5" transform="rotate(12 46.5 69.5)"/>`;
  const freckles =
    detail === "full"
      ? `<g fill="#23ad0b">${mirrored(marks)}<circle cx="50" cy="24" r="2.1"/></g>`
      : "";
  const mouth = place(
    '<path d="M25 50C31 43 36 56 50 56S69 43 76 50C69 47 65 59 50 59S31 47 25 50" fill="#15a505"/>',
    50,
    78,
  );
  return tile(
    `${gradient("rim", "#12b209", "#65ec11")}${gradient("white", "#fff", "#e1e1e1")}${gradient("iris", "#000", "#12590e")}
  ${mirrored(eye)}${freckles}${mouth}`,
    "#27c514",
    "#60e016",
  );
}) satisfies Icon;
