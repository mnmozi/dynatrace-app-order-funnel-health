// Pure transform for the Service Health view: raw metric totals → per-service
// rates + a health classification.

export type Health = "ok" | "warn" | "critical";

// One row from queries/services.ts (response_time is in microseconds).
export interface ServiceMetricRow {
  svc: string;
  reqTotal: number;
  failTotal: number;
  rtAvgUs: number;
}

export interface ServiceHealth {
  service: string;
  reqPerMin: number;
  failureRate: number; // percent, 0..100
  responseMs: number;
  health: Health;
}

export function healthFromFailureRate(failureRate: number): Health {
  if (failureRate >= 10) return "critical";
  if (failureRate >= 1) return "warn";
  return "ok";
}

export function buildServiceHealth(
  rows: ServiceMetricRow[],
  windowMinutes: number,
): ServiceHealth[] {
  return rows.map((r) => {
    const failureRate = r.reqTotal > 0 ? (r.failTotal / r.reqTotal) * 100 : 0;
    return {
      service: r.svc,
      reqPerMin: windowMinutes > 0 ? r.reqTotal / windowMinutes : 0,
      failureRate,
      responseMs: r.rtAvgUs / 1000,
      health: healthFromFailureRate(failureRate),
    };
  });
}
