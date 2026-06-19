import { describe, it, expect } from "vitest";
import {
  STAGE_DEFS,
  EMPTY_FUNNEL_ROW,
  pctOfAttempted,
  buildFunnel,
  conversionRate,
  type OrderFunnelRow,
} from "./funnel";

describe("pctOfAttempted", () => {
  it("returns 0 when there are no attempts", () => {
    expect(pctOfAttempted(0, 0)).toBe(0);
    expect(pctOfAttempted(5, 0)).toBe(0);
  });
  it("returns 100 when count equals attempts", () => {
    expect(pctOfAttempted(50, 50)).toBe(100);
  });
  it("computes a partial percentage", () => {
    expect(pctOfAttempted(434, 548)).toBeCloseTo(79.197, 2);
  });
});

describe("buildFunnel", () => {
  // Live tenant fixture: 548 attempted, 434 created (201), 0 4xx, 114 5xx.
  const row: OrderFunnelRow = {
    attempted: 548,
    created: 434,
    failed_4xx: 0,
    failed_5xx: 114,
  };

  it("produces one stage per STAGE_DEFS entry, in order", () => {
    const stages = buildFunnel(row);
    expect(stages.map((s) => s.key)).toEqual(STAGE_DEFS.map((d) => d.key));
  });

  it("maps each stage's count from the row", () => {
    const stages = buildFunnel(row);
    expect(stages.find((s) => s.key === "attempted")!.count).toBe(548);
    expect(stages.find((s) => s.key === "created")!.count).toBe(434);
    expect(stages.find((s) => s.key === "failed_4xx")!.count).toBe(0);
    expect(stages.find((s) => s.key === "failed_5xx")!.count).toBe(114);
  });

  it("carries the stage kind for colouring", () => {
    const byKey = Object.fromEntries(buildFunnel(row).map((s) => [s.key, s.kind]));
    expect(byKey.attempted).toBe("attempted");
    expect(byKey.created).toBe("success");
    expect(byKey.failed_4xx).toBe("fail");
    expect(byKey.failed_5xx).toBe("fail");
  });

  it("computes pctOfAttempted relative to the attempted count", () => {
    const stages = buildFunnel(row);
    expect(stages.find((s) => s.key === "attempted")!.pctOfAttempted).toBe(100);
    expect(stages.find((s) => s.key === "failed_5xx")!.pctOfAttempted).toBeCloseTo(20.8, 1);
  });

  it("handles an all-zero row without dividing by zero", () => {
    const stages = buildFunnel(EMPTY_FUNNEL_ROW);
    expect(stages.every((s) => s.count === 0 && s.pctOfAttempted === 0)).toBe(true);
  });
});

describe("conversionRate", () => {
  it("is created over attempted", () => {
    expect(conversionRate({ attempted: 548, created: 434, failed_4xx: 0, failed_5xx: 114 })).toBeCloseTo(79.2, 1);
  });
  it("is 0 when nothing was attempted", () => {
    expect(conversionRate(EMPTY_FUNNEL_ROW)).toBe(0);
  });
});
