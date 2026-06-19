// Incidents view data. All three validated live against the tenant.

// Active Davis problems. entityName() won't resolve the affected ids here, so
// names are resolved by merging with serviceNamesQuery() in utils/incidents.ts.
export function activeProblemsQuery(): string {
  return `fetch dt.davis.problems
| filter event.status == "ACTIVE"
| fields display_id, event.name, event.category, affected_entity_ids, event.start
| sort event.start desc
| limit 25`;
}

// Service id -> name map for resolving affected entities.
export function serviceNamesQuery(): string {
  return `fetch dt.entity.service | fields id, name = entity.name | limit 200`;
}

export const ERROR_FEED_WINDOW_MINUTES = 30;

// Recent ERROR-level container logs, grouped by container with a sample line.
export function errorFeedQuery(): string {
  return `fetch logs
| filter timestamp > now()-${ERROR_FEED_WINDOW_MINUTES}m and loglevel == "ERROR"
| summarize cnt = count(), sample = takeAny(content), by:{k8s.container.name}
| sort cnt desc
| limit 15`;
}
