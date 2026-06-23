import { describe, it, expect } from "vitest";
import { buildGantt, type RawSpan } from "./spans";

const span = (over: Partial<RawSpan>): RawSpan => ({
  start_time: "2026-06-23T10:00:00.000Z",
  durMs: 100,
  name: "x",
  svc: "svc",
  kind: "server",
  parent: null,
  sid: "s0",
  failed: false,
  ...over,
});

describe("buildGantt", () => {
  it("returns empty for no spans", () => {
    expect(buildGantt([])).toEqual({ rows: [], totalMs: 0 });
  });

  it("computes offsets, total, and depth from the hierarchy", () => {
    const spans: RawSpan[] = [
      span({ sid: "root", parent: null, start_time: "2026-06-23T10:00:00.000Z", durMs: 1000 }),
      span({ sid: "child", parent: "root", start_time: "2026-06-23T10:00:00.200Z", durMs: 300 }),
      span({ sid: "grand", parent: "child", start_time: "2026-06-23T10:00:00.300Z", durMs: 50 }),
    ];
    const g = buildGantt(spans);
    expect(g.totalMs).toBe(1000);
    const root = g.rows.find((r) => r.sid === "root")!;
    const child = g.rows.find((r) => r.sid === "child")!;
    const grand = g.rows.find((r) => r.sid === "grand")!;
    expect(root.depth).toBe(0);
    expect(child.depth).toBe(1);
    expect(grand.depth).toBe(2);
    expect(root.offsetMs).toBe(0);
    expect(child.offsetMs).toBe(200);
    expect(grand.offsetMs).toBe(300);
    // sorted by offset
    expect(g.rows.map((r) => r.sid)).toEqual(["root", "child", "grand"]);
  });

  it("treats missing parent as depth 0 and survives cycles", () => {
    const spans: RawSpan[] = [
      span({ sid: "a", parent: "b" }),
      span({ sid: "b", parent: "a" }),
    ];
    const g = buildGantt(spans);
    expect(g.rows.every((r) => Number.isFinite(r.depth))).toBe(true);
  });

  it("flags failed spans", () => {
    const g = buildGantt([span({ sid: "f", failed: "true" })]);
    expect(g.rows[0].failed).toBe(true);
  });
});
