// Business KPIs: checkout trends over the recent window. Validated live.
export const KPI_WINDOW_HOURS = 3;
export const KPI_INTERVAL = "15m";

// Order attempts over time, split into created (201) and failed (>=400).
export function orderTrendQuery(): string {
  return `fetch bizevents
| filter timestamp > now()-${KPI_WINDOW_HOURS}h and event.type == "order.attempt"
| makeTimeseries attempted = count(), created = countIf(toLong(http.status_code) == 201), failed = countIf(toLong(http.status_code) >= 400), interval: ${KPI_INTERVAL}`;
}

// Event-type / category volume over the window.
export function eventMixQuery(): string {
  return `fetch bizevents
| filter timestamp > now()-${KPI_WINDOW_HOURS}h
| summarize cnt = count(), by:{event.type, event.category}
| sort cnt desc`;
}
