// SLOs view: SLIs computed directly from Grail (self-contained — no SLO object
// read scope required). Both validated live.
export const SLO_WINDOW_HOURS = 1;
export const SUCCESS_TARGET_PCT = 99;
export const LATENCY_TARGET_MS = 500;

// Order success rate SLI: 201s over all order.attempt events.
export function orderSuccessSliQuery(): string {
  return `fetch bizevents
| filter timestamp > now()-${SLO_WINDOW_HOURS}h and event.type == "order.attempt"
| summarize total = count(), good = countIf(toLong(http.status_code) == 201)`;
}

// Order latency SLI: order-service request response time p95 (microseconds → ms).
export function orderLatencySliQuery(): string {
  return `timeseries p95 = percentile(dt.service.request.response_time, 95), by:{dt.entity.service}, from:now()-${SLO_WINDOW_HOURS}h
| fieldsAdd svc = entityName(dt.entity.service)
| filter contains(svc, "order-service")
| fieldsAdd p95ms = arrayAvg(p95) / 1000
| fields svc, p95ms`;
}
