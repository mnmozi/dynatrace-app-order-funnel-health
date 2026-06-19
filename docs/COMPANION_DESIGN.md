# SaaS Demo Companion — Design

**Date:** 2026-06-20
**Repo:** `~/mycode/personal/dynatrace-apps/order-funnel-health` (standalone, deployed to `asn8731h.sprint`)
**Status:** Approved — proceed to implementation plan

## Goal

Grow the existing single-view Order Funnel app into a **multi-view SaaS Demo Companion**:
a custom Dynatrace app that gives an at-a-glance operational + business picture of the
`saas-demo-eks` / `apps` namespace. Every view is built on the existing scaffold
primitives (`useDqlQuery`, `<QueryState>`, named DQL in `queries/`, pure unit-tested
transforms in `utils/`).

## Architecture

- **Rename** the app to `SaaS Demo Companion` (keep app id `my.order.funnel.health` to
  preserve the install; bump version per deploy).
- **Nav** (`AppHeader`) with 5 routes:
  1. `/` — **Order Funnel** (already built; stays the home view)
  2. `/services` — **Service Health**
  3. `/incidents` — **Incidents**
  4. `/kpis` — **Business KPIs**
  5. `/slos` — **SLOs**
- **Scopes** (`app.config.json`): `storage:bizevents:read`, `storage:logs:read`,
  `storage:metrics:read`, `storage:events:read`, `storage:buckets:read`,
  `slo:slos:read`.
- **Shared additions:** a small reusable `<TimeseriesLineChart>` / bar component (Strato
  `TimeseriesChart`), a `<HealthBadge>` (Strato `HealthIndicator`/`Chip`), and a
  `formatNumber`/`formatMs` util. Each view: a page + 1–3 named DQL queries + a pure
  transform in `utils/` (unit-tested) + render through `<QueryState>`.
- **Build order:** Service Health → Incidents → Business KPIs → SLOs, deploying after
  each (version bump each deploy; checksum conflict otherwise).

## Views

### 1. Order Funnel (existing — unchanged)
Single endpoint `POST /api/orders` via `order.attempt` bizevents, sliced by status code
(201 / 4xx / 5xx). No change beyond joining the new nav.

### 2. Service Health (`/services`)
Per-service operational table for the `apps` services. One row per service with
req/min, failure %, response-time p95, and a health badge; a sparkline per row.

- **Source:** `timeseries` on OneAgent service metrics by `dt.entity.service`:
  - `dt.service.request.count` (req rate) — **validated**
  - `dt.service.request.failure_count` (failure %)
  - `dt.service.response.time` (p95) — exact metric keys confirmed at build time via
    `list_metrics`; fall back to span aggregation if a key is unavailable.
- **Transform (`utils/services.ts`):** combine the three series per service into
  `{ service, reqPerMin, failureRate, p95Ms, health }`; `health` = ok/warn/critical
  thresholds on failure rate.
- **Filter to namespace:** restrict to services in `apps` (by entity relationship or by
  the known service id set).

### 3. Incidents (`/incidents`)
"What's on fire" — two stacked panels.

- **Open problems:** Davis problems via the Problems API / `fetch events` —
  title, affected entity, severity, status, duration. The currently-OPEN
  failure-rate problem on `api-gateway-otel` renders red. **Validated:** 22 problems,
  1 open.
- **Recent errors:** `fetch logs | filter loglevel == "ERROR"` over the last 30m,
  grouped by `k8s.container.name` with counts and the latest few lines.
  **Validated:** api-gateway 772, worker 706, notification-service 25 in 1h.
- **Transform (`utils/incidents.ts`):** problem duration formatting, severity →
  badge kind; error-group sorting.

### 4. Business KPIs (`/kpis`)
Checkout trends over the selected timeframe (binned).

- **Order conversion % over time:** per time bin, `created (201) / attempted` on
  `order.attempt`.
- **Attempt volume by outcome:** stacked 201 / 4xx / 5xx over time.
- **Event mix:** `order.attempt` / `payment.attempt` / `cart.add` counts by
  `event.category` (browse vs checkout). **Validated:** all three event types present.
- **Source:** `bizevents` with binned `summarize` / `makeTimeseries`.
- **Note:** payment approved-vs-declined is NOT a bizevent field (only
  `http.status_code`); KPIs are status/volume/conversion trends, not approval outcome.
- **Transform (`utils/kpis.ts`):** bin rows → series; conversion per bin with
  divide-by-zero guard.

### 5. SLOs (`/slos`)
Two SLOs with current attainment + error-budget burn.

- **Order success rate:** `count(201) / count(total)` on `order.attempt`, target **99%**.
- **Order latency p95:** order path p95 **< 500 ms**.
- **Creation (one-time, not app code):** create the two SLO objects via the MCP/SLO API
  during the build (DQL-based SLI). Record their ids.
- **App reads:** the view lists the SLOs with attainment %, target, status badge, and
  error-budget remaining, via the SLO API / `evaluate_slo`. If SLO read access is
  unavailable, fall back to computing the SLIs directly from bizevents DQL so the view
  is never empty.
- **Transform (`utils/slos.ts`):** attainment vs target → status; budget remaining.

## Error handling & testing

- Every tile renders through `<QueryState>` (loading / empty / error) — already built.
- A view with no data shows an explicit empty state, never a broken chart.
- **Unit tests (vitest)** for each view's pure transform in `utils/` (the data-shaping
  and threshold logic) — the queries and components stay thin. Reuse the existing
  testing pattern; no DOM tests beyond the existing `<QueryState>` smoke test.

## Out of scope (YAGNI)
- Writing/automation actions (read-only app).
- Per-pod/host infrastructure drilldowns.
- Cart-add traffic remediation and Keycloak auth signal (tenant-side, not app).
