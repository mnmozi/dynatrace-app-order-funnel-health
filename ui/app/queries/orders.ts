// Core data: per-order records from the api-gateway logs, enriched with
// order.attempt + payment.attempt bizevent fields (joined client-side on
// order.id). All list queries take a DQL timeframe clause (e.g. `from:now()-1h`).

// A tight absolute window (±minutes) around an event's OWN timestamp, so
// per-item drill-downs work regardless of "now" (e.g. against stopped/old data).
// Falls back to now()-3h if the timestamp can't be parsed.
function windowAround(iso: string, minutes = 20): string {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return "from:now()-3h";
  const from = new Date(t - minutes * 60000).toISOString();
  const to = new Date(t + minutes * 60000).toISOString();
  return `from:"${from}", to:"${to}"`;
}

export function ordersQuery(clause: string): string {
  return `fetch logs, ${clause}
| filter k8s.container.name == "api-gateway" and startsWith(content, "{")
| parse content, "JSON:o"
| fieldsAdd tid = o[trace_id], rid = o[request_id], st = o[status], dur = o[duration_ms], oid = o[paymentOrderId], pay = o[paymentStatus], pth = o[path], cart = o[cartId], ic = o[itemCount]
| filter isNotNull(tid)
| filter contains(pth, "/orders") and not contains(pth, "/fulfill") and not contains(pth, "/cancel")
| summarize orderId = max(toLong(oid)), status = max(toLong(st)), durationMs = max(toLong(dur)), payment = max(pay), path = max(pth), requestId = max(rid), itemCount = max(toLong(ic)), cartId = max(cart), start = min(timestamp), by:{tid}
| sort start desc
| limit 200`;
}

// order.attempt business fields (item/quantity/total/payment_status + cart size),
// keyed by order.id. Newest first so the limit covers the recent orders.
export function orderBizQuery(clause: string): string {
  return `fetch bizevents, ${clause}
| filter event.type == "order.attempt" and isNotNull(\`order.id\`)
| sort timestamp desc
| limit 1000
| fields bizOrderId = \`order.id\`, item = \`order.item\`, quantity = \`order.quantity\`, total = \`order.total\`, paymentStatus = \`order.payment_status\`, cartItemCount = \`cart.item_count\``;
}

// payment.attempt record (amount, payment id, authoritative status), keyed by
// the order it belongs to (payment.order_id_req == order.id). Newest first so
// the limit covers the recent orders.
export function paymentBizQuery(clause: string): string {
  return `fetch bizevents, ${clause}
| filter event.type == "payment.attempt" and isNotNull(\`payment.order_id_req\`)
| sort timestamp desc
| limit 1000
| fields orderIdReq = \`payment.order_id_req\`, amount = \`payment.amount\`, paymentId = \`payment.id\`, status = \`payment.status\`, bizTrace = trace_id`;
}

// True-window aggregates (NOT the 200-row table sample): order volume, revenue,
// and declines per time bucket, computed server-side. Reflects the WHOLE window.
export function trendQuery(clause: string, bin: string): string {
  return `fetch bizevents, ${clause}
| filter event.type == "payment.attempt"
| summarize orders = count(), revenue = round(sum(toDouble(\`payment.amount\`)), decimals: 2), declined = countIf(\`payment.status\` == "declined"), by:{ t = bin(timestamp, ${bin}) }
| sort t asc
| limit 300`;
}

// Best-selling items: expand each order's cart.items_json array server-side and
// aggregate quantity + revenue per item across the whole window.
export function topItemsQuery(clause: string): string {
  return `fetch bizevents, ${clause}
| filter event.type == "order.attempt" and isNotNull(\`cart.items_json\`)
| parse \`cart.items_json\`, "JSON_ARRAY:items"
| expand items
| fieldsAdd item = items[item], qty = toLong(items[quantity]), lineTotal = toDouble(items[total])
| filter isNotNull(item)
| summarize qty = sum(qty), revenue = round(sum(lineTotal), decimals: 2), lines = count(), by:{ item }
| sort revenue desc
| limit 25`;
}

// Orders grouped by customer (user_id from the gateway logs): volume, failures,
// failure rate, p95 latency — over the whole window.
export function customersQuery(clause: string): string {
  return `fetch logs, ${clause}
| filter k8s.container.name == "api-gateway" and startsWith(content, "{")
| parse content, "JSON:o"
| fieldsAdd pth = o[path], user = o[user_id], st = toLong(o[status]), dur = toLong(o[duration_ms])
| filter contains(pth, "/orders") and isNotNull(user) and isNotNull(st)
| summarize orders = count(), failed = countIf(st >= 400), p95 = round(percentile(dur, 95)), by:{ user }
| fieldsAdd failureRate = round(failed * 100.0 / orders, decimals: 1)
| sort orders desc
| limit 50`;
}

// Declines bucketed by order value — the demo emits no decline reason, so this
// analyzes declines by the dimension we have (amount): rate + value at risk.
export function declineBandsQuery(clause: string): string {
  return `fetch bizevents, ${clause}
| filter event.type == "payment.attempt"
| fieldsAdd band = if(\`payment.amount\` < 50, "< $50", else: if(\`payment.amount\` < 100, "$50–100", else: if(\`payment.amount\` < 150, "$100–150", else: "$150+")))
| summarize total = count(), declined = countIf(\`payment.status\` == "declined"), declinedValue = round(sum(if(\`payment.status\` == "declined", \`payment.amount\`, else: 0)), decimals: 2), by:{ band }
| fieldsAdd declineRate = round(declined * 100.0 / total, decimals: 2)`;
}

// True-window funnel: order outcomes from the gateway logs (one row per order).
export function flowOutcomesQuery(clause: string): string {
  return `fetch logs, ${clause}
| filter k8s.container.name == "api-gateway" and startsWith(content, "{")
| parse content, "JSON:o"
| fieldsAdd pth = o[path], st = toLong(o[status])
| filter contains(pth, "/orders") and isNotNull(st)
| summarize created = countIf(st == 201), failed4xx = countIf(st >= 400 and st < 500), failed5xx = countIf(st >= 500)`;
}

// True-window payment split (approved vs declined) for the funnel's last stage.
export function flowPaymentsQuery(clause: string): string {
  return `fetch bizevents, ${clause}
| filter event.type == "payment.attempt"
| summarize approved = countIf(\`payment.status\` == "approved"), declined = countIf(\`payment.status\` == "declined")`;
}

// Order ids the app has marked investigated (written back to Grail via the
// ingest-investigation app function). Used to highlight those rows.
export function investigatedQuery(clause: string): string {
  return `fetch bizevents, ${clause}
| filter event.type == "orderxray.order.investigated" and isNotNull(\`order.id\`)
| summarize last = max(timestamp), by:{orderId = \`order.id\`}
| limit 2000`;
}

// Trace list — one row per trace (root spans). Newest first. ordersOnly keeps
// just the order/payment/cart commerce traces (drops health/login/static noise).
export function traceListQuery(clause: string, ordersOnly: boolean): string {
  const orderFilter = ordersOnly
    ? `
| filter contains(lower(\`span.name\`), "order") or contains(lower(\`span.name\`), "payment") or contains(lower(\`span.name\`), "cart") or contains(lower(\`span.name\`), "checkout")`
    : "";
  return `fetch spans, ${clause}
| filter \`request.is_root_span\` == true and isNotNull(\`trace.id\`)${orderFilter}
| fieldsAdd durMs = duration / 1000000.0
| fields start_time, sid = \`span.id\`, traceId = \`trace.id\`, name = \`span.name\`, svc = \`service.name\`, durMs, failed = \`request.is_failed\`
| sort start_time desc
| limit 100`;
}

// All spans of one trace, in a tight window (wide windows on spans get sampled,
// so per-trace lookups must bound the time around the trace).
export function traceSpansQuery(traceId: string, fromIso: string, toIso: string): string {
  const safe = traceId.replace(/[^a-zA-Z0-9]/g, "");
  return `fetch spans, from:"${fromIso}", to:"${toIso}"
| filter toString(\`trace.id\`) == "${safe}"
| fieldsAdd durMs = duration / 1000000.0
| fields start_time, durMs, name = \`span.name\`, svc = \`service.name\`, kind = \`span.kind\`, parent = \`span.parent_id\`, sid = \`span.id\`, failed = \`request.is_failed\`
| sort start_time asc
| limit 300`;
}

// Decline drill-down: the order's gateway lifecycle (by order id), incl. the
// "Payment processed [declined]" line.
export function declineOrderLogsQuery(orderId: number, aroundIso: string): string {
  return `fetch logs, ${windowAround(aroundIso)}
| filter k8s.container.name == "api-gateway" and startsWith(content, "{") and contains(content, "${orderId}")
| parse content, "JSON:o"
| filter toLong(o[paymentOrderId]) == ${orderId}
| fieldsAdd msg = o[msg], pay = o[paymentStatus]
| fields timestamp, msg, pay
| sort timestamp asc
| limit 30`;
}

// 5xx drill-down: the (sparse) gateway log lines for the failed trace.
export function trace5xxLogsQuery(traceId: string, aroundIso: string): string {
  const safe = traceId.replace(/[^a-f0-9]/gi, "");
  return `fetch logs, ${windowAround(aroundIso)}
| filter trace_id == "${safe}" and startsWith(content, "{")
| parse content, "JSON:o"
| fieldsAdd msg = o[msg], st = o[status], svc = k8s.container.name
| fields timestamp, svc, msg, st
| sort timestamp asc
| limit 30`;
}

// Remediation queue — 5xx failures from the gateway logs (no order id exists at
// failure time, so keyed by trace: ref). One row per failed trace.
export function failuresQueueQuery(clause: string): string {
  return `fetch logs, ${clause}
| filter k8s.container.name == "api-gateway" and startsWith(content, "{")
| parse content, "JSON:o"
| fieldsAdd st = toLong(o[status]), pth = o[path], tid = o[trace_id], usr = o[user_id]
| filter contains(pth, "/orders") and st >= 500 and isNotNull(tid)
| summarize failureTime = min(timestamp), user = takeFirst(usr), by:{ tid }
| fieldsAdd refId = concat("trace:", tid), reason = "failed_5xx"
| sort failureTime desc
| limit 200`;
}

// Remediation queue — declined payments from bizevents (keyed by order: ref).
export function declinesQueueQuery(clause: string): string {
  return `fetch bizevents, ${clause}
| filter event.type == "payment.attempt" and \`payment.status\` == "declined" and isNotNull(\`payment.order_id_req\`)
| summarize failureTime = min(timestamp), value = takeMax(toDouble(\`payment.amount\`)), by:{ orderId = toLong(\`payment.order_id_req\`) }
| fieldsAdd refId = concat("order:", toString(orderId)), reason = "declined"
| sort failureTime desc
| limit 200`;
}

// Latest remediation event per ref.id (sort desc + takeFirst = the latest row).
export function remediationEventsQuery(clause: string): string {
  return `fetch bizevents, ${clause}
| filter event.type == "orderxray.order.remediation" and isNotNull(\`ref.id\`)
| sort timestamp desc
| summarize status = takeFirst(\`remediation.status\`), owner = takeFirst(\`remediation.owner\`), outcome = takeFirst(\`remediation.outcome\`), reason = takeFirst(\`remediation.reason\`), lastAt = takeFirst(timestamp), by:{ refId = \`ref.id\` }
| limit 1000`;
}

// Cart line items (cart.items_json) for a given cart id — parsed client-side.
export function cartItemsQuery(cartId: string, aroundIso: string): string {
  const safe = cartId.replace(/[^a-zA-Z0-9_-]/g, "");
  return `fetch bizevents, ${windowAround(aroundIso)}
| filter event.type == "order.attempt" and \`cart.id\` == "${safe}" and isNotNull(\`cart.items_json\`)
| fields itemsJson = \`cart.items_json\`
| limit 1`;
}

// The structured lifecycle (received → created → paid → completed) for one order.
export function orderLogsQuery(traceId: string, aroundIso: string): string {
  const safe = traceId.replace(/[^a-f0-9]/gi, "");
  return `fetch logs, ${windowAround(aroundIso)}
| filter k8s.container.name == "api-gateway" and trace_id == "${safe}" and startsWith(content, "{")
| parse content, "JSON:o"
| fieldsAdd event = o[event], msg = o[msg], status = o[status]
| fields timestamp, event, msg, status
| sort timestamp asc
| limit 50`;
}

// Audit feed of every order the team marked investigated or wrote a remediation
// comment on. Fixed 30-day window (independent of the timeframe picker) so all
// annotations always show, regardless of how stale the order data is.
export function annotationsQuery(): string {
  return `fetch bizevents, from:now()-30d
| filter event.type == "orderxray.order.investigated" or event.type == "orderxray.order.remediation"
| fieldsAdd kind = if(event.type == "orderxray.order.investigated", "investigated", else: \`remediation.status\`)
| fields timestamp, eid = event.id, kind, orderId = \`order.id\`, refId = \`ref.id\`, owner = \`remediation.owner\`, note = \`remediation.note\`, outcome = \`remediation.outcome\`
| sort timestamp desc
| limit 200`;
}

// The full annotation timeline for one order (or trace ref) — every investigate
// + remediation action on it, oldest first. Powers the Marked-page detail panel.
export function orderActivityQuery(orderId: number | null, refId: string | null): string {
  const key =
    orderId !== null
      ? `\`order.id\` == ${orderId}`
      : `\`ref.id\` == "${(refId ?? "").replace(/[^a-zA-Z0-9:_-]/g, "")}"`;
  return `fetch bizevents, from:now()-30d
| filter (event.type == "orderxray.order.investigated" or event.type == "orderxray.order.remediation") and ${key}
| fieldsAdd kind = if(event.type == "orderxray.order.investigated", "investigated", else: \`remediation.status\`)
| fields timestamp, kind, owner = \`remediation.owner\`, note = \`remediation.note\`, outcome = \`remediation.outcome\`, value = \`order.value\`
| sort timestamp asc
| limit 50`;
}

// Reconstruct one order's gateway record by id (for the Marked-page detail
// buttons). Wide-ish window because a mark can be made well after the order.
// Returns its real timestamp + cartId so the items lookup can window tightly.
export function orderByIdQuery(orderId: number): string {
  return `fetch logs, from:now()-7d
| filter k8s.container.name == "api-gateway" and startsWith(content, "{") and contains(content, "${orderId}")
| parse content, "JSON:o"
| fieldsAdd oid = toLong(o[paymentOrderId])
| filter oid == ${orderId}
| summarize start = min(timestamp), status = max(toLong(o[status])), payment = max(o[paymentStatus]), itemCount = max(toLong(o[itemCount])), cartId = max(o[cartId]), durationMs = max(toLong(o[duration_ms])), user = max(o[user_id]), by:{ oid }
| limit 1`;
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
