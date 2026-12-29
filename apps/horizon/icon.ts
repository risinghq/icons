import { icon } from "../../src/drawing";
import { sunrise } from "../sunrise/mark";

const ink = "#6771e5";
export default icon(({ px }) => sunrise({ px, sun: ink, water: ink }));
