import { fill, group, icon, path } from "../../src/drawing";
export default icon(() =>
  group(
    fill(path("M8 48Q8 9 47 9V48Z"), "#fc58ed"),
    fill(path("M52 9H90Q90 48 52 48Z"), "#0089fd"),
    fill(path("M8 52H47V91Q8 91 8 52M52 52Q90 52 90 91H52Z"), "#223d73"),
  ),
);
