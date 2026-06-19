// Pure SLO math for the SLOs view.

export interface SuccessSlo {
  attainment: number; // percent
  met: boolean;
  budgetRemainingPct: number; // 0..100, fraction of the error budget still available
}

// ratio SLO: good/total vs a percentage target (higher is better).
export function successRateSlo(
  good: number,
  total: number,
  targetPct: number,
): SuccessSlo {
  const attainment = total > 0 ? (good / total) * 100 : 0;
  const met = total > 0 && attainment >= targetPct;
  const allowedBad = 100 - targetPct; // e.g. 1% budget for a 99% target
  const actualBad = 100 - attainment;
  let budgetRemainingPct: number;
  if (allowedBad <= 0) {
    budgetRemainingPct = actualBad <= 0 ? 100 : 0;
  } else {
    budgetRemainingPct = Math.max(0, Math.min(100, (1 - actualBad / allowedBad) * 100));
  }
  return { attainment, met, budgetRemainingPct };
}

export interface LatencySlo {
  p95Ms: number;
  met: boolean;
}

// threshold SLO: p95 vs a millisecond target (lower is better).
export function latencySlo(p95Ms: number, targetMs: number): LatencySlo {
  return { p95Ms, met: p95Ms <= targetMs };
}
