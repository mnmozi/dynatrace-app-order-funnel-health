import { toNum } from "./orders";

export type RemediationStatus = "new" | "acked" | "resolved";
export type RemediationReason = "failed_5xx" | "declined";
export type RemediationOutcome = "resolved" | "refunded" | "escalated" | "wontfix";

export interface SlaTarget {
  pct: number;
  windowMin: number;
}

// Raw row from failuresQueueQuery().
export interface FailureRow {
  refId: string;
  tid: string;
  user: string | null;
  failureTime: string;
  reason: string;
}

// Raw row from declinesQueueQuery().
export interface DeclineRow {
  refId: string;
  orderId: number | string;
  value: number | string | null;
  failureTime: string;
  reason: string;
}

// Raw row from remediationEventsQuery() — already the latest event per ref.id.
export interface RemediationEventRow {
  refId: string;
  status: string;
  owner: string | null;
  outcome: string | null;
  reason: string | null;
  lastAt: string;
}

export interface QueueItem {
  refId: string;
  reason: RemediationReason;
  orderId: number | null;
  traceId: string;
  value: number | null;
  customer: string | null;
  failureTime: string;
  status: RemediationStatus;
  owner: string | null;
  outcome: RemediationOutcome | null;
  resolvedAt: string | null;
}

export interface RemediationState {
  status: "acked" | "resolved";
  owner: string | null;
  outcome: RemediationOutcome | null;
  lastAt: string;
  resolvedAt: string | null;
}

export interface RemediationKpis {
  slaPct: number;
  slaMet: boolean;
  resolvedCount: number;
  backlogOpen: number;
  oldestAgeMs: number;
  recoveredValue: number;
  atRiskValue: number;
}

export function parseQueue(failures: FailureRow[], declines: DeclineRow[]): QueueItem[] {
  const fromFail = failures.map<QueueItem>((r) => ({
    refId: String(r.refId),
    reason: "failed_5xx",
    orderId: null,
    traceId: String(r.tid),
    value: null,
    customer: r.user ?? null,
    failureTime: String(r.failureTime),
    status: "new",
    owner: null,
    outcome: null,
    resolvedAt: null,
  }));
  const fromDecline = declines.map<QueueItem>((r) => ({
    refId: String(r.refId),
    reason: "declined",
    orderId: toNum(r.orderId),
    traceId: "",
    value: toNum(r.value),
    customer: null,
    failureTime: String(r.failureTime),
    status: "new",
    owner: null,
    outcome: null,
    resolvedAt: null,
  }));
  return [...fromFail, ...fromDecline];
}

export function stateByRef(rows: RemediationEventRow[]): Map<string, RemediationState> {
  const m = new Map<string, RemediationState>();
  for (const r of rows) {
    const status: "acked" | "resolved" = r.status === "resolved" ? "resolved" : "acked";
    m.set(String(r.refId), {
      status,
      owner: r.owner ?? null,
      outcome: (r.outcome as RemediationOutcome | null) ?? null,
      lastAt: String(r.lastAt),
      resolvedAt: status === "resolved" ? String(r.lastAt) : null,
    });
  }
  return m;
}

export function mergeRemediation(
  items: QueueItem[],
  state: Map<string, RemediationState>,
): QueueItem[] {
  return items.map((it) => {
    const s = state.get(it.refId);
    if (!s) return it;
    return { ...it, status: s.status, owner: s.owner, outcome: s.outcome, resolvedAt: s.resolvedAt };
  });
}

export function resolveTimeMs(it: QueueItem): number | null {
  if (it.status !== "resolved" || !it.resolvedAt) return null;
  const start = Date.parse(it.failureTime);
  const end = Date.parse(it.resolvedAt);
  if (Number.isNaN(start) || Number.isNaN(end)) return null;
  return Math.max(0, end - start);
}

export function remediationKpis(
  items: QueueItem[],
  target: SlaTarget,
  nowMs: number,
): RemediationKpis {
  const resolved = items.filter((i) => i.status === "resolved");
  const open = items.filter((i) => i.status !== "resolved");
  const windowMs = target.windowMin * 60_000;
  const within = resolved.filter((i) => {
    const rt = resolveTimeMs(i);
    return rt !== null && rt <= windowMs;
  }).length;
  const slaPct = resolved.length > 0 ? (within / resolved.length) * 100 : 100;
  const oldestAgeMs = open.reduce((mx, i) => {
    const age = nowMs - Date.parse(i.failureTime);
    return Number.isNaN(age) ? mx : Math.max(mx, age);
  }, 0);
  const recoveredValue = resolved
    .filter((i) => i.outcome === "resolved" || i.outcome === "refunded")
    .reduce((s, i) => s + (i.value ?? 0), 0);
  const atRiskValue = items.reduce((s, i) => s + (i.value ?? 0), 0);
  return {
    slaPct,
    slaMet: slaPct >= target.pct,
    resolvedCount: resolved.length,
    backlogOpen: open.length,
    oldestAgeMs,
    recoveredValue,
    atRiskValue,
  };
}
