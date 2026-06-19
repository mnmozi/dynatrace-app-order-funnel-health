export function stageFailuresQuery(route: string): string {
  const safe = route.replace(/"/g, "");
  return `fetch logs
| filter k8s.container.name == "api-gateway"
| filter loglevel == "WARN"
| filter contains(content, "${safe}")
| sort timestamp desc
| fields timestamp, content
| limit 25`;
}
