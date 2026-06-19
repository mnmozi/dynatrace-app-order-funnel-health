import { describe, it, expect } from "vitest";
import { sumArray, windowConversion } from "./kpis";

describe("sumArray", () => {
  it("sums, treating null/undefined as 0", () => {
    expect(sumArray([1, 2, null, 3, undefined])).toBe(6);
  });
  it("is 0 for an empty array", () => {
    expect(sumArray([])).toBe(0);
  });
});

describe("windowConversion", () => {
  it("is total created over total attempted, as a percentage", () => {
    expect(windowConversion([64, 111, 111], [82, 155, 145])).toBeCloseTo(
      (286 / 382) * 100,
      3,
    );
  });
  it("is 0 when nothing was attempted", () => {
    expect(windowConversion([], [])).toBe(0);
    expect(windowConversion([0], [0])).toBe(0);
  });
});
