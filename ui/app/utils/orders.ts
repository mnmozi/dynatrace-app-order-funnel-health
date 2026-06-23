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
  itemCount?: number | string | null;
  cartId?: string | null;
  start: string;
}

export interface OrderRecord {
  traceId: string;
  orderId: number | null;
  status: number | null;
  durationMs: number | null;
  payment: string | null; // "approved" | "declined" | null
  path: string | null;
  requestId: string | null;
  start: string;
  outcome: Outcome;
  // Business fields merged from order.attempt / payment.attempt bizevents.
  item: string | null;
  quantity: number | null;
  total: number | null;
  cartItemCount: number | null;
  cartId: string | null;
  paymentId: number | null;
  paymentAmount: number | null;
  bizTraceId: string | null; // OneAgent trace id from payment.attempt → links to spans
  // True if the app has written an orderxray.order.investigated event for it.
  investigated: boolean;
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
      cartItemCount: toNum(r.itemCount),
      cartId: r.cartId ?? null,
      paymentId: null,
      paymentAmount: null,
      bizTraceId: null,
      investigated: false,
    };
  });
}

// Raw row from orderBizQuery() — order.attempt business fields, keyed by order.id.
export interface BizOrderRow {
  item: string | null;
  quantity: number | string | null;
  total: number | string | null;
  paymentStatus: string | null;
  cartItemCount: number | string | null;
  bizOrderId: number | string | null;
}

// Raw row from paymentBizQuery() — payment.attempt record, keyed by order id.
export interface PaymentRow {
  orderIdReq: number | string | null;
  amount: number | string | null;
  paymentId: number | string | null;
  status: string | null;
  bizTrace?: string | null;
}

// Enrich orders with order.attempt fields, joined on order.id. NOTE: the OneAgent
// bizevent trace_id differs from the app's OTel trace_id in the logs, but
// order.id matches across both sources.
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
      cartItemCount: toNum(b.cartItemCount) ?? o.cartItemCount,
    };
  });
}

// Enrich orders with the payment.attempt record, joined on order id.
export function mergePayments(orders: OrderRecord[], payments: PaymentRow[]): OrderRecord[] {
  const byOrderId = new Map<number, PaymentRow>();
  for (const p of payments) {
    const id = toNum(p.orderIdReq);
    if (id !== null) byOrderId.set(id, p);
  }
  return orders.map((o) => {
    const p = o.orderId !== null ? byOrderId.get(o.orderId) : undefined;
    if (!p) return o;
    return {
      ...o,
      paymentId: toNum(p.paymentId) ?? o.paymentId,
      paymentAmount: toNum(p.amount) ?? o.paymentAmount,
      total: o.total ?? toNum(p.amount),
      payment: p.status ?? o.payment,
      bizTraceId: (p.bizTrace ? String(p.bizTrace) : null) ?? o.bizTraceId,
    };
  });
}

// Raw row from investigatedQuery() — one per investigated order id.
export interface InvestigatedRow {
  orderId: number | string | null;
  last?: string | null;
}

// Build the set of investigated order ids (read back from Grail).
export function investigatedIdSet(rows: InvestigatedRow[]): Set<number> {
  const ids = new Set<number>();
  for (const r of rows) {
    const id = toNum(r.orderId);
    if (id !== null) ids.add(id);
  }
  return ids;
}

// Flag each order whose id is in the investigated set.
export function markInvestigated(orders: OrderRecord[], ids: Set<number>): OrderRecord[] {
  if (ids.size === 0) return orders;
  return orders.map((o) =>
    o.orderId !== null && ids.has(o.orderId) ? { ...o, investigated: true } : o,
  );
}

export function isFailure(o: OrderRecord): boolean {
  return o.outcome === "client_error" || o.outcome === "server_error";
}

export interface PaymentSummary {
  approved: number;
  declined: number;
  total: number;
  declineRate: number;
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

export function bySlowest(orders: OrderRecord[]): OrderRecord[] {
  return [...orders].sort((a, b) => (b.durationMs ?? -1) - (a.durationMs ?? -1));
}

export function matchesOrderFilter(o: OrderRecord, needle: string): boolean {
  const hay = [
    o.orderId === null ? "" : String(o.orderId),
    o.status === null ? "" : String(o.status),
    o.payment ?? "",
    o.path ?? "",
    o.outcome,
    o.item ?? "",
    o.investigated ? "investigated" : "",
  ]
    .join(" ")
    .toLowerCase();
  return hay.includes(needle);
}

export function percentile(sortedAsc: number[], p: number): number {
  if (sortedAsc.length === 0) return 0;
  const idx = Math.min(sortedAsc.length - 1, Math.floor((p / 100) * sortedAsc.length));
  return sortedAsc[idx];
}

export interface OrderKpiSummary {
  total: number;
  successRate: number;
  declineRate: number;
  p95DurationMs: number;
  revenue: number;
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
