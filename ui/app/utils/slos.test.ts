import { describe, it, expect } from "vitest";
import { successRateSlo, latencySlo } from "./slos";

describe("successRateSlo", () => {
  it("breaches when attainment is below target and exhausts the budget", () => {
    // Live fixture: 444/579 = 76.7% against a 99% target.
    const s = successRateSlo(444, 579, 99);
    expect(s.attainment).toBeCloseTo(76.68, 1);
    expect(s.met).toBe(false);
    expect(s.budgetRemainingPct).toBe(0);
  });

  it("is met with full budget at 100%", () => {
    const s = successRateSlo(100, 100, 99);
    expect(s.attainment).toBe(100);
    expect(s.met).toBe(true);
    expect(s.budgetRemainingPct).toBe(100);
  });

  it("computes partial budget remaining", () => {
    // 99.5% attainment, 1% allowed bad, 0.5% used → 50% remaining.
    const s = successRateSlo(995, 1000, 99);
    expect(s.met).toBe(true);
    expect(s.budgetRemainingPct).toBeCloseTo(50, 5);
  });

  it("is breached and zero-budget when there is no traffic", () => {
    const s = successRateSlo(0, 0, 99);
    expect(s.attainment).toBe(0);
    expect(s.met).toBe(false);
    expect(s.budgetRemainingPct).toBe(0);
  });
});

describe("latencySlo", () => {
  it("is met when p95 is at or under target", () => {
    expect(latencySlo(22, 500).met).toBe(true);
    expect(latencySlo(500, 500).met).toBe(true);
  });
  it("is breached when p95 exceeds target", () => {
    expect(latencySlo(600, 500).met).toBe(false);
  });
});
