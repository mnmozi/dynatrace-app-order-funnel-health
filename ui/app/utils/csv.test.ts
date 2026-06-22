import { describe, it, expect } from "vitest";
import { ordersToCsv } from "./csv";
import { parseOrders } from "./orders";

describe("ordersToCsv", () => {
  const orders = parseOrders([
    {
      tid: "abc",
      orderId: 5389,
      status: 201,
      durationMs: 4377,
      payment: "approved",
      path: "/api/orders",
      start: "2026-06-20T00:33:27Z",
    },
    {
      tid: "def",
      orderId: null,
      status: 500,
      durationMs: 9,
      payment: null,
      path: "/api/orders",
      start: "2026-06-20T00:33:31Z",
    },
  ]);

  it("starts with a header row", () => {
    const csv = ordersToCsv(orders);
    expect(csv.split("\n")[0]).toBe(
      "time,orderId,traceId,status,outcome,payment,durationMs,path",
    );
  });

  it("emits one quoted row per order with nulls as empty", () => {
    const lines = ordersToCsv(orders).split("\n");
    expect(lines).toHaveLength(3);
    expect(lines[1]).toContain('"5389"');
    expect(lines[1]).toContain('"approved"');
    // second order has null orderId/payment → empty quoted cells
    expect(lines[2]).toContain('"500"');
    expect(lines[2]).toContain('""');
  });

  it("escapes embedded quotes", () => {
    const csv = ordersToCsv(
      parseOrders([
        { tid: 't', orderId: 1, status: 201, durationMs: 1, payment: null, path: '/a"b', start: "s" },
      ]),
    );
    expect(csv).toContain('"/a""b"');
  });
});
