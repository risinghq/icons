import { expect, test } from "bun:test";
import { jointTurns } from "./path-joints";

const degrees = (d: string) => jointTurns(d).map((turn) => Math.round((turn * 180) / Math.PI));

test("a rounded corner joins its sides smoothly and a square corner does not", () => {
  expect(degrees("M0 0H10Q15 0 15 5V20")).toEqual([0, 0]);
  expect(degrees("M0 0H10V10H0Z")).toEqual([90, 90, 90, 90]);
});

test("a control point pulled off the side leaves a kink", () => {
  expect(degrees("M0 0H10Q15 5 15 10V20")).toEqual([45, 0]);
});
