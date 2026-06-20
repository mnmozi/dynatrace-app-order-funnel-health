# Order X-Ray — Dynatrace AppEngine App

A **Dynatrace AppEngine custom app** that does what a dashboard can't: it reconstructs
**per-order records from the structured api-gateway JSON logs** (`orderId`, HTTP status,
`paymentStatus`, `duration_ms` — fields that aren't in bizevents) and lets you drill from
one order into its full lifecycle log trace. Four interactive, log-mining tabs:

| Route | Tab | What it surfaces |
|---|---|---|
| `/` | **Order Inspector** | per-order tape (id, status, payment, latency); click → full lifecycle trace |
| `/payments` | **Payment Outcomes** | approved vs declined + decline rate (from `paymentStatus`) |
| `/slow` | **Slow Orders** | latency outliers by per-order `duration_ms`, each inspectable |
| `/failures` | **Failure Triage** | failed orders + root-cause reasons mined from ERROR logs |

All four share one core: [`ui/app/queries/orders.ts`](./ui/app/queries/orders.ts) (the
per-order parse) + [`ui/app/utils/orders.ts`](./ui/app/utils/orders.ts) (unit-tested
transforms), rendered through the shared `<QueryState>` boundary. Adding a tab is a page +
a query + a `<QueryState>`.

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
│       │   ├── OrderInspectorPage.tsx  # Order Inspector (home)
│       │   ├── PaymentOutcomesPage.tsx # Payment Outcomes
│       │   ├── SlowOrdersPage.tsx      # Slow Orders
│       │   ├── FailureTriagePage.tsx   # Failure Triage
│       │   └── StarterPage.tsx         # Blank template — clone this for new tabs
│       ├── components/
│       │   ├── Header.tsx            # AppHeader nav — add NavItems here
│       │   ├── QueryState.tsx        # Loading/empty/error wrapper for any DQL result
│       │   ├── OrderTable.tsx        # Per-order table (row-click → drill-down)
│       │   └── OrderDrillDown.tsx    # Lifecycle log trace for a selected order
│       ├── hooks/
│       │   └── useDqlQuery.ts        # Wrapper around useDql; exposes records + types
│       ├── queries/
│       │   └── orders.ts             # per-order parse, order lifecycle, error reasons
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
   export const errorsBySvcQuery = () => `
     fetch logs
     | filter loglevel == "ERROR"
     | summarize count = count(), by: { k8s.container.name }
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

See `ui/app/pages/OrderInspectorPage.tsx` for a complete worked example of this pattern.

---

## Testing

Tests live alongside the code they test. The unit-tested seam is the pure helper functions
in `ui/app/utils/` (e.g. `orders.ts`) and the `QueryState` component.

```bash
npm test          # run all tests once
npm run test:watch  # watch mode during development
```

Test files: `ui/app/utils/orders.test.ts`, `ui/app/components/QueryState.test.tsx`.

---

## Possible next extensions

- **Time range picker** — add `TimeframeSelector` from
  `@dynatrace/strato-components-preview/filters` and thread the selected timeframe into
  the DQL query strings in `ui/app/queries/`.
- **Jump-to-traces links** — use `@dynatrace-sdk/navigation` to build deep links from a
  selected order's `trace_id` to the Distributed Traces app (once span ingestion is on).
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
