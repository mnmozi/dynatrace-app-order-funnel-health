import { describe, it, expect } from "vitest";
import { orderFlow } from "./flow";
import { parseOrders } from "./orders";

describe("orderFlow", () => {
  const orders = parseOrders([
    { tid: "1", orderId: 1, status: 201, durationMs: 10, payment: "approved", path: "/", start: "t" },
    { tid: "2", orderId: 2, status: 201, durationMs: 10, payment: "declined", path: "/", start: "t" },
    { tid: "3", orderId: 3, status: 201, durationMs: 10, payment: null, path: "/", start: "t" },
    { tid: "4", orderId: null, status: 404, durationMs: 9, payment: null, path: "/", start: "t" },
    { tid: "5", orderId: null, status: 500, durationMs: 9, payment: null, path: "/", start: "t" },
    { tid: "6", orderId: null, status: null, durationMs: null, payment: null, path: "/", start: "t" },
  ]);

  it("aggregates the funnel into attempt → outcome → payment", () => {
    const f = orderFlow(orders);
    expect(f.attempted).toBe(6);
    expect(f.created).toBe(3);
    expect(f.failed4xx).toBe(1);
    expect(f.failed5xx).toBe(1);
    expect(f.pending).toBe(1);
    expect(f.approved).toBe(1);
    expect(f.declined).toBe(1);
    expect(f.paymentOther).toBe(1); // created #3 had no payment status
  });

  it("is all-zero for no orders", () => {
    expect(orderFlow([])).toMatchObject({ attempted: 0, created: 0, approved: 0 });
  });
});
