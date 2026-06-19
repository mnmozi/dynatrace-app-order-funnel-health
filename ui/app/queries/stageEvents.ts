// Recent individual order.attempt events for a given funnel stage, for the
// drill-down panel. The status filter mirrors the slices in queries/funnel.ts.
const STATUS_FILTER: Record<string, string> = {
  created: "toLong(http.status_code) == 201",
  failed_4xx: "toLong(http.status_code) >= 400 and toLong(http.status_code) < 500",
  failed_5xx: "toLong(http.status_code) >= 500",
};

export function stageEventsQuery(stageKey: string): string {
  const status = STATUS_FILTER[stageKey];
  const statusLine = status ? `\n| filter ${status}` : "";
  return `fetch bizevents
| filter timestamp > now()-1h
| filter event.type == "order.attempt"${statusLine}
| fields timestamp, http.status_code
| sort timestamp desc
| limit 25`;
}
