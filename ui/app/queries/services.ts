// Service Health: OneAgent-detected service metrics over a fixed recent window.
// Validated live against the tenant.
export const SERVICE_WINDOW_MINUTES = 30;

export function serviceHealthQuery(): string {
  return `timeseries { reqArr = sum(dt.service.request.count), failArr = sum(dt.service.request.failure_count), rtArr = avg(dt.service.request.response_time) }, by:{dt.entity.service}, from:now()-${SERVICE_WINDOW_MINUTES}m
| fieldsAdd svc = entityName(dt.entity.service)
| fieldsAdd reqTotal = arraySum(reqArr), failTotal = arraySum(failArr), rtAvgUs = arrayAvg(rtArr)
| fields svc, reqTotal, failTotal, rtAvgUs
| sort reqTotal desc
| limit 15`;
}
