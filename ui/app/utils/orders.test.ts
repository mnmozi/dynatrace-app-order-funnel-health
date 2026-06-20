import { describe, it, expect } from "vitest";
import {
  toNum,
  outcomeFromStatus,
  parseOrders,
  isFailure,
  paymentSummary,
  bySlowest,
  matchesOrderFilter,
  type RawOrderRow,
} from "./orders";

describe("toNum", () => {
  it("parses numeric strings, else null", () => {
    expect(toNum("201")).toBe(201);
    expect(toNum(201)).toBe(201);
    expect(toNum(null)).toBeNull();
    expect(toNum("")).toBeNull();
    expect(toNum("abc")).toBeNull();
  });
});

describe("outcomeFromStatus", () => {
  it("classifies by status code", () => {
    expect(outcomeFromStatus(201)).toBe("created");
    expect(outcomeFromStatus(404)).toBe("client_error");
    expect(outcomeFromStatus(422)).toBe("client_error");
    expect(outcomeFromStatus(500)).toBe("server_error");
    expect(outcomeFromStatus(null)).toBe("pending");
  });
});

describe("parseOrders", () => {
  const rows: RawOrderRow[] = [
    {
      tid: "abc",
      orderId: "5389",
      status: "201",
      durationMs: "4377",
      payment: "approved",
      path: "/api/orders",
      start: "2026-06-20T00:33:27.378Z",
    },
    {
      tid: "def",
      orderId: null,
      status: "500",
      durationMs: "9",
      payment: null,
      path: "/api/orders",
      start: "2026-06-20T00:33:31.761Z",
    },
  ];

  it("coerces fields and classifies the outcome", () => {
    const out = parseOrders(rows);
    expect(out[0]).toMatchObject({
      traceId: "abc",
      orderId: 5389,
      status: 201,
      durationMs: 4377,
      payment: "approved",
      outcome: "created",
    });
    expect(out[1]).toMatchObject({ orderId: null, status: 500, outcome: "server_error" });
  });

  it("isFailure is true only for 4xx/5xx", () => {
    const out = parseOrders(rows);
    expect(isFailure(out[0])).toBe(false);
    expect(isFailure(out[1])).toBe(true);
  });
});

describe("paymentSummary", () => {
  it("counts approved/declined and the decline rate", () => {
    const orders = parseOrders([
      { tid: "1", orderId: 1, status: 201, durationMs: 10, payment: "approved", path: "/api/orders", start: "t" },
      { tid: "2", orderId: 2, status: 201, durationMs: 10, payment: "approved", path: "/api/orders", start: "t" },
      { tid: "3", orderId: 3, status: 201, durationMs: 10, payment: "declined", path: "/api/orders", start: "t" },
      { tid: "4", orderId: null, status: 500, durationMs: 9, payment: null, path: "/api/orders", start: "t" },
    ]);
    const s = paymentSummary(orders);
    expect(s.approved).toBe(2);
    expect(s.declined).toBe(1);
    expect(s.total).toBe(3);
    expect(s.declineRate).toBeCloseTo(33.33, 1);
  });

  it("has a 0 decline rate when there are no decided payments", () => {
    expect(paymentSummary([]).declineRate).toBe(0);
  });
});

describe("bySlowest", () => {
  it("sorts slowest first, nulls last, without mutating input", () => {
    const orders = parseOrders([
      { tid: "a", orderId: 1, status: 201, durationMs: 10, payment: "approved", path: "/", start: "t" },
      { tid: "b", orderId: 2, status: 201, durationMs: 4400, payment: "approved", path: "/", start: "t" },
      { tid: "c", orderId: null, status: null, durationMs: null, payment: null, path: "/", start: "t" },
    ]);
    const sorted = bySlowest(orders);
    expect(sorted.map((o) => o.traceId)).toEqual(["b", "a", "c"]);
    expect(orders[0].traceId).toBe("a"); // original order untouched
  });
});

describe("matchesOrderFilter", () => {
  const [order] = parseOrders([
    { tid: "abc", orderId: 5389, status: 500, durationMs: 9, payment: "declined", path: "/api/orders", start: "t" },
  ]);

  it("matches on order id, status, payment, route, and outcome", () => {
    expect(matchesOrderFilter(order, "5389")).toBe(true);
    expect(matchesOrderFilter(order, "500")).toBe(true);
    expect(matchesOrderFilter(order, "declined")).toBe(true);
    expect(matchesOrderFilter(order, "/api/orders")).toBe(true);
    expect(matchesOrderFilter(order, "server_error")).toBe(true);
  });
  it("does not match unrelated text", () => {
    expect(matchesOrderFilter(order, "approved")).toBe(false);
    expect(matchesOrderFilter(order, "zzz")).toBe(false);
  });
});
