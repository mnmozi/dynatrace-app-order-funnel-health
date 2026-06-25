# Order X-Ray — Dynatrace AppEngine App

A **full-stack Dynatrace AppEngine custom app** built on **Grail as its backend**. It
reconstructs per-order records from raw telemetry, drills into lifecycles, distributed
traces and costs, and **writes business events back into Grail** to power an operational
workflow — things a dashboard can't do.

- **App id:** `my.order.funnel.health` · **Name:** Order X-Ray
- **Tenant:** `asn8731h.sprint.apps.dynatracelabs.com`
- **Deployed:** https://asn8731h.sprint.apps.dynatracelabs.com/ui/apps/my.order.funnel.health

The two halves of the stack:

| Layer | Where | Tech |
|---|---|---|
| **Frontend** | `ui/app/` | React 18 + TypeScript + Strato + Tailwind |
| **Backend functions** | `api/*.function.ts` | run server-side in AppEngine; ingest to Grail |
| **Database** | Grail | read via DQL (`useDql`), write via the ingest API |
| **Per-user state** | app-state service | `usePreferences` (prefs, SLA target, operator, DDU rate) |

---

## 1. Quick start

**Prerequisites:** Node ≥ 16.13, and access to the target Dynatrace tenant (you log in via
OAuth on first deploy; the token is cached afterward).

```bash
npm install            # install deps (dt-app 1.10.2, Strato, react-hooks, …)
npm run start          # dev server with hot reload (auto-opens a browser)
npm test               # run unit tests (vitest)
```

`npm run start` runs `tailwindcss` (see [Tailwind note](#tailwind-precompile)) then
`dt-app dev`. The dev server proxies live queries against the tenant in `app.config.json`.

### Commands

| Command | Purpose |
|---|---|
| `npm run start` | Dev server, hot reload |
| `npm run build` | Production build → `dist/` (also bundles `api/*.function.ts`) |
| `npm run deploy` | Build + deploy to the tenant |
| `npm test` / `npm run test:watch` | Unit tests (vitest) |
| `npm run lint` | ESLint |
| `npm run create:function -- <name>` | Scaffold a new backend app function |

---

## 2. How to deploy

```bash
npm run deploy
```

This runs `npm run tw && dt-app deploy`: precompiles Tailwind, builds the UI + the `api/`
functions, and uploads to the `environmentUrl` in `app.config.json`.

**Two things that will bite you:**

1. <a name="bump-version"></a>**Bump `app.config.json` → `app.version` on every deploy.** The platform
   rejects an upload whose checksum matches an existing version with a `400`. Increment
   (e.g. `0.31.1` → `0.31.2`) each time.
2. <a name="tailwind-precompile"></a>**Tailwind is precompiled, not run by Vite.** dt-app's Vite build ignores
   `postcss.config.js`, so the `tw` script runs the Tailwind CLI to emit a static, purged
   `ui/tailwind.generated.css` (imported by the app). `build`/`deploy`/`start` all run it
   first. `corePlugins.preflight` is off so Tailwind coexists with Strato.

`app.config.json` also declares the OAuth **scopes** the app requests:

```jsonc
"scopes": [
  { "name": "storage:logs:read" },        // gateway / service logs
  { "name": "storage:bizevents:read" },   // order.attempt / payment.attempt + our events
  { "name": "storage:spans:read" },       // distributed-trace spans (Traces tab, per-order Gantt)
  { "name": "storage:events:write" },     // WRITE-BACK: ingest our bizevents (see §6)
  { "name": "storage:buckets:read" },
  { "name": "state:user-app-states:read" },
  { "name": "state:user-app-states:write" }
]
```

Declaring a scope only *requests* it — Grail access is also gated by an **IAM policy**
(see [§6](#6-how-we-write-to-grail)).

---

## 3. Project layout

```
order-funnel-health/
├── app.config.json              # name, id, version, environmentUrl, scopes
├── api/                         # BACKEND functions (run server-side in AppEngine)
│   ├── ingest-investigation.function.ts   # writes orderxray.order.investigated
│   └── remediate.function.ts              # writes orderxray.order.remediation
├── ui/app/
│   ├── App.tsx                  # React Router root — add <Route> here
│   ├── timeframe.tsx            # shared timeframe context + picker (presets + custom datetime)
│   ├── components/
│   │   ├── Header.tsx           # AppHeader nav — add NavItem here
│   │   ├── QueryState.tsx       # loading / empty / error wrapper for any DQL result
│   │   ├── OrderExplorer.tsx    # heatmap + filter + paginated table + detail panel
│   │   ├── OrderDetail.tsx      # one order: fields, actions, lifecycle, cart, spans
│   │   ├── OrderTable / OrderHeatmap / OrderKpis / OrderFlow / TrendChart / SpanGantt …
│   │   ├── CartItems / OrderSpans / RemediationLogs / DeclineBands …
│   ├── pages/                   # one file per tab (see §4)
│   ├── hooks/
│   │   ├── useDqlQuery.ts       # wraps useDql → { records, types, cost, error, isLoading, refetch }
│   │   ├── useOrders.ts         # runs + merges the order queries
│   │   ├── useRemediation.ts    # remediation queue + events merge
│   │   └── usePreferences.ts    # per-user app-state (prefs, SLA target, operator, DDU rate)
│   ├── ingest.ts / remediation.ts  # frontend → backend-function call wrappers (writes)
│   ├── queries/orders.ts        # ALL DQL query builders
│   └── utils/                   # pure, unit-tested transforms (orders, flow, spans, remediation, csv)
└── docs/superpowers/{specs,plans}/   # design spec + implementation plan (Remediation Console)
```

---

## 4. The pages

Nav order (in `Header.tsx`). Every page reads its timeframe from the shared
[`useTimeframe()`](ui/app/timeframe.tsx) context.

| Route | Tab | What it shows | Data source |
|---|---|---|---|
| `/` | **Order Inspector** | Per-order tape (id, item, total, status, payment, latency) with a heatmap, text filter, paginated table, KPI strip, and a **detail panel** → lifecycle log, cart line items, **distributed-trace span Gantt**, "Mark investigated" write-back, query cost. | gateway logs + `order.attempt`/`payment.attempt` bizevents + spans |
| `/payments` | **Payment Outcomes** | Approved vs declined, decline rate, and a **decline-by-order-value** breakdown ($ at risk). | bizevents |
| `/slow` | **Slow Orders** | Top-N orders by `duration_ms`, each inspectable. | gateway logs |
| `/failures` | **Failure Triage** | Failed orders + root-cause reasons mined from ERROR logs across services. | logs |
| `/flow` | **Flow** | A 3-stage funnel (Attempted → Outcome → Payment) as a stacked waterfall, **aggregated server-side over the whole window** (not the row sample). | logs + bizevents |
| `/trends` | **Trends** | Order volume + revenue + declines per time bucket (server-side timeseries) with window totals. | bizevents |
| `/items` | **Top Items** | Best-selling products by revenue/qty, from each order's `cart.items_json` **expanded server-side**. | bizevents |
| `/customers` | **Customers** | Orders grouped by `user_id`: volume, failures, failure rate, p95. | logs |
| `/remediation` | **Remediation Console** | Ops queue of 5xx failures + declined payments; **Ack/Resolve writes events to Grail**; SLA / backlog / recovered-$ KPIs computed from those events. | logs + bizevents + **our written events** |
| `/cost` | **Cost** | Per-query Grail scan cost (bytes/records) + an editable DDU estimate, for every view. | `metadata.grail` of each query |
| `/traces` | **Traces** | Distributed traces (defaults to order/payment); click one → **span waterfall Gantt**. | spans |

`StarterPage.tsx` (`/starter`) is a blank template to clone.

---

## 5. How to write a page

The repeatable recipe (mirror any existing page, e.g. `TrendsPage.tsx`):

**a) Write the DQL builder** in `ui/app/queries/orders.ts`. Queries take a `clause`
(the timeframe, e.g. `from:now()-1h`) so they follow the picker:

```ts
export function myQuery(clause: string): string {
  return `fetch bizevents, ${clause}
| filter event.type == "payment.attempt"
| summarize n = count(), by:{ t = bin(timestamp, 15m) }
| sort t asc`;
}
```

**b) (Optional) put pure logic in `ui/app/utils/` with a vitest test.** Anything that
transforms rows into view-shapes (KPIs, layouts, merges) goes here and is unit-tested —
that's the TDD seam (e.g. `utils/spans.ts` `buildGantt`, tested in `spans.test.ts`).

**c) Build the page** in `ui/app/pages/MyPage.tsx`:

```tsx
import { useTimeframe } from "../timeframe";
import { useDqlQuery } from "../hooks/useDqlQuery";
import { QueryState } from "../components/QueryState";
import { myQuery } from "../queries/orders";

export const MyPage = () => {
  const { tf } = useTimeframe();
  const { records, error, isLoading } = useDqlQuery(myQuery(tf.clause));
  return (
    <QueryState isLoading={isLoading} error={error} records={records} emptyMessage="No data.">
      {/* render records */}
    </QueryState>
  );
};
```

**d) Register the route** in `ui/app/App.tsx`:

```tsx
import { MyPage } from "./pages/MyPage";
// inside <Routes>:
<Route path="/mine" element={<MyPage />} />
```

**e) Add the nav item** in `ui/app/components/Header.tsx`:

```tsx
<AppHeader.NavItem as={Link} to="/mine">My Tab</AppHeader.NavItem>
```

---

## 6. How we view (read) the data

Everything reads Grail with **DQL** through `useDqlQuery` (a thin wrapper over
`@dynatrace-sdk/react-hooks` `useDql`):

```ts
const { records, types, cost, error, isLoading, refetch } = useDqlQuery(query, refreshMs?);
// cost = { scannedBytes, scannedRecords }  ← from data.metadata.grail (the Cost tab + per-order cost line)
```

### Seeing the data live

- **In the app:** pick a window with the **Timeframe** picker (top of every page) — presets
  (`15m … 24h`) or **📅 Custom range** which takes **date + time (UTC)**. All pages requery.
- **In Grail directly:** paste any query from `queries/orders.ts` into a **Notebook** (build
  a Notebook, DQL section). That's the fastest way to inspect/iterate a query.
- **Cost tab:** shows exactly how many bytes/records each view scans (Grail bills queries
  per byte scanned).

### Data sources

| Grail table | Verb | Carries |
|---|---|---|
| logs | `fetch logs` | gateway request lines (`trace_id`, `paymentOrderId`, `status`, `paymentStatus`, `duration_ms`, `user_id`, `cartId`), service ERROR logs |
| bizevents | `fetch bizevents` | `order.attempt` (item/total/`cart.items_json`), `payment.attempt` (amount/status/`order_id_req`/`trace_id`), and **our** `orderxray.*` events |
| spans | `fetch spans` | OTel distributed traces (api-gateway-otel, order-service, payment-service): `trace.id`, `span.id`, `span.parent_id`, `start_time`, `duration`, `span.name`, `service.name` |

### Read gotchas that cost real debugging time

- **`trace.id` / `span.id` are TYPED fields, not strings.** `filter \`trace.id\` == "abc"`
  silently returns **false** (0 rows, no error). You **must** use
  `filter toString(\`trace.id\`) == "abc"`. This is how orders link to spans (via the
  `payment.attempt` `trace_id`).
- **`fetch spans` over a wide window SAMPLES** the (huge) spans table — per-trace lookups
  use a **tight** absolute window around the trace.
- **Per-item drill-downs query a window around the *item's own* timestamp**, not `now()-Nh`
  — so lifecycle/cart/span/log drill-downs work against historical data too
  (`windowAround(order.start)` in `queries/orders.ts`).
- **Aggregates are computed server-side** (their own `summarize` over the full window), not
  from the 200-row table sample — otherwise KPIs/funnels silently cap at 200.
- **Dotted field *names* need backticks** (`` `cart.items_json` ``); cross-source joins are
  done client-side by id (e.g. order list ⋈ bizevents on `order.id`).

---

## 7. How we write to Grail

The app doesn't just read — it **ingests business events back into Grail** (the
"investigate" and remediation actions). Grail is **append-only**: you never update a row,
you ingest a new event and join it back at query time.

### The pattern (frontend can't ingest — a backend function does)

A **browser/UI cannot call the ingest API** (it 403s). The supported path is a **server-side
app function**:

```
[browser] button  ──functions.call("remediate", { data })──►  [AppEngine] api/remediate.function.ts
                                                                     │ httpClient.send POST
                                                                     ▼
                                          POST /platform/classic/environment-api/v2/bizevents/ingest
                                                                     ▼
                                                        [Grail]  new orderxray.* bizevent
```

1. **Backend function** — `api/<name>.function.ts` (scaffold with
   `npm run create:function -- <name>`). It runs server-side and ingests via
   `@dynatrace-sdk/http-client`:

   ```ts
   import { httpClient } from "@dynatrace-sdk/http-client";
   export default async function (payload) {
     const res = await httpClient.send({
       url: "/platform/classic/environment-api/v2/bizevents/ingest",
       method: "POST",
       headers: { "Content-Type": "application/json" },
       body: { "event.provider": "order-xray-app", "event.type": "orderxray.…", /* …fields… */ },
     });
     return { ok: true, status: res.status };   // return errors, don't throw, so the UI can show them
   }
   ```

2. **Frontend wrapper** — `ui/app/remediation.ts` / `ui/app/ingest.ts`:

   ```ts
   import { functions } from "@dynatrace-sdk/app-utils";
   const res = await functions.call("remediate", { data: payload });
   const { ok, detail } = await res.json();
   ```

3. **Read it back** — it's a first-class bizevent: `fetch bizevents | filter event.type ==
   "orderxray.order.remediation"`. Current state = the **latest event per entity**
   (`summarize takeFirst(...) by:{ref.id}` after `sort timestamp desc`). The app overlays an
   optimistic update so the UI reflects the action before the ~seconds ingest latency.

### The scope + IAM gotcha (this is what actually blocks ingest)

- The ingest scope is **`storage:events:write`** — **not** `storage:bizevents:write` (Grail
  `storage:*` read-style scopes don't grant ingest).
- Declaring the scope is **necessary but not sufficient**. Grail write is gated by an **IAM
  policy** bound to the acting principal. **Admin role does *not* grant data permissions** in
  Grail. Without the bound policy you get a **403 with an empty body**. Create/bind a policy
  containing:

  ```
  ALLOW storage:events:write;
  ```

  (reads already work because a read policy is bound). Then the button works.

### Events this app writes

| Event type | Written by | Key fields |
|---|---|---|
| `orderxray.order.investigated` | `api/ingest-investigation.function.ts` | `order.id`, `trace_id` |
| `orderxray.order.remediation` | `api/remediate.function.ts` | `ref.id`, `order.id?`, `remediation.status/outcome/owner/note/refund_amount`, `order.value` |

---

## 8. Testing

Pure transforms in `ui/app/utils/` are unit-tested with vitest (the TDD seam):
`orders.test.ts`, `spans.test.ts`, `remediation.test.ts`, plus `QueryState.test.tsx`.

```bash
npm test            # once
npm run test:watch  # watch
```

DQL queries are validated against the live tenant (a Notebook or the MCP) before wiring.

---

## 9. Hard-won lessons (the short list)

- Bump `app.version` every deploy; precompile Tailwind.
- `toString(\`trace.id\`)` to match span/trace ids.
- Ingest needs `storage:events:write` **and** a bound IAM policy; do it from a backend
  function, not the browser.
- Grail is append-only → event-source, join at query time.
- Aggregate views compute server-side; drill-downs window around the item's own timestamp.
- The demo's gateway log field names drift over time (`orderId` → `paymentOrderId`, added
  `cartId`/`itemCount`) — when item/total/revenue go empty, check the field names first.

## Learn more

- [Dynatrace Developer docs](https://dt-url.net/developers) · [Strato](https://developer.dynatrace.com/develop/ui/strato/) · [DQL reference](https://dt-url.net/dql)
