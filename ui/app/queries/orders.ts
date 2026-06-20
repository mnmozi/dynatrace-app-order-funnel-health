// Core data for all four tabs: per-order records reconstructed from the
// structured api-gateway JSON logs (one row per request trace). Validated live.

export const ORDER_WINDOW_MINUTES = 60;
export const ERROR_WINDOW_MINUTES = 60;

// One row per order: orderId, HTTP status, duration_ms, paymentStatus, path.
// These fields live across several log lines of the same trace, so we parse the
// JSON and take the non-null value of each per trace_id.
export function ordersQuery(): string {
  return `fetch logs, from:now()-${ORDER_WINDOW_MINUTES}m
| filter k8s.container.name == "api-gateway" and startsWith(content, "{")
| parse content, "JSON:o"
| fieldsAdd tid = o[trace_id], st = o[status], dur = o[duration_ms], oid = o[orderId], pay = o[paymentStatus], pth = o[path]
| filter isNotNull(tid)
| summarize orderId = max(toLong(oid)), status = max(toLong(st)), durationMs = max(toLong(dur)), payment = max(pay), path = max(pth), start = min(timestamp), by:{tid}
| sort start desc
| limit 200`;
}

// The structured lifecycle (received → created → paid → completed) for one order.
export function orderLogsQuery(traceId: string): string {
  const safe = traceId.replace(/[^a-f0-9]/gi, "");
  return `fetch logs, from:now()-3h
| filter k8s.container.name == "api-gateway" and trace_id == "${safe}" and startsWith(content, "{")
| parse content, "JSON:o"
| fieldsAdd event = o[event], msg = o[msg], status = o[status]
| fields timestamp, event, msg, status
| sort timestamp asc
| limit 50`;
}

// Root-cause reasons mined from ERROR logs across the app services.
export function errorReasonsQuery(): string {
  return `fetch logs, from:now()-${ERROR_WINDOW_MINUTES}m
| filter loglevel == "ERROR" and in(k8s.container.name, {"api-gateway","worker","order-service","payment-service","notification-service"})
| parse content, "JSON:o"
| fieldsAdd reason = coalesce(o[err], o[msg], content)
| summarize cnt = count(), by:{k8s.container.name, reason}
| sort cnt desc
| limit 20`;
}
