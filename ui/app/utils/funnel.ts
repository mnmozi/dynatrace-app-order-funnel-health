// The app monitors a single endpoint — POST /api/orders — via business events
// (event.type == "order.attempt"). A meaningful funnel is built by slicing that
// one event stream by HTTP status code, not by path.

export type StageKind = "attempted" | "success" | "fail";

// One row returned by the funnel DQL (see queries/funnel.ts).
export interface OrderFunnelRow {
  attempted: number;
  created: number;
  failed_4xx: number;
  failed_5xx: number;
}

export interface FunnelStage {
  key: string; // "attempted" | "created" | "failed_4xx" | "failed_5xx"
  label: string;
  count: number;
  pctOfAttempted: number; // 0..100
  kind: StageKind;
}

export const STAGE_DEFS: { key: keyof OrderFunnelRow; label: string; kind: StageKind }[] = [
  { key: "attempted", label: "Order attempted", kind: "attempted" },
  { key: "created", label: "Order created (201)", kind: "success" },
  { key: "failed_4xx", label: "Order failed (4xx)", kind: "fail" },
  { key: "failed_5xx", label: "Order failed (5xx)", kind: "fail" },
];

export const EMPTY_FUNNEL_ROW: OrderFunnelRow = {
  attempted: 0,
  created: 0,
  failed_4xx: 0,
  failed_5xx: 0,
};

export function pctOfAttempted(count: number, attempted: number): number {
  if (attempted <= 0) return 0;
  return (count / attempted) * 100;
}

export function buildFunnel(row: OrderFunnelRow): FunnelStage[] {
  return STAGE_DEFS.map((def) => {
    const count = row[def.key];
    return {
      key: def.key,
      label: def.label,
      kind: def.kind,
      count,
      pctOfAttempted: pctOfAttempted(count, row.attempted),
    };
  });
}

// Headline conversion: orders created (201) over orders attempted.
export function conversionRate(row: OrderFunnelRow): number {
  return pctOfAttempted(row.created, row.attempted);
}
