// Validated against the live tenant. The app monitors a single endpoint
// (POST /api/orders) via business events; the funnel is sliced by HTTP status
// code on event.type == "order.attempt".
export function funnelQuery(): string {
  return `fetch bizevents
| filter timestamp > now()-1h
| filter event.type == "order.attempt"
| summarize
    attempted = count(),
    created   = countIf(toLong(http.status_code) == 201),
    failed_4xx= countIf(toLong(http.status_code) >= 400 and toLong(http.status_code) < 500),
    failed_5xx= countIf(toLong(http.status_code) >= 500)`;
}
