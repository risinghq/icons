import { fill, path } from "../../src/drawing";
import { mark, orbit } from "../../src/marks";

export default mark((ink, px) => {
  const slit = px <= 16 ? 4 : 2;
  const facets = path(`M${slit} -25L30 -32L8 -10Z M25 -${slit}L32 -30L10 -8Z`);
  return orbit(4, fill(facets, ink));
});
