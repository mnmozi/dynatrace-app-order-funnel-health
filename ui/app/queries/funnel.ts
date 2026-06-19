export function funnelQuery(): string {
  return `fetch logs
| filter k8s.container.name == "api-gateway"
| parse content, "WORD:method ' ' LD:rawroute"
| filter in(method, {"GET","POST"})
| fieldsAdd route = replaceString(rawroute, " → 404", "")
| filter in(route, {"/api/categories","/api/products","/cart/add","/orders","/payments"})
| summarize attempts = countIf(loglevel == "INFO"), failures = countIf(loglevel == "WARN"), by:{route}
| fieldsAdd successRate = (attempts - failures) * 100.0 / attempts
| sort attempts desc`;
}
