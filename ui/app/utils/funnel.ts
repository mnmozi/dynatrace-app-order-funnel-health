export const STAGE_DEFS: { route: string; label: string }[] = [
  { route: "/api/categories", label: "Browse categories" },
  { route: "/api/products", label: "Browse products" },
  { route: "/cart/add", label: "Add to cart" },
  { route: "/orders", label: "Place order" },
  { route: "/payments", label: "Pay" },
];

export interface FunnelRouteRow {
  route: string;
  attempts: number;
  failures: number;
}

export interface FunnelStage {
  key: string;
  label: string;
  order: number;
  attempts: number;
  failures: number;
  successes: number;
  successRate: number;
  dropOffFromPrev: number | null;
}

export function successRate(attempts: number, failures: number): number {
  if (attempts <= 0) return 0;
  return ((attempts - failures) / attempts) * 100;
}

export function buildFunnel(rows: FunnelRouteRow[]): FunnelStage[] {
  const byRoute = new Map(rows.map((r) => [r.route, r]));
  let prevAttempts: number | null = null;
  return STAGE_DEFS.map((def, i) => {
    const row = byRoute.get(def.route) ?? {
      route: def.route,
      attempts: 0,
      failures: 0,
    };
    const successes = Math.max(0, row.attempts - row.failures);
    const stage: FunnelStage = {
      key: def.route,
      label: def.label,
      order: i,
      attempts: row.attempts,
      failures: row.failures,
      successes,
      successRate: successRate(row.attempts, row.failures),
      dropOffFromPrev: prevAttempts === null ? null : prevAttempts - row.attempts,
    };
    prevAttempts = row.attempts;
    return stage;
  });
}

export function overallConversion(stages: FunnelStage[]): number {
  if (stages.length === 0) return 0;
  const first = stages[0];
  const last = stages[stages.length - 1];
  if (first.attempts <= 0) return 0;
  return (last.successes / first.attempts) * 100;
}
