import { describe, it, expect } from "vitest";
import {
  healthFromFailureRate,
  buildServiceHealth,
  type ServiceMetricRow,
} from "./services";

describe("healthFromFailureRate", () => {
  it("is ok below 1%", () => {
    expect(healthFromFailureRate(0)).toBe("ok");
    expect(healthFromFailureRate(0.9)).toBe("ok");
  });
  it("is warn between 1% and 10%", () => {
    expect(healthFromFailureRate(1)).toBe("warn");
    expect(healthFromFailureRate(9.9)).toBe("warn");
  });
  it("is critical at 10% or above", () => {
    expect(healthFromFailureRate(10)).toBe("critical");
    expect(healthFromFailureRate(50)).toBe("critical");
  });
});

describe("buildServiceHealth", () => {
  // Live-shaped fixture: api-gateway 278 req / 61 fail / 3.42s avg over 30m.
  const rows: ServiceMetricRow[] = [
    { svc: "api-gateway", reqTotal: 278, failTotal: 61, rtAvgUs: 3423891 },
    { svc: "frontend", reqTotal: 2448, failTotal: 0, rtAvgUs: 6826 },
  ];

  it("computes per-minute rate over the window", () => {
    const out = buildServiceHealth(rows, 30);
    expect(out[1].reqPerMin).toBeCloseTo(2448 / 30, 5);
  });

  it("computes failure rate as a percentage", () => {
    const out = buildServiceHealth(rows, 30);
    expect(out[0].failureRate).toBeCloseTo((61 / 278) * 100, 3);
    expect(out[1].failureRate).toBe(0);
  });

  it("converts response time from microseconds to milliseconds", () => {
    const out = buildServiceHealth(rows, 30);
    expect(out[0].responseMs).toBeCloseTo(3423.891, 2);
  });

  it("classifies health from the failure rate", () => {
    const out = buildServiceHealth(rows, 30);
    expect(out[0].health).toBe("critical"); // ~21.9%
    expect(out[1].health).toBe("ok");
  });

  it("guards divide-by-zero for a service with no requests", () => {
    const out = buildServiceHealth([{ svc: "idle", reqTotal: 0, failTotal: 0, rtAvgUs: 0 }], 30);
    expect(out[0].failureRate).toBe(0);
    expect(out[0].health).toBe("ok");
  });
});
