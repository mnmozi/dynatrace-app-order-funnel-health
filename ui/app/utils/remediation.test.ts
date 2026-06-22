import { describe, it, expect } from "vitest";
import {
  parseQueue,
  stateByRef,
  mergeRemediation,
  resolveTimeMs,
  remediationKpis,
  type FailureRow,
  type DeclineRow,
  type RemediationEventRow,
  type QueueItem,
} from "./remediation";

const failRow: FailureRow = {
  refId: "trace:abc",
  tid: "abc",
  user: "u-bob",
  failureTime: "2026-06-23T10:00:00.000Z",
  reason: "failed_5xx",
};
const declineRow: DeclineRow = {
  refId: "order:123",
  orderId: "123",
  value: "39.96",
  failureTime: "2026-06-23T10:05:00.000Z",
  reason: "declined",
};

describe("parseQueue", () => {
  it("normalizes both sources to QueueItem with status new", () => {
    const items = parseQueue([failRow], [declineRow]);
    expect(items).toHaveLength(2);
    const fail = items.find((i) => i.refId === "trace:abc")!;
    expect(fail.reason).toBe("failed_5xx");
    expect(fail.orderId).toBeNull();
    expect(fail.traceId).toBe("abc");
    expect(fail.value).toBeNull();
    expect(fail.customer).toBe("u-bob");
    expect(fail.status).toBe("new");
    const dec = items.find((i) => i.refId === "order:123")!;
    expect(dec.reason).toBe("declined");
    expect(dec.orderId).toBe(123);
    expect(dec.value).toBe(39.96);
    expect(dec.status).toBe("new");
  });
});

describe("stateByRef + mergeRemediation", () => {
  it("applies the latest event state onto matching items", () => {
    const events: RemediationEventRow[] = [
      {
        refId: "order:123",
        status: "resolved",
        owner: "alice",
        outcome: "refunded",
        reason: "declined",
        lastAt: "2026-06-23T10:20:00.000Z",
      },
    ];
    const state = stateByRef(events);
    const merged = mergeRemediation(parseQueue([failRow], [declineRow]), state);
    const dec = merged.find((i) => i.refId === "order:123")!;
    expect(dec.status).toBe("resolved");
    expect(dec.owner).toBe("alice");
    expect(dec.outcome).toBe("refunded");
    expect(dec.resolvedAt).toBe("2026-06-23T10:20:00.000Z");
    const fail = merged.find((i) => i.refId === "trace:abc")!;
    expect(fail.status).toBe("new");
  });

  it("acked state has null resolvedAt", () => {
    const state = stateByRef([
      { refId: "trace:abc", status: "acked", owner: "bob", outcome: null, reason: "failed_5xx", lastAt: "2026-06-23T10:02:00.000Z" },
    ]);
    expect(state.get("trace:abc")!.status).toBe("acked");
    expect(state.get("trace:abc")!.resolvedAt).toBeNull();
  });
});

describe("resolveTimeMs", () => {
  it("returns elapsed ms for resolved items, null otherwise", () => {
    const item: QueueItem = {
      refId: "order:1", reason: "declined", orderId: 1, traceId: "", value: 10,
      customer: null, failureTime: "2026-06-23T10:00:00.000Z", status: "resolved",
      owner: "a", outcome: "resolved", resolvedAt: "2026-06-23T10:10:00.000Z",
    };
    expect(resolveTimeMs(item)).toBe(600_000);
    expect(resolveTimeMs({ ...item, status: "acked", resolvedAt: null })).toBeNull();
  });
});

describe("remediationKpis", () => {
  const base: QueueItem = {
    refId: "x", reason: "declined", orderId: 1, traceId: "", value: 100,
    customer: null, failureTime: "2026-06-23T10:00:00.000Z", status: "new",
    owner: null, outcome: null, resolvedAt: null,
  };
  const now = Date.parse("2026-06-23T11:00:00.000Z");

  it("computes sla, backlog, oldest age, recovered and at-risk value", () => {
    const items: QueueItem[] = [
      { ...base, refId: "a", value: 100, status: "resolved", outcome: "refunded", failureTime: "2026-06-23T10:00:00.000Z", resolvedAt: "2026-06-23T10:10:00.000Z" },
      { ...base, refId: "b", value: 50, status: "resolved", outcome: "resolved", failureTime: "2026-06-23T10:00:00.000Z", resolvedAt: "2026-06-23T10:50:00.000Z" },
      { ...base, refId: "c", value: 30, status: "new", failureTime: "2026-06-23T10:30:00.000Z" },
    ];
    const k = remediationKpis(items, { pct: 95, windowMin: 30 }, now);
    expect(k.resolvedCount).toBe(2);
    expect(k.slaPct).toBe(50);
    expect(k.slaMet).toBe(false);
    expect(k.backlogOpen).toBe(1);
    expect(k.oldestAgeMs).toBe(30 * 60_000);
    expect(k.recoveredValue).toBe(150);
    expect(k.atRiskValue).toBe(180);
  });

  it("is green with no resolved items (100% vacuously, target met)", () => {
    const k = remediationKpis([{ ...base, status: "new" }], { pct: 95, windowMin: 30 }, now);
    expect(k.slaPct).toBe(100);
    expect(k.slaMet).toBe(true);
    expect(k.backlogOpen).toBe(1);
  });
});
