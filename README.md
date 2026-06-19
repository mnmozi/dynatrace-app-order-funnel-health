# SaaS Demo Companion — Dynatrace AppEngine App

A multi-view **Dynatrace AppEngine custom app** for the `saas-demo-eks` `apps`
namespace, built on a reusable scaffold (routing, DQL fetching, charting, vitest).
Five views, each = a page + named DQL in `queries/` + a unit-tested transform in
`utils/`, rendered through the shared `<QueryState>` boundary:

| Route | View | Source |
|---|---|---|
| `/` | **Order Funnel** | `order.attempt` bizevents sliced by status code (201 / 4xx / 5xx) |
| `/services` | **Service Health** | OneAgent service metrics (req/min, failure %, p95) |
| `/incidents` | **Incidents** | active Davis problems + ERROR-log feed |
| `/kpis` | **Business KPIs** | order trend (makeTimeseries) + event mix |
| `/slos` | **SLOs** | order success rate (99%) + latency p95 (500ms) SLIs |

The scaffold underneath is still the point: adding a 6th view is a page + a query +
a `<QueryState>`. See the recipes below and [`ui/app/queries/funnel.ts`](./ui/app/queries/funnel.ts).

Target tenant: `asn8731h.sprint.apps.dynatracelabs.com`

**Deployed:** https://asn8731h.sprint.apps.dynatracelabs.com/ui/apps/my.order.funnel.health

For low-level scaffold decisions and baseline facts see [`SCAFFOLD_NOTES.md`](./SCAFFOLD_NOTES.md).

---

## Project layout

```
order-funnel-health/
├── app.config.json          # App metadata and scopes; set environmentUrl before deploy
├── ui/
│   └── app/
│       ├── App.tsx          # React Router root — add <Route> entries here
│       ├── pages/
│       │   ├── OrderFunnelPage.tsx   # Funnel view (home)
│       │   ├── ServiceHealthPage.tsx # Service Health view
│       │   ├── IncidentsPage.tsx     # Incidents view (problems + error feed)
│       │   ├── KpisPage.tsx          # Business KPIs view (trend chart + mix)
│       │   ├── SlosPage.tsx          # SLOs view
│       │   └── StarterPage.tsx       # Blank template — clone this for new pages
│       ├── components/
│       │   ├── Header.tsx            # AppHeader nav — add NavItems here
│       │   ├── QueryState.tsx        # Loading/empty/error wrapper for any DQL result
│       │   ├── FunnelChart.tsx       # Funnel bar chart
│       │   ├── StageTable.tsx        # Funnel stage table
│       │   ├── StageDrillDown.tsx    # Funnel stage drill-down
│       │   └── ServiceTable.tsx      # Service Health table
│       ├── hooks/
│       │   └── useDqlQuery.ts        # Wrapper around useDql; exposes records + types
│       ├── queries/                  # one DQL module per view (funnel, services,
│       │                             #   incidents, kpis, slos, stageEvents)
│       └── utils/                    # one pure (unit-tested) transform per view
```

---

## Commands

| Command | Purpose |
|---|---|
| `npm run start` | Dev server with hot reload (auto-opens browser) |
| `npm run build` | Production build → `dist/` |
| `npm run deploy` | Build and deploy to `environmentUrl` in `app.config.json` |
| `npm test` | Run unit tests once (vitest) |
| `npm run test:watch` | Run unit tests in watch mode |
| `npm run lint` | ESLint |

Before running `deploy`, set `environmentUrl` in `app.config.json` to your tenant URL,
e.g. `https://asn8731h.sprint.apps.dynatracelabs.com`.

---

## How to add a new page

1. **Clone the starter page**

   Copy `ui/app/pages/StarterPage.tsx` to a new file, e.g. `ui/app/pages/InventoryPage.tsx`,
   and replace the placeholder content.

2. **Register the route** in `ui/app/App.tsx`

   ```tsx
   import { InventoryPage } from './pages/InventoryPage';

   // Inside the <Routes> block:
   <Route path="/inventory" element={<InventoryPage />} />
   ```

3. **Add a nav item** in `ui/app/components/Header.tsx`

   ```tsx
   import { Link } from "react-router-dom";
   
   <AppHeader.NavItem as={Link} to="/inventory">
     Inventory
   </AppHeader.NavItem>
   ```

---

## How to add a new query + tile

1. **Write the DQL query** — add a new file to `ui/app/queries/`, e.g. `ui/app/queries/inventory.ts`:

   ```ts
   export const inventoryQuery = () => `
     fetch bizevents
     | filter event.type == "inventory.update"
     | summarize count = count(), by: { sku }
     | sort count desc
   `;
   ```

2. **Fetch in the page** using `useDqlQuery`:

   ```tsx
   import { useDqlQuery } from '../hooks/useDqlQuery';
   import { inventoryQuery } from '../queries/inventory';

   const result = useDqlQuery(inventoryQuery());
   ```

3. **Wrap the render** in `<QueryState>` to handle loading and error states automatically:

   ```tsx
   import { QueryState } from '../components/QueryState';

   const { records, error, isLoading } = useDqlQuery(inventoryQuery());

   return (
     <QueryState isLoading={isLoading} error={error} records={records} emptyMessage="No data.">
       <MyTile data={records} />
     </QueryState>
   );
   ```

See `ui/app/pages/OrderFunnelPage.tsx` for a complete worked example of this pattern.

---

## Testing

Tests live alongside the code they test. The unit-tested seam is the pure helper functions
in `ui/app/utils/` (e.g. `funnel.ts`) and the `QueryState` component.

```bash
npm test          # run all tests once
npm run test:watch  # watch mode during development
```

Test files: `ui/app/utils/funnel.test.ts`, `ui/app/queries/funnel.test.ts`,
`ui/app/queries/stageFailures.test.ts`, `ui/app/components/QueryState.test.tsx`.

---

## Possible next extensions

- **Time range picker** — add `TimeframeSelector` from
  `@dynatrace/strato-components-preview/filters` and thread the selected timeframe into
  the DQL query strings in `ui/app/queries/`.
- **Jump-to-traces links** — use `@dynatrace-sdk/navigation` to build deep links from a
  selected funnel stage to the Distributed Traces app filtered to that stage.
- **Second worked page** — use `StarterPage.tsx` as a base for an Inventory or SLO
  overview page, following the "add a new page" recipe above.
- **Document persistence** — use `@dynatrace-sdk/client-document` to save user-configured
  thresholds or filter presets across sessions.

---

## Learn more

- [Dynatrace Developer docs](https://dt-url.net/developers)
- [Strato Design System](https://developer.dynatrace.com/develop/ui/strato/)
- [DQL reference](https://dt-url.net/dql)
- [React Router v6](https://reactrouter.com/en/main)
