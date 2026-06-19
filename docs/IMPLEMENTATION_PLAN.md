# Order Funnel Health Custom App Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a reusable Dynatrace AppEngine custom-app scaffold whose first worked feature is an Order Funnel Health page, grounded in live `saas-demo-eks` api-gateway telemetry.

**Architecture:** A Dynatrace App Toolkit (`dt-app`) React+TypeScript app in `dt-apps/order-funnel-health/`. UI lives under `ui/app/`. Data access goes through a reusable `useDqlQuery` hook that wraps the idiomatic `useDql` hook from `@dynatrace-sdk/react-hooks`; every tile renders through a `<QueryState>` loading/empty/error boundary; DQL is kept as named strings in `ui/app/queries/`; pure funnel logic lives in `ui/app/utils/` and is the only unit-tested code. All data is live DQL against Grail — no app-owned backend.

**Tech Stack:** Dynatrace App Toolkit (`dt-app` 1.10.2), React 18 + TypeScript, Strato design system (`@dynatrace/strato-components` 3.x, `@dynatrace/strato-components-preview` 3.x), `@dynatrace-sdk/react-hooks` (`useDql`), and **vitest** (added in Task 3 — the template ships no test runner).

## Scaffold Facts (from Task 1, authoritative — supersede earlier assumptions)

- **UI path is `ui/app/`** (NOT `src/app/`). Key files: `ui/app/App.tsx` (routes), `ui/app/components/Header.tsx` (nav), `ui/app/pages/Home.tsx` + `ui/app/pages/Data.tsx` (example pages), `ui/app/components/Card.tsx`.
- **No test runner** ships. Task 3 adds vitest.
- **Routing already present:** `App.tsx` uses `react-router-dom` v6 (`<Routes>/<Route>`) inside a Strato `<Page>`; `Header.tsx` uses `AppHeader` + `AppHeader.NavItem as={Link} to="...">`.
- **Idiomatic querying:** `useDql({ query })` from `@dynatrace-sdk/react-hooks` returns `{ data, error, isLoading, cancel, refetch }`; rows are in `data.records`, column types in `data.types`. (Do NOT hand-roll `@dynatrace-sdk/client-query`.)
- **Strato import rule:** never import from a package root; import from the category subpath (e.g. `@dynatrace/strato-components/layouts`, `@dynatrace/strato-components/typography`, `@dynatrace/strato-components-preview/tables`). When unsure of a component's exact subpath or props, the implementer MUST verify against `node_modules/@dynatrace/strato-components[-preview]/<category>/<Component>/<Component>.d.ts` (or use the `strato_search`/`strato_get_component` knowledge-base tools if available). Confirmed paths: `Flex` ← `/layouts`; `Heading,Paragraph,Text,Strong` ← `/typography`; `AppHeader,Page` ← `-preview/layouts`; `DataTable` ← `-preview/tables`; `TimeseriesChart,SingleValue,convertToTimeseries` ← `-preview/charts`.
- **Scopes already correct:** `app.config.json` includes `storage:logs:read` and `storage:buckets:read` — sufficient for the funnel DQL (queries logs). No scope change needed.
- **`environmentUrl` is a placeholder** (`https://placeholder.example.com/`) — must be set to `https://asn8731h.sprint.apps.dynatracelabs.com` before deploy (Task 9).

## Global Constraints

- Target tenant: `asn8731h.sprint.apps.dynatracelabs.com` (Gen3/Grail, writes enabled).
- App lives in `dt-apps/order-funnel-health/`, isolated from the Go VPN codebase. Never stage repo-root changes in an app commit — `git add` ONLY paths under `dt-apps/order-funnel-health/`, and verify with `git status` before committing.
- All data access goes through `useDqlQuery` (which wraps `useDql`); no component calls a client SDK directly.
- Every data tile renders through `<QueryState>` (loading / empty / error).
- The five funnel routes and labels are fixed, in order: `/api/categories` (Browse categories), `/api/products` (Browse products), `/cart/add` (Add to cart), `/orders` (Place order), `/payments` (Pay).
- Funnel math: a stage's attempt is `loglevel == "INFO"` (request received); a failure is `loglevel == "WARN"` (`→ 404`); `successRate` is 0 when `attempts == 0` (never divide by zero).
- TDD for all pure logic. Frequent commits. DRY. YAGNI.

---

### Task 1: Scaffold the app and record the baseline ✅ COMPLETE

Done in commit `f9f5cd2` (review clean). Scaffold generated under `dt-apps/order-funnel-health/`; baseline facts recorded in `SCAFFOLD_NOTES.md`. See "Scaffold Facts" above. No further action.

---

### Task 2: App shell — repurpose pages, routes, and nav

**Files:**
- Create: `dt-apps/order-funnel-health/ui/app/pages/OrderFunnelPage.tsx`
- Create: `dt-apps/order-funnel-health/ui/app/pages/StarterPage.tsx`
- Modify: `dt-apps/order-funnel-health/ui/app/App.tsx`
- Modify: `dt-apps/order-funnel-health/ui/app/components/Header.tsx`
- Delete: `dt-apps/order-funnel-health/ui/app/pages/Home.tsx`, `ui/app/pages/Data.tsx`, `ui/app/components/Card.tsx` (generated examples being replaced)

**Interfaces:**
- Produces: `OrderFunnelPage` (named export `const OrderFunnelPage`, React FC, no props) at route `/`; `StarterPage` (named export `const StarterPage`, React FC, no props) at route `/starter`.

- [ ] **Step 1: Create the placeholder pages**

`ui/app/pages/OrderFunnelPage.tsx`:
```tsx
import React from "react";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Heading } from "@dynatrace/strato-components/typography";

export const OrderFunnelPage = () => {
  return (
    <Flex flexDirection="column" padding={32} data-testid="order-funnel-page">
      <Heading>Order Funnel Health</Heading>
    </Flex>
  );
};
```

`ui/app/pages/StarterPage.tsx` — the canonical thing to clone for the next feature:
```tsx
import React from "react";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Heading, Paragraph } from "@dynatrace/strato-components/typography";

// Starter page: clone this file, add a <Route> in App.tsx and a nav item in
// Header.tsx, then add a query in queries/ and render it with
// useDqlQuery + <QueryState>. See README.md.
export const StarterPage = () => {
  return (
    <Flex flexDirection="column" padding={32} data-testid="starter-page">
      <Heading>New feature</Heading>
      <Paragraph>Clone this page to start a new view.</Paragraph>
    </Flex>
  );
};
```

- [ ] **Step 2: Rewrite `ui/app/App.tsx`**

```tsx
import { Page } from "@dynatrace/strato-components-preview/layouts";
import React from "react";
import { Route, Routes } from "react-router-dom";
import { Header } from "./components/Header";
import { OrderFunnelPage } from "./pages/OrderFunnelPage";
import { StarterPage } from "./pages/StarterPage";

export const App = () => {
  return (
    <Page>
      <Page.Header>
        <Header />
      </Page.Header>
      <Page.Main>
        <Routes>
          <Route path="/" element={<OrderFunnelPage />} />
          <Route path="/starter" element={<StarterPage />} />
        </Routes>
      </Page.Main>
    </Page>
  );
};
```

- [ ] **Step 3: Rewrite `ui/app/components/Header.tsx`**

```tsx
import React from "react";
import { Link } from "react-router-dom";
import { AppHeader } from "@dynatrace/strato-components-preview/layouts";

export const Header = () => {
  return (
    <AppHeader>
      <AppHeader.NavItems>
        <AppHeader.AppNavLink as={Link} to="/" />
        <AppHeader.NavItem as={Link} to="/">
          Order Funnel
        </AppHeader.NavItem>
        <AppHeader.NavItem as={Link} to="/starter">
          Starter
        </AppHeader.NavItem>
      </AppHeader.NavItems>
    </AppHeader>
  );
};
```

- [ ] **Step 4: Delete the replaced example files**

```bash
cd dt-apps/order-funnel-health
git rm ui/app/pages/Home.tsx ui/app/pages/Data.tsx ui/app/components/Card.tsx
```

- [ ] **Step 5: Build to verify the shell compiles with no dangling imports**

```bash
npm run build
```
Expected: build succeeds (no references to the deleted Home/Data/Card remain).

- [ ] **Step 6: Commit**

```bash
git add ui/app
git commit -m "feat: app shell with order-funnel and starter routes"
```

---

### Task 3: Add vitest, then the pure funnel logic (TDD)

**Files:**
- Modify: `dt-apps/order-funnel-health/package.json` (add devDeps + `test` script)
- Create: `dt-apps/order-funnel-health/vitest.config.ts`
- Create: `dt-apps/order-funnel-health/ui/test-setup.ts`
- Create: `dt-apps/order-funnel-health/ui/app/utils/funnel.ts`
- Test: `dt-apps/order-funnel-health/ui/app/utils/funnel.test.ts`

**Interfaces:**
- Produces:
  - A working `npm test` (vitest) — relied on by Tasks 4, 5, 7.
  - `STAGE_DEFS: { route: string; label: string }[]` (5 entries, fixed order)
  - `interface FunnelRouteRow { route: string; attempts: number; failures: number }`
  - `interface FunnelStage { key: string; label: string; order: number; attempts: number; failures: number; successes: number; successRate: number; dropOffFromPrev: number | null }`
  - `successRate(attempts: number, failures: number): number`
  - `buildFunnel(rows: FunnelRouteRow[]): FunnelStage[]`
  - `overallConversion(stages: FunnelStage[]): number`

- [ ] **Step 1: Add vitest tooling**

```bash
cd dt-apps/order-funnel-health
npm install -D vitest@^2 jsdom @testing-library/react @testing-library/jest-dom @testing-library/dom
```
Add to `package.json` `scripts`: `"test": "vitest run"` and `"test:watch": "vitest"`.

Create `vitest.config.ts`:
```ts
import { defineConfig } from "vitest/config";

export default defineConfig({
  esbuild: { jsx: "automatic" },
  test: {
    globals: true,
    environment: "jsdom",
    setupFiles: ["./ui/test-setup.ts"],
    include: ["ui/**/*.test.{ts,tsx}"],
    // Strato packages are ESM — inline them so vitest transforms them.
    server: { deps: { inline: [/@dynatrace/] } },
  },
});
```

Create `ui/test-setup.ts`:
```ts
import "@testing-library/jest-dom";
```

- [ ] **Step 2: Write the failing tests**

`ui/app/utils/funnel.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import {
  STAGE_DEFS,
  successRate,
  buildFunnel,
  overallConversion,
  type FunnelRouteRow,
} from "./funnel";

describe("successRate", () => {
  it("returns 0 when there are no attempts", () => {
    expect(successRate(0, 0)).toBe(0);
  });
  it("returns 0 when every attempt failed", () => {
    expect(successRate(100, 100)).toBe(0);
  });
  it("returns 100 when nothing failed", () => {
    expect(successRate(50, 0)).toBe(100);
  });
  it("computes a partial rate", () => {
    expect(successRate(10, 4)).toBe(60);
  });
});

describe("buildFunnel", () => {
  const rows: FunnelRouteRow[] = [
    { route: "/api/categories", attempts: 8876, failures: 8876 },
    { route: "/api/products", attempts: 6994, failures: 6994 },
    { route: "/cart/add", attempts: 7478, failures: 7478 },
    { route: "/orders", attempts: 7094, failures: 7094 },
    { route: "/payments", attempts: 7094, failures: 7094 },
  ];

  it("produces one stage per STAGE_DEFS entry, in order", () => {
    const stages = buildFunnel(rows);
    expect(stages.map((s) => s.key)).toEqual(STAGE_DEFS.map((d) => d.route));
    expect(stages.map((s) => s.order)).toEqual([0, 1, 2, 3, 4]);
  });

  it("marks the 404-storm fault as 0% success at every stage", () => {
    const stages = buildFunnel(rows);
    expect(stages.every((s) => s.successRate === 0)).toBe(true);
    expect(stages.every((s) => s.successes === 0)).toBe(true);
  });

  it("computes drop-off vs the previous stage (null for the first)", () => {
    const stages = buildFunnel(rows);
    expect(stages[0].dropOffFromPrev).toBeNull();
    expect(stages[1].dropOffFromPrev).toBe(8876 - 6994);
  });

  it("defaults a missing route to zero attempts/failures", () => {
    const stages = buildFunnel([{ route: "/payments", attempts: 5, failures: 1 }]);
    const categories = stages.find((s) => s.key === "/api/categories")!;
    expect(categories.attempts).toBe(0);
    expect(categories.failures).toBe(0);
    expect(categories.successRate).toBe(0);
  });
});

describe("overallConversion", () => {
  it("is 0 when the first stage has no attempts", () => {
    expect(overallConversion(buildFunnel([]))).toBe(0);
  });
  it("is last-stage successes over first-stage attempts", () => {
    const stages = buildFunnel([
      { route: "/api/categories", attempts: 100, failures: 0 },
      { route: "/payments", attempts: 40, failures: 10 },
    ]);
    expect(overallConversion(stages)).toBe(30);
  });
});
```

- [ ] **Step 3: Run tests to verify they fail**

```bash
npm test -- funnel
```
Expected: FAIL — `./funnel` module not found / exports undefined.

- [ ] **Step 4: Implement `ui/app/utils/funnel.ts`**

```ts
export const STAGE_DEFS: { route: string; label: string }[] = [
  { route: "/api/categories", label: "Browse categories" },
  { route: "/api/products", label: "Browse products" },
  { route: "/cart/add", label: "Add to cart" },
  { route: "/orders", label: "Place order" },
  { route: "/payments", label: "Pay" },
];

export interface FunnelRouteRow {
  route: string;
  attempts: number;
  failures: number;
}

export interface FunnelStage {
  key: string;
  label: string;
  order: number;
  attempts: number;
  failures: number;
  successes: number;
  successRate: number;
  dropOffFromPrev: number | null;
}

export function successRate(attempts: number, failures: number): number {
  if (attempts <= 0) return 0;
  return ((attempts - failures) / attempts) * 100;
}

export function buildFunnel(rows: FunnelRouteRow[]): FunnelStage[] {
  const byRoute = new Map(rows.map((r) => [r.route, r]));
  let prevAttempts: number | null = null;
  return STAGE_DEFS.map((def, i) => {
    const row = byRoute.get(def.route) ?? {
      route: def.route,
      attempts: 0,
      failures: 0,
    };
    const successes = Math.max(0, row.attempts - row.failures);
    const stage: FunnelStage = {
      key: def.route,
      label: def.label,
      order: i,
      attempts: row.attempts,
      failures: row.failures,
      successes,
      successRate: successRate(row.attempts, row.failures),
      dropOffFromPrev: prevAttempts === null ? null : prevAttempts - row.attempts,
    };
    prevAttempts = row.attempts;
    return stage;
  });
}

export function overallConversion(stages: FunnelStage[]): number {
  if (stages.length === 0) return 0;
  const first = stages[0];
  const last = stages[stages.length - 1];
  if (first.attempts <= 0) return 0;
  return (last.successes / first.attempts) * 100;
}
```

- [ ] **Step 5: Run tests to verify they pass**

```bash
npm test -- funnel
```
Expected: PASS (all green, output pristine).

- [ ] **Step 6: Commit**

```bash
git add package.json package-lock.json vitest.config.ts ui/test-setup.ts ui/app/utils/funnel.ts ui/app/utils/funnel.test.ts
git commit -m "feat: add vitest and pure funnel logic with tests"
```

---

### Task 4: The validated funnel DQL

**Files:**
- Create: `dt-apps/order-funnel-health/ui/app/queries/funnel.ts`
- Test: `dt-apps/order-funnel-health/ui/app/queries/funnel.test.ts`

**Interfaces:**
- Produces: `funnelQuery(): string` returning the validated DQL string.

- [ ] **Step 1: Write the failing test**

`ui/app/queries/funnel.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { funnelQuery } from "./funnel";

describe("funnelQuery", () => {
  it("targets the api-gateway container logs", () => {
    expect(funnelQuery()).toContain('k8s.container.name == "api-gateway"');
  });
  it("counts attempts as INFO and failures as WARN", () => {
    const q = funnelQuery();
    expect(q).toContain('countIf(loglevel == "INFO")');
    expect(q).toContain('countIf(loglevel == "WARN")');
  });
  it("filters to exactly the five funnel routes", () => {
    const q = funnelQuery();
    for (const r of ["/api/categories", "/api/products", "/cart/add", "/orders", "/payments"]) {
      expect(q).toContain(r);
    }
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
npm test -- queries/funnel
```
Expected: FAIL — `./funnel` query module not found.

- [ ] **Step 3: Implement `ui/app/queries/funnel.ts`**

This DQL was validated live against the tenant. No `from:` clause — `useDql` applies the environment's default timeframe (same as the scaffold's example query).
```ts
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
```

- [ ] **Step 4: Run test to verify it passes**

```bash
npm test -- queries/funnel
```
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add ui/app/queries/funnel.ts ui/app/queries/funnel.test.ts
git commit -m "feat: validated funnel DQL query"
```

---

### Task 5: Reusable data primitives — `useDqlQuery` + `<QueryState>`

**Files:**
- Create: `dt-apps/order-funnel-health/ui/app/hooks/useDqlQuery.ts`
- Create: `dt-apps/order-funnel-health/ui/app/components/QueryState.tsx`
- Test: `dt-apps/order-funnel-health/ui/app/components/QueryState.test.tsx`

**Interfaces:**
- Consumes: `useDql` from `@dynatrace-sdk/react-hooks`.
- Produces:
  - `useDqlQuery<T>(query: string): { records: T[]; error: Error | null; isLoading: boolean; refetch: () => void }` — thin typed wrapper over `useDql` that exposes the rows array directly so pages never touch `data?.records`.
  - `<QueryState isLoading error records emptyMessage>` — renders `children` only when `records` is a non-empty array; otherwise renders the loading / error / empty state.

- [ ] **Step 1: Implement `useDqlQuery`**

`ui/app/hooks/useDqlQuery.ts`:
```ts
import { useDql } from "@dynatrace-sdk/react-hooks";

export interface DqlQueryResult<T> {
  records: T[];
  error: Error | null;
  isLoading: boolean;
  refetch: () => void;
}

// Thin wrapper over the idiomatic useDql hook: normalizes the result to the
// rows array (data.records) that pages and <QueryState> consume, and is the
// single seam for future cross-cutting query behavior.
export function useDqlQuery<T = Record<string, unknown>>(
  query: string,
): DqlQueryResult<T> {
  const { data, error, isLoading, refetch } = useDql({ query });
  return {
    records: (data?.records ?? []) as T[],
    error: (error as Error | undefined) ?? null,
    isLoading,
    refetch: () => {
      void refetch();
    },
  };
}
```
Note: confirm the `useDql` return field names against `node_modules/@dynatrace-sdk/react-hooks` types if the build complains (the scaffold's `Data.tsx` uses `{ data, error, isLoading, cancel, refetch }` and `data.records`).

- [ ] **Step 2: Implement `<QueryState>`**

`ui/app/components/QueryState.tsx`. Verify each Strato import subpath against the `.d.ts` files in `node_modules/@dynatrace/strato-components[-preview]/` before finalizing (per the Strato import rule); the logic below is what matters:
```tsx
import React from "react";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Paragraph } from "@dynatrace/strato-components/typography";
import { ProgressCircle } from "@dynatrace/strato-components"; // verify subpath via .d.ts

interface QueryStateProps {
  isLoading: boolean;
  error: Error | null;
  records: unknown[];
  emptyMessage?: string;
  children: React.ReactNode;
}

export const QueryState = ({
  isLoading,
  error,
  records,
  emptyMessage = "No data for this timeframe.",
  children,
}: QueryStateProps) => {
  if (isLoading) {
    return (
      <Flex padding={16} data-testid="qs-loading">
        <ProgressCircle aria-label="Loading" />
      </Flex>
    );
  }
  if (error) {
    return (
      <Flex padding={16} data-testid="qs-error">
        <Paragraph>Query error: {error.message}</Paragraph>
      </Flex>
    );
  }
  if (!records || records.length === 0) {
    return (
      <Flex padding={16} data-testid="qs-empty">
        <Paragraph>{emptyMessage}</Paragraph>
      </Flex>
    );
  }
  return <>{children}</>;
};
```

- [ ] **Step 3: Write the `<QueryState>` test**

`ui/app/components/QueryState.test.tsx`:
```tsx
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { QueryState } from "./QueryState";

const child = <div data-testid="child">content</div>;

describe("QueryState", () => {
  it("shows loading state", () => {
    render(<QueryState isLoading error={null} records={[]}>{child}</QueryState>);
    expect(screen.getByTestId("qs-loading")).toBeInTheDocument();
    expect(screen.queryByTestId("child")).not.toBeInTheDocument();
  });
  it("shows error state with the message", () => {
    render(
      <QueryState isLoading={false} error={new Error("boom")} records={[]}>
        {child}
      </QueryState>,
    );
    expect(screen.getByTestId("qs-error")).toHaveTextContent("boom");
  });
  it("shows empty state when there are no records", () => {
    render(
      <QueryState isLoading={false} error={null} records={[]} emptyMessage="nothing here">
        {child}
      </QueryState>,
    );
    expect(screen.getByTestId("qs-empty")).toHaveTextContent("nothing here");
  });
  it("renders children when records are present", () => {
    render(
      <QueryState isLoading={false} error={null} records={[{ a: 1 }]}>
        {child}
      </QueryState>,
    );
    expect(screen.getByTestId("child")).toBeInTheDocument();
  });
});
```

- [ ] **Step 4: Run the test (and build)**

```bash
npm test -- QueryState
npm run build
```
Expected: 4/4 pass; build succeeds. If vitest fails to transform Strato ESM, confirm the `server.deps.inline: [/@dynatrace/]` setting from Task 3 is present; if a specific Strato import is unresolved, fix the subpath per the `.d.ts`. If after that a Strato visual still cannot render under jsdom, report DONE_WITH_CONCERNS describing the exact failure rather than deleting the test.

- [ ] **Step 5: Commit**

```bash
git add ui/app/hooks/useDqlQuery.ts ui/app/components/QueryState.tsx ui/app/components/QueryState.test.tsx
git commit -m "feat: reusable useDqlQuery hook and QueryState boundary"
```

---

### Task 6: Funnel page — conversion KPI, funnel chart, stage table

**Files:**
- Modify: `dt-apps/order-funnel-health/ui/app/pages/OrderFunnelPage.tsx`
- Create: `dt-apps/order-funnel-health/ui/app/components/FunnelChart.tsx`
- Create: `dt-apps/order-funnel-health/ui/app/components/StageTable.tsx`

**Interfaces:**
- Consumes: `useDqlQuery` (Task 5), `QueryState` (Task 5), `funnelQuery` (Task 4), `buildFunnel`/`overallConversion`/`FunnelStage`/`FunnelRouteRow` (Task 3).
- Produces: a fully rendered Order Funnel page; `FunnelChart`/`StageTable` are named exports taking `{ stages: FunnelStage[] }`.

- [ ] **Step 1: Implement `FunnelChart`**

`ui/app/components/FunnelChart.tsx` — horizontal bars, width ∝ attempts, color by success rate. Verify the `Colors` token path against `.d.ts` (`@dynatrace/strato-design-tokens/colors`):
```tsx
import React from "react";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Text } from "@dynatrace/strato-components/typography";
import type { FunnelStage } from "../utils/funnel";

export const FunnelChart = ({ stages }: { stages: FunnelStage[] }) => {
  const max = Math.max(1, ...stages.map((s) => s.attempts));
  return (
    <Flex flexDirection="column" gap={8} data-testid="funnel-chart">
      {stages.map((s) => (
        <Flex key={s.key} flexDirection="column" gap={4}>
          <Text>
            {s.label} — {s.attempts.toLocaleString()} attempts · {s.successRate.toFixed(0)}%
          </Text>
          <div
            style={{
              width: `${(s.attempts / max) * 100}%`,
              minWidth: 2,
              height: 16,
              background: s.successRate > 0 ? "#2d7d46" : "#c4314b",
              borderRadius: 3,
            }}
          />
        </Flex>
      ))}
    </Flex>
  );
};
```

- [ ] **Step 2: Implement `StageTable` with Strato `DataTable`**

`ui/app/components/StageTable.tsx`. Verify `DataTable` props/columns shape against `node_modules/@dynatrace/strato-components-preview/tables/.../DataTable.d.ts` (columns need `id`, `header`, `accessor`):
```tsx
import React from "react";
import { DataTable } from "@dynatrace/strato-components-preview/tables";
import type { FunnelStage } from "../utils/funnel";

const columns = [
  { id: "label", header: "Stage", accessor: "label" },
  { id: "key", header: "Route", accessor: "key" },
  { id: "attempts", header: "Attempts", accessor: "attempts" },
  { id: "failures", header: "404s", accessor: "failures" },
  {
    id: "successRate",
    header: "Success %",
    accessor: (row: FunnelStage) => `${row.successRate.toFixed(0)}%`,
  },
];

export const StageTable = ({ stages }: { stages: FunnelStage[] }) => (
  <div data-testid="stage-table">
    <DataTable data={stages} columns={columns} />
  </div>
);
```
If the installed `DataTable` column API differs from `{id,header,accessor}` (confirm via `.d.ts`), adapt the column defs to the actual API — keep the same five columns and the `data-testid`.

- [ ] **Step 3: Compose the page**

`ui/app/pages/OrderFunnelPage.tsx`:
```tsx
import React, { useMemo } from "react";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Heading, Paragraph } from "@dynatrace/strato-components/typography";
import { useDqlQuery } from "../hooks/useDqlQuery";
import { QueryState } from "../components/QueryState";
import { FunnelChart } from "../components/FunnelChart";
import { StageTable } from "../components/StageTable";
import { funnelQuery } from "../queries/funnel";
import {
  buildFunnel,
  overallConversion,
  type FunnelRouteRow,
} from "../utils/funnel";

interface FunnelRecord {
  route: string;
  attempts: number;
  failures: number;
}

export const OrderFunnelPage = () => {
  const { records, error, isLoading } = useDqlQuery<FunnelRecord>(funnelQuery());
  const stages = useMemo(() => {
    const rows: FunnelRouteRow[] = records.map((r) => ({
      route: String(r.route),
      attempts: Number(r.attempts),
      failures: Number(r.failures),
    }));
    return buildFunnel(rows);
  }, [records]);
  const conversion = overallConversion(stages);

  return (
    <Flex flexDirection="column" padding={32} gap={24} data-testid="order-funnel-page">
      <Heading>Order Funnel Health</Heading>
      <Paragraph data-testid="conversion-kpi">
        Checkout conversion: {conversion.toFixed(1)}%
      </Paragraph>
      <QueryState
        isLoading={isLoading}
        error={error}
        records={records}
        emptyMessage="No api-gateway traffic in this timeframe."
      >
        <FunnelChart stages={stages} />
        <StageTable stages={stages} />
      </QueryState>
    </Flex>
  );
};
```

- [ ] **Step 4: Build, then verify live against the tenant**

```bash
npm run build
```
Expected: build succeeds. (Manual, optional: with `environmentUrl` set, `npm run start` shows ~0% conversion and five red stages — matches the validated live data. Do not commit any `environmentUrl` change here; that belongs to Task 9.)

- [ ] **Step 5: Commit**

```bash
git add ui/app/pages/OrderFunnelPage.tsx ui/app/components/FunnelChart.tsx ui/app/components/StageTable.tsx
git commit -m "feat: order funnel page with conversion KPI, chart, and stage table"
```

---

### Task 7: Stage drill-down with recent failures

**Files:**
- Create: `dt-apps/order-funnel-health/ui/app/queries/stageFailures.ts`
- Test: `dt-apps/order-funnel-health/ui/app/queries/stageFailures.test.ts`
- Create: `dt-apps/order-funnel-health/ui/app/components/StageDrillDown.tsx`
- Modify: `dt-apps/order-funnel-health/ui/app/components/StageTable.tsx` (add row-select)
- Modify: `dt-apps/order-funnel-health/ui/app/pages/OrderFunnelPage.tsx` (render drill-down)

**Interfaces:**
- Consumes: `useDqlQuery`, `QueryState`, `FunnelStage`.
- Produces: `stageFailuresQuery(route: string): string`; `<StageDrillDown stage={FunnelStage}>`; `StageTable` gains an optional `onSelect?: (stage: FunnelStage) => void` prop.

- [ ] **Step 1: Write the failing test for the drill-down query**

`ui/app/queries/stageFailures.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { stageFailuresQuery } from "./stageFailures";

describe("stageFailuresQuery", () => {
  it("embeds the given route", () => {
    expect(stageFailuresQuery("/payments")).toContain("/payments");
  });
  it("filters to api-gateway WARN lines", () => {
    const q = stageFailuresQuery("/orders");
    expect(q).toContain('k8s.container.name == "api-gateway"');
    expect(q).toContain('loglevel == "WARN"');
  });
  it("strips embedded quotes from the route (injection guard)", () => {
    expect(stageFailuresQuery('/x"bad')).not.toContain('"bad"');
  });
});
```

- [ ] **Step 2: Run to verify it fails**

```bash
npm test -- queries/stageFailures
```
Expected: FAIL — module not found.

- [ ] **Step 3: Implement the query**

`ui/app/queries/stageFailures.ts`:
```ts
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
```

- [ ] **Step 4: Run to verify it passes**

```bash
npm test -- queries/stageFailures
```
Expected: PASS.

- [ ] **Step 5: Add row selection to `StageTable`**

Add an optional prop and wire it to `DataTable`'s row-click/selection API (confirm the exact prop name — `onRowClick` or `onRowSelectionChange` — against the `DataTable` `.d.ts`):
```tsx
// StageTable signature becomes:
export const StageTable = ({
  stages,
  onSelect,
}: {
  stages: FunnelStage[];
  onSelect?: (stage: FunnelStage) => void;
}) => (
  <div data-testid="stage-table">
    <DataTable data={stages} columns={columns}>
      {/* If DataTable exposes onRowClick(row), call onSelect?.(row.original ?? row). */}
    </DataTable>
  </div>
);
```
Use the table's documented selection/click callback to invoke `onSelect`. If the installed `DataTable` has no row-click callback, render each row's Stage cell as a Strato `Button` (variant subtle) that calls `onSelect(stage)` — keep the five columns intact.

- [ ] **Step 6: Implement the drill-down panel**

`ui/app/components/StageDrillDown.tsx`:
```tsx
import React from "react";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Heading, Paragraph } from "@dynatrace/strato-components/typography";
import { useDqlQuery } from "../hooks/useDqlQuery";
import { QueryState } from "./QueryState";
import { stageFailuresQuery } from "../queries/stageFailures";
import type { FunnelStage } from "../utils/funnel";

interface FailureRecord {
  timestamp: string;
  content: string;
}

export const StageDrillDown = ({ stage }: { stage: FunnelStage }) => {
  const { records, error, isLoading } = useDqlQuery<FailureRecord>(
    stageFailuresQuery(stage.key),
  );
  return (
    <Flex flexDirection="column" gap={8} data-testid="stage-drilldown">
      <Heading level={4}>
        Recent failures — {stage.label} ({stage.key})
      </Heading>
      <QueryState
        isLoading={isLoading}
        error={error}
        records={records}
        emptyMessage="No recent failures."
      >
        <Flex flexDirection="column" gap={4}>
          {records.map((r, i) => (
            <Paragraph key={i}>
              {String(r.timestamp)} — {String(r.content)}
            </Paragraph>
          ))}
        </Flex>
      </QueryState>
    </Flex>
  );
};
```

- [ ] **Step 7: Wire selection into the page**

In `OrderFunnelPage.tsx`: add `const [selected, setSelected] = React.useState<FunnelStage | null>(null);`, pass `onSelect={setSelected}` to `<StageTable>`, and render `{selected && <StageDrillDown stage={selected} />}` after the table (inside the `<QueryState>` children).

- [ ] **Step 8: Build, test, commit**

```bash
npm test
npm run build
git add ui/app
git commit -m "feat: stage drill-down with recent-failures query"
```

---

### Task 8: Extensibility README

**Files:**
- Modify: `dt-apps/order-funnel-health/README.md`

**Interfaces:** none (docs).

- [ ] **Step 1: Rewrite the README**

Replace the generated template README. Cover, with the funnel page as the reference example:
- What the app is (a reusable Dynatrace custom-app scaffold + an Order Funnel Health worked example) and the tenant it targets (`asn8731h.sprint`).
- Project layout: `ui/app/{pages,components,hooks,queries,utils}`.
- **"How to add a new page"** recipe: clone `ui/app/pages/StarterPage.tsx`, add a `<Route>` in `ui/app/App.tsx`, add an `AppHeader.NavItem` in `ui/app/components/Header.tsx`.
- **"How to add a new query + tile"** recipe: add a string fn to `ui/app/queries/`, call `useDqlQuery(yourQuery())`, wrap render in `<QueryState>` — point at `OrderFunnelPage.tsx` as the reference.
- Testing: `npm test` (vitest); the pure helpers in `ui/app/utils/` are the unit-tested seam.
- Local dev (`npm run start`) and deploy (`npm run deploy`) commands; note `environmentUrl` in `app.config.json` must point at the target tenant.
- A pointer to `SCAFFOLD_NOTES.md`.
- A "Possible next extensions" line (e.g. a `TimeframeSelector` from `@dynatrace/strato-components-preview/filters`, jump-to-traces links) so the scaffold's growth path is explicit.

- [ ] **Step 2: Commit**

```bash
git add README.md
git commit -m "docs: scaffold usage and extension recipes"
```

---

### Task 9: Deploy to the tenant (human-driven — interactive OAuth)

**Files:**
- Modify: `dt-apps/order-funnel-health/app.config.json` (`environmentUrl`)

> This task needs an interactive browser OAuth to the tenant and cannot run unattended. The controller hands the commands to the human operator.

- [ ] **Step 1: Point the app at the tenant**

Set `environmentUrl` in `app.config.json` to `https://asn8731h.sprint.apps.dynatracelabs.com`.

- [ ] **Step 2: Deploy**

```bash
cd dt-apps/order-funnel-health
npm run deploy
```
Complete the `dt-app` OAuth prompt in the browser. Expected: deploy succeeds and prints the app URL.

- [ ] **Step 3: Verify in the launcher**

Open the printed URL; confirm the Order Funnel page loads with live data (~0% conversion, five red stages) and the Starter page is reachable from nav.

- [ ] **Step 4: Record the deployed URL + config**

```bash
git add app.config.json README.md
git commit -m "chore: target sprint tenant and record deployed app URL"
```

---

## Self-Review

**Spec coverage:**
- Scaffold (toolkit, routing+nav, folder structure) → Tasks 1 (done), 2. ✓
- Reusable primitives (`useDqlQuery` wrapping `useDql`, `<QueryState>`, `queries/` module) → Tasks 4, 5. ✓
- Pure funnel logic + testing pattern (vitest) → Task 3. ✓
- Validated funnel DQL → Task 4. ✓
- Funnel views (conversion KPI, chart, stage table) → Task 6. ✓
- Drill-down + recent failures → Task 7. ✓
- Starter-page stub → Task 2. ✓
- Extensibility README recipes → Task 8. ✓
- Error/empty/loading handling → Task 5 (`<QueryState>`), consumed in Tasks 6–7. ✓
- Deploy → Task 9. ✓

**Placeholder scan:** No "TBD"/"implement later". The "verify the Strato import subpath / DataTable column API against `.d.ts`" notes are deliberate framework-reconciliation instructions, each with concrete fallback code present — not placeholders. The `TimeframeSelector` is intentionally deferred to the README's "next extensions" (v1 relies on the environment default timeframe, matching the scaffold's own example query) — a scoping decision, not a gap.

**Type consistency:** `FunnelStage`/`FunnelRouteRow`/`buildFunnel`/`overallConversion`/`successRate` (Task 3) are used with identical signatures in Tasks 6–7. `funnelQuery()` (Task 4) and `stageFailuresQuery(route)` (Task 7) match their consumers. `useDqlQuery<T>` returns `{ records, error, isLoading, refetch }` (Task 5), and `<QueryState>` consumes `records` — consistent across Tasks 6–7. `StageTable` gains `onSelect` in Task 7, consumed by the page. ✓
