import type { OrderRecord } from "./orders";

const HEADERS = [
  "time",
  "orderId",
  "traceId",
  "status",
  "outcome",
  "payment",
  "durationMs",
  "path",
] as const;

const esc = (v: string): string => `"${v.replace(/"/g, '""')}"`;

const cell = (v: string | number | null): string =>
  esc(v === null || v === undefined ? "" : String(v));

export function ordersToCsv(orders: OrderRecord[]): string {
  const rows = orders.map((o) =>
    [
      o.start,
      o.orderId,
      o.traceId,
      o.status,
      o.outcome,
      o.payment,
      o.durationMs,
      o.path,
    ]
      .map(cell)
      .join(","),
  );
  return [HEADERS.join(","), ...rows].join("\n");
}
