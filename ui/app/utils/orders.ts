// Pure transforms shared by all four tabs.

export type Outcome = "created" | "client_error" | "server_error" | "pending";

// Raw row from ordersQuery() (numeric fields arrive as strings).
export interface RawOrderRow {
  tid: string;
  orderId: number | string | null;
  status: number | string | null;
  durationMs: number | string | null;
  payment: string | null;
  path: string | null;
  requestId?: string | null;
  start: string;
}

export interface OrderRecord {
  traceId: string;
  orderId: number | null;
  status: number | null;
  durationMs: number | null;
  payment: string | null; // "approved" | "declined" | null
  path: string | null;
  requestId: string | null; // links to order-service logs
  start: string;
  outcome: Outcome;
  // Business fields, merged from order.attempt bizevents (null until merged).
  item: string | null;
  quantity: number | null;
  total: number | null;
}

export function toNum(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isNaN(n) ? null : n;
}

export function outcomeFromStatus(status: number | null): Outcome {
  if (status === null) return "pending";
  if (status >= 500) return "server_error";
  if (status >= 400) return "client_error";
  return "created";
}

export function parseOrders(rows: RawOrderRow[]): OrderRecord[] {
  return rows.map((r) => {
    const status = toNum(r.status);
    return {
      traceId: String(r.tid),
      orderId: toNum(r.orderId),
      status,
      durationMs: toNum(r.durationMs),
      payment: r.payment ?? null,
      path: r.path ?? null,
      requestId: r.requestId ?? null,
      start: String(r.start),
      outcome: outcomeFromStatus(status),
      item: null,
      quantity: null,
      total: null,
    };
  });
}

// Raw row from orderBizQuery() — business fields captured on order.attempt
// bizevents, keyed by trace_id.
export interface BizOrderRow {
  trace_id: string;
  item: string | null;
  quantity: number | string | null;
  total: number | string | null;
  paymentStatus: string | null;
  bizOrderId: number | string | null;
}

// Enrich log-reconstructed orders with bizevent business fields, joined on
// orderId. NOTE: the OneAgent bizevent trace_id differs from the app's OTel
// trace_id in the gateway logs, but order.id matches across both sources.
export function mergeBizEvents(orders: OrderRecord[], biz: BizOrderRow[]): OrderRecord[] {
  const byOrderId = new Map<number, BizOrderRow>();
  for (const b of biz) {
    const id = toNum(b.bizOrderId);
    if (id !== null) byOrderId.set(id, b);
  }
  return orders.map((o) => {
    const b = o.orderId !== null ? byOrderId.get(o.orderId) : undefined;
    if (!b) return o;
    return {
      ...o,
      item: b.item ?? o.item,
      quantity: toNum(b.quantity) ?? o.quantity,
      total: toNum(b.total) ?? o.total,
      payment: b.paymentStatus ?? o.payment,
    };
  });
}

export function isFailure(o: OrderRecord): boolean {
  return o.outcome === "client_error" || o.outcome === "server_error";
}

export interface PaymentSummary {
  approved: number;
  declined: number;
  total: number;
  declineRate: number; // percent of decided payments that were declined
}

export function paymentSummary(orders: OrderRecord[]): PaymentSummary {
  let approved = 0;
  let declined = 0;
  for (const o of orders) {
    if (o.payment === "approved") approved += 1;
    else if (o.payment === "declined") declined += 1;
  }
  const total = approved + declined;
  return {
    approved,
    declined,
    total,
    declineRate: total > 0 ? (declined / total) * 100 : 0,
  };
}

// Slowest first; orders with unknown duration sort last.
export function bySlowest(orders: OrderRecord[]): OrderRecord[] {
  return [...orders].sort((a, b) => (b.durationMs ?? -1) - (a.durationMs ?? -1));
}

// Free-text filter across an order's visible fields (needle pre-lowercased).
export function matchesOrderFilter(o: OrderRecord, needle: string): boolean {
  const hay = [
    o.orderId === null ? "" : String(o.orderId),
    o.status === null ? "" : String(o.status),
    o.payment ?? "",
    o.path ?? "",
    o.outcome,
    o.item ?? "",
  ]
    .join(" ")
    .toLowerCase();
  return hay.includes(needle);
}

// p-th percentile of an ascending-sorted array (nearest-rank).
export function percentile(sortedAsc: number[], p: number): number {
  if (sortedAsc.length === 0) return 0;
  const idx = Math.min(sortedAsc.length - 1, Math.floor((p / 100) * sortedAsc.length));
  return sortedAsc[idx];
}

export interface OrderKpiSummary {
  total: number;
  successRate: number; // percent created
  declineRate: number; // percent of decided payments declined
  p95DurationMs: number;
  revenue: number; // sum of order.total
}

export function orderKpis(orders: OrderRecord[]): OrderKpiSummary {
  const total = orders.length;
  const created = orders.filter((o) => o.outcome === "created").length;
  const durations = orders
    .map((o) => o.durationMs)
    .filter((d): d is number => d !== null)
    .sort((a, b) => a - b);
  const revenue = orders.reduce((sum, o) => sum + (o.total ?? 0), 0);
  return {
    total,
    successRate: total > 0 ? (created / total) * 100 : 0,
    declineRate: paymentSummary(orders).declineRate,
    p95DurationMs: percentile(durations, 95),
    revenue,
  };
}
