import { functions } from "@dynatrace-sdk/app-utils";
import type { QueueItem, RemediationOutcome } from "./utils/remediation";

// Frontend wrappers for the `signal` app function — the write side of the
// remaining Grail signal types (logs, metrics, Davis events). Bizevents have
// their own dedicated functions (ingest-investigation / remediate).

async function callSignal(payload: unknown): Promise<void> {
  const res = await functions.call("signal", { data: payload });
  const result = (await res.json()) as {
    ok?: boolean;
    status?: number;
    kind?: string;
    detail?: string;
  };
  if (!result?.ok) {
    throw new Error(
      result?.detail ?? `${result?.kind ?? "signal"} write failed (HTTP ${result?.status ?? res.status})`,
    );
  }
}

// Metric dimension values: line protocol dislikes spaces/commas — sanitize.
const dim = (v: string | null | undefined): string =>
  (v ?? "unknown").replace(/[^a-zA-Z0-9_.-]/g, "_") || "unknown";

// Audit LOG line + KPI METRICS for one remediation action. Fire-and-forget
// companions to the bizevent write (best-effort; caller decides error UX).
export async function writeActionSignals(
  item: QueueItem,
  status: "acked" | "resolved",
  outcome: RemediationOutcome | null,
  owner: string,
  note: string | null,
): Promise<void> {
  const logFields: Record<string, unknown> = {
    content: `orderxray audit: ${item.refId} ${status}${outcome ? ` (${outcome})` : ""} by ${owner}${note ? ` — ${note}` : ""}`,
    "log.source": "order-xray-app",
    severity: "info",
    "orderxray.action": status,
    "orderxray.owner": owner,
    "ref.id": item.refId,
    "orderxray.reason": item.reason,
  };
  if (outcome) logFields["orderxray.outcome"] = outcome;
  if (item.orderId !== null) logFields["order.id"] = String(item.orderId);

  const lines = [
    `orderxray.remediation.actions,action=${dim(status)},outcome=${dim(outcome)},reason=${dim(item.reason)},owner=${dim(owner)} 1`,
  ];
  if (
    status === "resolved" &&
    (outcome === "resolved" || outcome === "refunded") &&
    item.value !== null
  ) {
    lines.push(
      `orderxray.remediation.recovered_revenue,outcome=${dim(outcome)},owner=${dim(owner)} ${item.value}`,
    );
  }

  await callSignal({ kind: "log", fields: logFields });
  await callSignal({ kind: "metric", lines });
}

// Raise a Davis CUSTOM_ALERT for an order — shows up in the Problems app.
export async function escalateToDavis(
  item: QueueItem,
  owner: string,
  note: string | null,
): Promise<void> {
  const properties: Record<string, string> = {
    "ref.id": item.refId,
    reason: item.reason,
    "escalated.by": owner,
    source: "order-xray-app",
  };
  if (item.orderId !== null) properties["order.id"] = String(item.orderId);
  if (item.value !== null) properties["order.value"] = item.value.toFixed(2);
  if (note) properties.note = note;

  await callSignal({
    kind: "event",
    eventType: "CUSTOM_ALERT",
    title: `Order ${item.orderId !== null ? `#${item.orderId}` : item.refId} escalated from Order X-Ray`,
    properties,
  });
}
