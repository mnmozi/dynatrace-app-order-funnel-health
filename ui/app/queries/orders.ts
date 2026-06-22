// Core data for all four tabs: per-order records reconstructed from the
// structured api-gateway JSON logs, enriched with business fields from
// order.attempt bizevents. Both take a DQL timeframe clause (e.g. `from:now()-1h`).

// One row per order from the gateway logs (orderId, status, duration, payment,
// path, request_id), reconstructed per trace_id.
export function ordersQuery(clause: string): string {
  return `fetch logs, ${clause}
| filter k8s.container.name == "api-gateway" and startsWith(content, "{")
| parse content, "JSON:o"
| fieldsAdd tid = o[trace_id], rid = o[request_id], st = o[status], dur = o[duration_ms], oid = o[orderId], pay = o[paymentStatus], pth = o[path]
| filter isNotNull(tid)
| summarize orderId = max(toLong(oid)), status = max(toLong(st)), durationMs = max(toLong(dur)), payment = max(pay), path = max(pth), requestId = max(rid), start = min(timestamp), by:{tid}
| sort start desc
| limit 200`;
}

// Business fields captured on order.attempt bizevents (item/quantity from the
// request body, total/payment_status/id from the response body), keyed by
// trace_id — merged into the log orders client-side.
export function orderBizQuery(clause: string): string {
  return `fetch bizevents, ${clause}
| filter event.type == "order.attempt"
| fields trace_id, item = \`order.item\`, quantity = \`order.quantity\`, total = \`order.total\`, paymentStatus = \`order.payment_status\`, bizOrderId = \`order.id\`
| limit 500`;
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

// Root-cause reasons mined from ERROR logs across the app services.
export function errorReasonsQuery(clause: string): string {
  return `fetch logs, ${clause}
| filter loglevel == "ERROR" and in(k8s.container.name, {"api-gateway","worker","order-service","payment-service","notification-service"})
| parse content, "JSON:o"
| fieldsAdd reason = coalesce(o[err], o[msg], content)
| summarize cnt = count(), by:{k8s.container.name, reason}
| sort cnt desc
| limit 20`;
}
