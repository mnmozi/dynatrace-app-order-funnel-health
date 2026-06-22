// Core data for all four tabs: per-order records reconstructed from the
// structured api-gateway JSON logs (one row per request trace). Validated live.
// The list/error queries take a `from` DQL expression (e.g. "now()-1h") from the
// Timeframe selector and embed it in the query's `from:` clause.

// One row per order: orderId, HTTP status, duration_ms, paymentStatus, path,
// and request_id (the key that links to order-service logs). These fields live
// across several log lines of the same trace, so we take the non-null value of
// each per trace_id.
export function ordersQuery(fromExpr: string): string {
  return `fetch logs, from:${fromExpr}
| filter k8s.container.name == "api-gateway" and startsWith(content, "{")
| parse content, "JSON:o"
| fieldsAdd tid = o[trace_id], rid = o[request_id], st = o[status], dur = o[duration_ms], oid = o[orderId], pay = o[paymentStatus], pth = o[path]
| filter isNotNull(tid)
| summarize orderId = max(toLong(oid)), status = max(toLong(st)), durationMs = max(toLong(dur)), payment = max(pay), path = max(pth), requestId = max(rid), start = min(timestamp), by:{tid}
| sort start desc
| limit 200`;
}

// The structured lifecycle (received → created → paid → completed) for one order.
// Explicit 3h lookback so a selected order's logs are always found.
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

// Order-service detail for one request_id — joins the gateway order to the
// service that saw the body. For 422s this carries the attempted SKU.
export function orderItemsQuery(requestId: string): string {
  const safe = requestId.replace(/[^a-zA-Z0-9-]/g, "");
  return `fetch logs, from:now()-3h
| filter k8s.container.name == "order-service" and contains(content, "${safe}")
| parse content, "JSON:o"
| fieldsAdd rid = o[request_id], sku = o[body][sku], orderId = o[msg][order_id], event = o[event]
| filter rid == "${safe}"
| fields timestamp, event, sku, orderId
| sort timestamp asc
| limit 10`;
}

// Root-cause reasons mined from ERROR logs across the app services.
export function errorReasonsQuery(fromExpr: string): string {
  return `fetch logs, from:${fromExpr}
| filter loglevel == "ERROR" and in(k8s.container.name, {"api-gateway","worker","order-service","payment-service","notification-service"})
| parse content, "JSON:o"
| fieldsAdd reason = coalesce(o[err], o[msg], content)
| summarize cnt = count(), by:{k8s.container.name, reason}
| sort cnt desc
| limit 20`;
}
