// Core data: per-order records from the api-gateway logs, enriched with
// order.attempt + payment.attempt bizevent fields (joined client-side on
// order.id). All list queries take a DQL timeframe clause (e.g. `from:now()-1h`).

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
| fields orderIdReq = \`payment.order_id_req\`, amount = \`payment.amount\`, paymentId = \`payment.id\`, status = \`payment.status\``;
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

// Order ids the app has marked investigated (written back to Grail via the
// ingest-investigation app function). Used to highlight those rows.
export function investigatedQuery(clause: string): string {
  return `fetch bizevents, ${clause}
| filter event.type == "orderxray.order.investigated" and isNotNull(\`order.id\`)
| summarize last = max(timestamp), by:{orderId = \`order.id\`}
| limit 2000`;
}

// Cart line items (cart.items_json) for a given cart id — parsed client-side.
export function cartItemsQuery(cartId: string): string {
  const safe = cartId.replace(/[^a-zA-Z0-9_-]/g, "");
  return `fetch bizevents, from:now()-3h
| filter event.type == "order.attempt" and \`cart.id\` == "${safe}" and isNotNull(\`cart.items_json\`)
| fields itemsJson = \`cart.items_json\`
| limit 1`;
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
export function errorReasonsQuery(clause: string): string {
  return `fetch logs, ${clause}
| filter loglevel == "ERROR" and in(k8s.container.name, {"api-gateway","worker","order-service","payment-service","notification-service"})
| parse content, "JSON:o"
| fieldsAdd reason = coalesce(o[err], o[msg], content)
| summarize cnt = count(), by:{k8s.container.name, reason}
| sort cnt desc
| limit 20`;
}
