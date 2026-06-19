# Order Funnel Health — Dynatrace Custom App (Scaffold + Worked Example)

**Date:** 2026-06-19
**Tenant:** `asn8731h.sprint.apps.dynatracelabs.com` (Gen3/Grail, writes enabled)
**Status:** Design approved — ready for implementation plan

## Goal

Stand up a **reusable scaffold for Dynatrace AppEngine custom apps** that the team can
expand on. The scaffold ships with one real, data-backed feature — an **Order Funnel
Health** page — that doubles as the worked example demonstrating every pattern (DQL via
SDK, Strato UI, timeframe wiring, error/empty/loading states, testing) a future feature
would reuse.

The funnel feature is the *example*; the *deliverable* is a clean, extensible foundation.

## Context — why this env, this feature

The tenant monitors an e-commerce SaaS demo on EKS (`saas-demo-eks`, eu-central-1). The
`api-gateway` service (Node.js + OpenTelemetry) is the dominant signal (~169K logs) and
its logs encode the entire checkout funnel as routes. An injected fault makes **every
funnel stage return 404** (each route logs a paired `INFO` "received" + `WARN` "→ 404"
in equal counts → 100% failure, ~0% conversion). This gives the example feature a vivid,
real story without any synthetic data.

Validated funnel (live, last 2h):

| Stage            | Route               | Attempts | Success |
|------------------|---------------------|----------|---------|
| Browse categories| `GET /api/categories` | ~8,900 | 0%      |
| Browse products  | `GET /api/products`   | ~7,000 | 0%      |
| Add to cart      | `POST /cart/add`      | ~7,500 | 0%      |
| Place order      | `POST /orders`        | ~7,100 | 0%      |
| Pay              | `POST /payments`      | ~7,100 | 0%      |

## Architecture

A Dynatrace App Toolkit app, scaffolded as an isolated subfolder of this repo so it does
not entangle with the VPN code:

```
dt-apps/order-funnel-health/
```

- **Stack:** React + TypeScript, **Strato** design system
  (`@dynatrace/strato-components`, `@dynatrace/strato-components-preview`), and
  **`@dynatrace-sdk/client-query`** to run DQL against Grail. No app-owned backend — all
  data is live DQL.
- **Scaffold created via:** `npx dt-app create` (Dynatrace App Toolkit). `dt-app`
  handles OAuth to the sprint tenant; `npm run deploy` publishes to the app launcher.
- **Routing + nav from day one** (Strato `AppShell` + the toolkit's router) so adding a
  feature = add a page + a nav entry.

### Folder structure (scale-oriented)

```
src/app/
  App.tsx              # shell, nav, routes
  pages/
    OrderFunnelPage.tsx # the worked example
    StarterPage.tsx     # empty stub to clone for the next feature
  components/
    QueryState.tsx      # loading / empty / error boundary used by every tile
    FunnelChart.tsx
    StageTable.tsx
  hooks/
    useDqlQuery.ts       # wraps client-query: loading/error/refetch + timeframe
  queries/
    funnel.ts            # named DQL strings, separated from UI
  utils/
    funnel.ts            # route→stage map + funnel math (pure, unit-tested)
```

## Reusable primitives (the actual point of the scaffold)

1. **`useDqlQuery(query, deps)`** — single hook over `@dynatrace-sdk/client-query`.
   Returns `{ data, isLoading, error, refetch }`. Injects the app's global timeframe
   into the query. Every feature calls this; no component talks to the SDK directly.
2. **`<QueryState>`** — wraps a query result and renders standard loading / empty /
   error UI, delegating to children only on success. Standardizes states app-wide.
3. **`queries/` module** — DQL kept as named exported strings, so queries are
   greppable, diffable, and testable independently of React.

## Data model — the funnel query (validated against live tenant)

```dql
fetch logs, from: -2h
| filter k8s.container.name == "api-gateway"
| parse content, "WORD:method ' ' LD:rawroute"
| filter in(method, {"GET","POST"})
| fieldsAdd route = replaceString(rawroute, " → 404", "")
| filter in(route, {"/api/categories","/api/products","/cart/add","/orders","/payments"})
| summarize attempts = countIf(loglevel == "INFO"),
            failures = countIf(loglevel == "WARN"),
            by:{route}
| fieldsAdd successRate = (attempts - failures) * 100.0 / attempts
| sort attempts desc
```

Notes:
- `loglevel == "INFO"` is the request-received line (the attempt); `WARN` is the
  `→ 404` line. Counting both off the same parsed `route` avoids double-counting.
- `from: -2h` is replaced at runtime by the global timeframe via `useDqlQuery`.
- A client-side map in `utils/funnel.ts` orders the five routes into ordered, labeled
  funnel stages (Browse categories → Browse products → Add to cart → Place order → Pay).
- `api-gateway-otel` spans back the per-stage drill-down (jump-to-traces).

## Views & components (v1 scope — deliberately tight)

**Order Funnel page:**
1. **Funnel header** — headline KPI: overall checkout conversion (currently ~0%) +
   total attempts, with red/green health state.
2. **Funnel chart** — horizontal funnel, one bar per stage (width = attempts, color =
   success rate), drop-off between stages annotated.
3. **Stage table** — route, attempts, 404s, success %, failure sparkline over time.
4. **Drill-down panel** — click a stage → recent failing requests + jump-to-traces link
   for that route.
5. **Global timeframe** — Strato timeframe selector wired into the DQL `from:`.

**Starter page:** empty stub wired into routing+nav, with a one-tile placeholder calling
`useDqlQuery` + `<QueryState>` — the canonical thing to clone for the next feature.

Out of scope for v1 (YAGNI): alerting config, multi-cluster, settings/persistence,
auth-gated views.

## Extensibility deliverable

App `README.md` with two 10-line recipes pointing at the funnel page as reference:
- **"How to add a new page"** — clone `StarterPage`, add a route + nav entry.
- **"How to add a new query + tile"** — add a string to `queries/`, call `useDqlQuery`,
  wrap in `<QueryState>`.

This is what makes the artifact a scaffold rather than a one-off.

## Error handling

- Every tile renders through `<QueryState>`: explicit loading, empty ("no traffic for
  this stage"), and error (surface the DQL error message inline) states.
- A stage route with zero data renders as "no traffic", not a broken/zero-width bar.
- Funnel math guards against divide-by-zero when `attempts == 0`.

## Testing

- **Unit tests** (the reusable testing pattern) for the pure helpers in `utils/funnel.ts`:
  route→stage mapping and funnel math (success rate, drop-off, divide-by-zero).
- DQL is validated against the live tenant via the Dynatrace MCP `verify_dql` /
  `execute_dql` before it lands in `queries/` (already done for the core funnel query).
- Component smoke tests for `<QueryState>` (loading/empty/error branches) since every
  future feature depends on it.

## Deployment

- `npm run start` for local dev against the tenant; `npm run deploy` to publish to the
  `asn8731h.sprint` app launcher.
- App lives in `dt-apps/order-funnel-health/` with its own `package.json`, isolated from
  the Go VPN codebase.
```

