import { describe, it, expect } from "vitest";
import {
  toNum,
  outcomeFromStatus,
  parseOrders,
  isFailure,
  paymentSummary,
  bySlowest,
  matchesOrderFilter,
  percentile,
  orderKpis,
  mergeBizEvents,
  mergePayments,
  type RawOrderRow,
  type BizOrderRow,
  type PaymentRow,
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
      requestId: "req-1",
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

  it("coerces fields, carries requestId, classifies the outcome", () => {
    const out = parseOrders(rows);
    expect(out[0]).toMatchObject({
      traceId: "abc",
      orderId: 5389,
      status: 201,
      durationMs: 4377,
      payment: "approved",
      requestId: "req-1",
      outcome: "created",
      item: null,
      quantity: null,
      total: null,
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
    expect(orders[0].traceId).toBe("a");
  });
});

describe("matchesOrderFilter", () => {
  const [order] = parseOrders([
    { tid: "abc", orderId: 5389, status: 500, durationMs: 9, payment: "declined", path: "/api/orders", start: "t" },
  ]);

  it("matches on id, status, payment, route, outcome", () => {
    expect(matchesOrderFilter(order, "5389")).toBe(true);
    expect(matchesOrderFilter(order, "declined")).toBe(true);
    expect(matchesOrderFilter(order, "server_error")).toBe(true);
  });
  it("matches on item when enriched", () => {
    order.item = "sku-598";
    expect(matchesOrderFilter(order, "sku-598")).toBe(true);
  });
  it("does not match unrelated text", () => {
    expect(matchesOrderFilter(order, "zzz")).toBe(false);
  });
});

describe("percentile", () => {
  it("is 0 for an empty array", () => {
    expect(percentile([], 95)).toBe(0);
  });
  it("returns the nearest-rank value", () => {
    const sorted = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    expect(percentile(sorted, 95)).toBe(10);
    expect(percentile(sorted, 50)).toBe(6);
  });
});

describe("orderKpis", () => {
  const orders = parseOrders([
    { tid: "1", orderId: 1, status: 201, durationMs: 100, payment: "approved", path: "/", start: "t" },
    { tid: "2", orderId: 2, status: 201, durationMs: 200, payment: "declined", path: "/", start: "t" },
    { tid: "3", orderId: null, status: 500, durationMs: 5, payment: null, path: "/", start: "t" },
    { tid: "4", orderId: null, status: 404, durationMs: null, payment: null, path: "/", start: "t" },
  ]);

  it("computes total, success rate, decline rate, p95", () => {
    const k = orderKpis(orders);
    expect(k.total).toBe(4);
    expect(k.successRate).toBe(50);
    expect(k.declineRate).toBeCloseTo(50, 1);
    expect(k.p95DurationMs).toBe(200);
  });

  it("is all-zero for no orders", () => {
    expect(orderKpis([])).toEqual({
      total: 0,
      successRate: 0,
      declineRate: 0,
      p95DurationMs: 0,
      revenue: 0,
    });
  });

  it("sums revenue from order.total", () => {
    const o = parseOrders([
      { tid: "1", orderId: 1, status: 201, durationMs: 10, payment: "approved", path: "/", start: "t" },
      { tid: "2", orderId: 2, status: 201, durationMs: 10, payment: "approved", path: "/", start: "t" },
    ]);
    o[0].total = 19.98;
    o[1].total = 39.96;
    expect(orderKpis(o).revenue).toBeCloseTo(59.94, 2);
  });
});

describe("mergeBizEvents", () => {
  const orders = parseOrders([
    { tid: "abc", orderId: 30854, status: 201, durationMs: 4400, payment: null, path: "/api/orders", start: "t" },
    { tid: "def", orderId: null, status: 500, durationMs: 9, payment: null, path: "/api/orders", start: "t" },
  ]);
  // Match is on order.id (the OneAgent bizevent trace_id differs from the log one).
  const biz: BizOrderRow[] = [
    { item: "sku-598", quantity: "2", total: "19.98", paymentStatus: "approved", cartItemCount: "3", bizOrderId: "30854" },
  ];

  it("enriches the matching order with item/quantity/total/payment/cart", () => {
    const out = mergeBizEvents(orders, biz);
    expect(out[0]).toMatchObject({
      item: "sku-598",
      quantity: 2,
      total: 19.98,
      payment: "approved",
      cartItemCount: 3,
      orderId: 30854,
    });
  });

  it("leaves orders without a bizevent untouched", () => {
    const out = mergeBizEvents(orders, biz);
    expect(out[1].item).toBeNull();
    expect(out[1].total).toBeNull();
  });
});

describe("mergePayments", () => {
  const orders = parseOrders([
    { tid: "abc", orderId: 33807, status: 201, durationMs: 4400, payment: null, path: "/api/orders", start: "t" },
    { tid: "def", orderId: 999, status: 201, durationMs: 10, payment: null, path: "/api/orders", start: "t" },
  ]);
  const payments: PaymentRow[] = [
    { orderIdReq: "33807", amount: "69.93", paymentId: "33370", status: "approved" },
  ];

  it("attaches the payment record by order id", () => {
    const out = mergePayments(orders, payments);
    expect(out[0]).toMatchObject({ paymentId: 33370, paymentAmount: 69.93, payment: "approved" });
  });
  it("leaves orders without a payment untouched", () => {
    const out = mergePayments(orders, payments);
    expect(out[1].paymentId).toBeNull();
  });
});
