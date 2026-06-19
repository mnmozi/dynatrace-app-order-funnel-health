import { describe, it, expect } from "vitest";
import {
  STAGE_DEFS,
  successRate,
  buildFunnel,
  overallConversion,
  type FunnelRouteRow,
} from "./funnel";

describe("successRate", () => {
  it("returns 0 when there are no attempts", () => {
    expect(successRate(0, 0)).toBe(0);
  });
  it("returns 0 when every attempt failed", () => {
    expect(successRate(100, 100)).toBe(0);
  });
  it("returns 100 when nothing failed", () => {
    expect(successRate(50, 0)).toBe(100);
  });
  it("computes a partial rate", () => {
    expect(successRate(10, 4)).toBe(60);
  });
});

describe("buildFunnel", () => {
  const rows: FunnelRouteRow[] = [
    { route: "/api/categories", attempts: 8876, failures: 8876 },
    { route: "/api/products", attempts: 6994, failures: 6994 },
    { route: "/cart/add", attempts: 7478, failures: 7478 },
    { route: "/orders", attempts: 7094, failures: 7094 },
    { route: "/payments", attempts: 7094, failures: 7094 },
  ];

  it("produces one stage per STAGE_DEFS entry, in order", () => {
    const stages = buildFunnel(rows);
    expect(stages.map((s) => s.key)).toEqual(STAGE_DEFS.map((d) => d.route));
    expect(stages.map((s) => s.order)).toEqual([0, 1, 2, 3, 4]);
  });

  it("marks the 404-storm fault as 0% success at every stage", () => {
    const stages = buildFunnel(rows);
    expect(stages.every((s) => s.successRate === 0)).toBe(true);
    expect(stages.every((s) => s.successes === 0)).toBe(true);
  });

  it("computes drop-off vs the previous stage (null for the first)", () => {
    const stages = buildFunnel(rows);
    expect(stages[0].dropOffFromPrev).toBeNull();
    expect(stages[1].dropOffFromPrev).toBe(8876 - 6994);
  });

  it("defaults a missing route to zero attempts/failures", () => {
    const stages = buildFunnel([{ route: "/payments", attempts: 5, failures: 1 }]);
    const categories = stages.find((s) => s.key === "/api/categories")!;
    expect(categories.attempts).toBe(0);
    expect(categories.failures).toBe(0);
    expect(categories.successRate).toBe(0);
  });
});

describe("overallConversion", () => {
  it("is 0 when the first stage has no attempts", () => {
    expect(overallConversion(buildFunnel([]))).toBe(0);
  });
  it("is last-stage successes over first-stage attempts", () => {
    const stages = buildFunnel([
      { route: "/api/categories", attempts: 100, failures: 0 },
      { route: "/payments", attempts: 40, failures: 10 },
    ]);
    expect(overallConversion(stages)).toBe(30);
  });
});
