# Order Remediation Console — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a "Remediation" tab where operators work a queue of 5xx failures + declined payments, writing each action back to Grail as `orderxray.order.remediation` bizevents, with SLA / backlog / recovered-revenue KPIs computed from those events.

**Architecture:** Pure event-sourced on Grail. Two queue queries (5xx from logs, declines from bizevents) are merged client-side with the latest remediation event per `ref.id` (`order:<id>` for declines, `trace:<tid>` for 5xx). Writes go through a server-side app function (`storage:events:write`). Current state = latest event; metrics = pure transforms over the merged items. Optimistic overlay hides ingest latency.

**Tech Stack:** dt-app (Vite), React 18 + TypeScript, Strato, `@dynatrace-sdk/react-hooks` (`useDql`, app-state), `@dynatrace-sdk/app-utils` (`functions.call`), `@dynatrace-sdk/http-client` (in the function), vitest, precompiled Tailwind.

## Global Constraints

- App id `my.order.funnel.health`, name "Order X-Ray", `environmentUrl` `https://asn8731h.sprint.apps.dynatracelabs.com` (no trailing slash).
- **Bump `app.version` in `app.config.json` for every deploy** or it 400s on a checksum conflict. Current: `0.25.3` → deploy as `0.26.0`.
- Scope `storage:events:write` is already granted (used by `ingest-investigation`). No new scope needed.
- Build/deploy via `npm run build` / `npm run deploy` (these precompile Tailwind first). Tests via `npm test`.
- DQL timeframe is embedded in each query's `from:` via a `clause` arg (e.g. `from:now()-1h`); never via a provider.
- Ingest is async (~seconds to queryable) — every write path must optimistically update local state.
- All new arbitrary Tailwind colors must already exist in the codebase palette (`#3a4254`, `#1a2233`, `#8a96ab`, `#cdd7ea`, `#2d7d46`, `#c4314b`, `#5edc8a`, `#9bb4ff`) or be added via inline `style`.

---

### Task 1: Pure remediation transforms (TDD)

**Files:**
- Create: `ui/app/utils/remediation.ts`
- Test: `ui/app/utils/remediation.test.ts`

**Interfaces:**
- Consumes: `toNum` from `ui/app/utils/orders.ts`.
- Produces:
  - Types `RemediationStatus = "new" | "acked" | "resolved"`, `RemediationReason = "failed_5xx" | "declined"`, `RemediationOutcome = "resolved" | "refunded" | "escalated" | "wontfix"`, `SlaTarget = { pct: number; windowMin: number }`.
  - Row types `FailureRow`, `DeclineRow`, `RemediationEventRow`.
  - `QueueItem`, `RemediationState`, `RemediationKpis` interfaces.
  - `parseQueue(failures: FailureRow[], declines: DeclineRow[]): QueueItem[]`
  - `stateByRef(rows: RemediationEventRow[]): Map<string, RemediationState>`
  - `mergeRemediation(items: QueueItem[], state: Map<string, RemediationState>): QueueItem[]`
  - `resolveTimeMs(it: QueueItem): number | null`
  - `remediationKpis(items: QueueItem[], target: SlaTarget, nowMs: number): RemediationKpis`

- [ ] **Step 1: Write the failing test**

Create `ui/app/utils/remediation.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import {
  parseQueue,
  stateByRef,
  mergeRemediation,
  resolveTimeMs,
  remediationKpis,
  type FailureRow,
  type DeclineRow,
  type RemediationEventRow,
  type QueueItem,
} from "./remediation";

const failRow: FailureRow = {
  refId: "trace:abc",
  tid: "abc",
  user: "u-bob",
  failureTime: "2026-06-23T10:00:00.000Z",
  reason: "failed_5xx",
};
const declineRow: DeclineRow = {
  refId: "order:123",
  orderId: "123",
  value: "39.96",
  failureTime: "2026-06-23T10:05:00.000Z",
  reason: "declined",
};

describe("parseQueue", () => {
  it("normalizes both sources to QueueItem with status new", () => {
    const items = parseQueue([failRow], [declineRow]);
    expect(items).toHaveLength(2);
    const fail = items.find((i) => i.refId === "trace:abc")!;
    expect(fail.reason).toBe("failed_5xx");
    expect(fail.orderId).toBeNull();
    expect(fail.traceId).toBe("abc");
    expect(fail.value).toBeNull();
    expect(fail.customer).toBe("u-bob");
    expect(fail.status).toBe("new");
    const dec = items.find((i) => i.refId === "order:123")!;
    expect(dec.reason).toBe("declined");
    expect(dec.orderId).toBe(123);
    expect(dec.value).toBe(39.96);
    expect(dec.status).toBe("new");
  });
});

describe("stateByRef + mergeRemediation", () => {
  it("applies the latest event state onto matching items", () => {
    const events: RemediationEventRow[] = [
      {
        refId: "order:123",
        status: "resolved",
        owner: "alice",
        outcome: "refunded",
        reason: "declined",
        lastAt: "2026-06-23T10:20:00.000Z",
      },
    ];
    const state = stateByRef(events);
    const merged = mergeRemediation(parseQueue([failRow], [declineRow]), state);
    const dec = merged.find((i) => i.refId === "order:123")!;
    expect(dec.status).toBe("resolved");
    expect(dec.owner).toBe("alice");
    expect(dec.outcome).toBe("refunded");
    expect(dec.resolvedAt).toBe("2026-06-23T10:20:00.000Z");
    const fail = merged.find((i) => i.refId === "trace:abc")!;
    expect(fail.status).toBe("new"); // untouched
  });

  it("acked state has null resolvedAt", () => {
    const state = stateByRef([
      { refId: "trace:abc", status: "acked", owner: "bob", outcome: null, reason: "failed_5xx", lastAt: "2026-06-23T10:02:00.000Z" },
    ]);
    expect(state.get("trace:abc")!.status).toBe("acked");
    expect(state.get("trace:abc")!.resolvedAt).toBeNull();
  });
});

describe("resolveTimeMs", () => {
  it("returns elapsed ms for resolved items, null otherwise", () => {
    const item: QueueItem = {
      refId: "order:1", reason: "declined", orderId: 1, traceId: "", value: 10,
      customer: null, failureTime: "2026-06-23T10:00:00.000Z", status: "resolved",
      owner: "a", outcome: "resolved", resolvedAt: "2026-06-23T10:10:00.000Z",
    };
    expect(resolveTimeMs(item)).toBe(600_000);
    expect(resolveTimeMs({ ...item, status: "acked", resolvedAt: null })).toBeNull();
  });
});

describe("remediationKpis", () => {
  const base: QueueItem = {
    refId: "x", reason: "declined", orderId: 1, traceId: "", value: 100,
    customer: null, failureTime: "2026-06-23T10:00:00.000Z", status: "new",
    owner: null, outcome: null, resolvedAt: null,
  };
  const now = Date.parse("2026-06-23T11:00:00.000Z");

  it("computes sla, backlog, oldest age, recovered and at-risk value", () => {
    const items: QueueItem[] = [
      { ...base, refId: "a", value: 100, status: "resolved", outcome: "refunded", failureTime: "2026-06-23T10:00:00.000Z", resolvedAt: "2026-06-23T10:10:00.000Z" }, // 10 min
      { ...base, refId: "b", value: 50, status: "resolved", outcome: "resolved", failureTime: "2026-06-23T10:00:00.000Z", resolvedAt: "2026-06-23T10:50:00.000Z" }, // 50 min
      { ...base, refId: "c", value: 30, status: "new", failureTime: "2026-06-23T10:30:00.000Z" }, // open 30 min
    ];
    const k = remediationKpis(items, { pct: 95, windowMin: 30 }, now);
    expect(k.resolvedCount).toBe(2);
    expect(k.slaPct).toBe(50); // 1 of 2 within 30 min
    expect(k.slaMet).toBe(false);
    expect(k.backlogOpen).toBe(1);
    expect(k.oldestAgeMs).toBe(30 * 60_000);
    expect(k.recoveredValue).toBe(150);
    expect(k.atRiskValue).toBe(180);
  });

  it("is green with no resolved items (100% vacuously, target met)", () => {
    const k = remediationKpis([{ ...base, status: "new" }], { pct: 95, windowMin: 30 }, now);
    expect(k.slaPct).toBe(100);
    expect(k.slaMet).toBe(true);
    expect(k.backlogOpen).toBe(1);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- remediation`
Expected: FAIL — `Cannot find module './remediation'`.

- [ ] **Step 3: Write the implementation**

Create `ui/app/utils/remediation.ts`:

```ts
import { toNum } from "./orders";

export type RemediationStatus = "new" | "acked" | "resolved";
export type RemediationReason = "failed_5xx" | "declined";
export type RemediationOutcome = "resolved" | "refunded" | "escalated" | "wontfix";

export interface SlaTarget {
  pct: number;
  windowMin: number;
}

// Raw row from failuresQueueQuery().
export interface FailureRow {
  refId: string;
  tid: string;
  user: string | null;
  failureTime: string;
  reason: string;
}

// Raw row from declinesQueueQuery().
export interface DeclineRow {
  refId: string;
  orderId: number | string;
  value: number | string | null;
  failureTime: string;
  reason: string;
}

// Raw row from remediationEventsQuery() — already the latest event per ref.id.
export interface RemediationEventRow {
  refId: string;
  status: string;
  owner: string | null;
  outcome: string | null;
  reason: string | null;
  lastAt: string;
}

export interface QueueItem {
  refId: string;
  reason: RemediationReason;
  orderId: number | null;
  traceId: string;
  value: number | null;
  customer: string | null;
  failureTime: string;
  status: RemediationStatus;
  owner: string | null;
  outcome: RemediationOutcome | null;
  resolvedAt: string | null;
}

export interface RemediationState {
  status: "acked" | "resolved";
  owner: string | null;
  outcome: RemediationOutcome | null;
  lastAt: string;
  resolvedAt: string | null;
}

export interface RemediationKpis {
  slaPct: number;
  slaMet: boolean;
  resolvedCount: number;
  backlogOpen: number;
  oldestAgeMs: number;
  recoveredValue: number;
  atRiskValue: number;
}

export function parseQueue(failures: FailureRow[], declines: DeclineRow[]): QueueItem[] {
  const fromFail = failures.map<QueueItem>((r) => ({
    refId: String(r.refId),
    reason: "failed_5xx",
    orderId: null,
    traceId: String(r.tid),
    value: null,
    customer: r.user ?? null,
    failureTime: String(r.failureTime),
    status: "new",
    owner: null,
    outcome: null,
    resolvedAt: null,
  }));
  const fromDecline = declines.map<QueueItem>((r) => ({
    refId: String(r.refId),
    reason: "declined",
    orderId: toNum(r.orderId),
    traceId: "",
    value: toNum(r.value),
    customer: null,
    failureTime: String(r.failureTime),
    status: "new",
    owner: null,
    outcome: null,
    resolvedAt: null,
  }));
  return [...fromFail, ...fromDecline];
}

export function stateByRef(rows: RemediationEventRow[]): Map<string, RemediationState> {
  const m = new Map<string, RemediationState>();
  for (const r of rows) {
    const status: "acked" | "resolved" = r.status === "resolved" ? "resolved" : "acked";
    m.set(String(r.refId), {
      status,
      owner: r.owner ?? null,
      outcome: (r.outcome as RemediationOutcome | null) ?? null,
      lastAt: String(r.lastAt),
      resolvedAt: status === "resolved" ? String(r.lastAt) : null,
    });
  }
  return m;
}

export function mergeRemediation(
  items: QueueItem[],
  state: Map<string, RemediationState>,
): QueueItem[] {
  return items.map((it) => {
    const s = state.get(it.refId);
    if (!s) return it;
    return { ...it, status: s.status, owner: s.owner, outcome: s.outcome, resolvedAt: s.resolvedAt };
  });
}

export function resolveTimeMs(it: QueueItem): number | null {
  if (it.status !== "resolved" || !it.resolvedAt) return null;
  const start = Date.parse(it.failureTime);
  const end = Date.parse(it.resolvedAt);
  if (Number.isNaN(start) || Number.isNaN(end)) return null;
  return Math.max(0, end - start);
}

export function remediationKpis(
  items: QueueItem[],
  target: SlaTarget,
  nowMs: number,
): RemediationKpis {
  const resolved = items.filter((i) => i.status === "resolved");
  const open = items.filter((i) => i.status !== "resolved");
  const windowMs = target.windowMin * 60_000;
  const within = resolved.filter((i) => {
    const rt = resolveTimeMs(i);
    return rt !== null && rt <= windowMs;
  }).length;
  const slaPct = resolved.length > 0 ? (within / resolved.length) * 100 : 100;
  const oldestAgeMs = open.reduce((mx, i) => {
    const age = nowMs - Date.parse(i.failureTime);
    return Number.isNaN(age) ? mx : Math.max(mx, age);
  }, 0);
  const recoveredValue = resolved
    .filter((i) => i.outcome === "resolved" || i.outcome === "refunded")
    .reduce((s, i) => s + (i.value ?? 0), 0);
  const atRiskValue = items.reduce((s, i) => s + (i.value ?? 0), 0);
  return {
    slaPct,
    slaMet: slaPct >= target.pct,
    resolvedCount: resolved.length,
    backlogOpen: open.length,
    oldestAgeMs,
    recoveredValue,
    atRiskValue,
  };
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test -- remediation`
Expected: PASS (all describe blocks green).

- [ ] **Step 5: Commit**

```bash
git add ui/app/utils/remediation.ts ui/app/utils/remediation.test.ts
git commit -m "feat: pure remediation transforms (queue parse, state merge, KPIs)"
```

---

### Task 2: Queue + events DQL

**Files:**
- Modify: `ui/app/queries/orders.ts` (append three functions)

**Interfaces:**
- Produces: `failuresQueueQuery(clause: string): string`, `declinesQueueQuery(clause: string): string`, `remediationEventsQuery(clause: string): string`. All three were validated live against tenant `asn8731h.sprint`.

- [ ] **Step 1: Append the three query builders**

Add to the end of `ui/app/queries/orders.ts`:

```ts
// Remediation queue — 5xx failures from the gateway logs (no order id exists at
// failure time, so keyed by trace: ref). One row per failed trace.
export function failuresQueueQuery(clause: string): string {
  return `fetch logs, ${clause}
| filter k8s.container.name == "api-gateway" and startsWith(content, "{")
| parse content, "JSON:o"
| fieldsAdd st = toLong(o[status]), pth = o[path], tid = o[trace_id], usr = o[user_id]
| filter contains(pth, "/orders") and st >= 500 and isNotNull(tid)
| summarize failureTime = min(timestamp), user = takeFirst(usr), by:{ tid }
| fieldsAdd refId = concat("trace:", tid), reason = "failed_5xx"
| sort failureTime desc
| limit 200`;
}

// Remediation queue — declined payments from bizevents (keyed by order: ref).
export function declinesQueueQuery(clause: string): string {
  return `fetch bizevents, ${clause}
| filter event.type == "payment.attempt" and \`payment.status\` == "declined" and isNotNull(\`payment.order_id_req\`)
| summarize failureTime = min(timestamp), value = takeMax(toDouble(\`payment.amount\`)), by:{ orderId = toLong(\`payment.order_id_req\`) }
| fieldsAdd refId = concat("order:", toString(orderId)), reason = "declined"
| sort failureTime desc
| limit 200`;
}

// Latest remediation event per ref.id (sort desc + takeFirst = the latest row).
export function remediationEventsQuery(clause: string): string {
  return `fetch bizevents, ${clause}
| filter event.type == "orderxray.order.remediation" and isNotNull(\`ref.id\`)
| sort timestamp desc
| summarize status = takeFirst(\`remediation.status\`), owner = takeFirst(\`remediation.owner\`), outcome = takeFirst(\`remediation.outcome\`), reason = takeFirst(\`remediation.reason\`), lastAt = takeFirst(timestamp), by:{ refId = \`ref.id\` }
| limit 1000`;
}
```

- [ ] **Step 2: Type-check**

Run: `npm run build`
Expected: `Done.` (no TypeScript errors).

- [ ] **Step 3: Commit**

```bash
git add ui/app/queries/orders.ts
git commit -m "feat: remediation queue + events DQL"
```

---

### Task 3: Extend preferences (operator + SLA target)

**Files:**
- Modify: `ui/app/hooks/usePreferences.ts:5-7` (the `Prefs` interface)

**Interfaces:**
- Consumes: existing `usePreferences()`.
- Produces: `Prefs` now includes `operator?: string`, `slaPct?: number`, `slaWindowMin?: number`.

- [ ] **Step 1: Extend the Prefs interface**

Replace the `Prefs` interface in `ui/app/hooks/usePreferences.ts`:

```ts
export interface Prefs {
  onboarded?: boolean;
  operator?: string;
  slaPct?: number;
  slaWindowMin?: number;
}
```

- [ ] **Step 2: Type-check**

Run: `npm run build`
Expected: `Done.`

- [ ] **Step 3: Commit**

```bash
git add ui/app/hooks/usePreferences.ts
git commit -m "feat: add operator + SLA target to per-user prefs"
```

---

### Task 4: Remediation ingest app function

**Files:**
- Create: `api/remediate.function.ts`

**Interfaces:**
- Produces: a default-export function accepting `RemediationPayload` and returning `{ ok: boolean; status: number; detail?: string }`. Ingests one `orderxray.order.remediation` bizevent.

- [ ] **Step 1: Scaffold the function file**

Run: `npx dt-app function create remediate --non-interactive --skip-tests`
Expected: creates `api/remediate.function.ts` with a `Hello world` stub.

- [ ] **Step 2: Replace with the ingest implementation**

Overwrite `api/remediate.function.ts`:

```ts
import { httpClient } from "@dynatrace-sdk/http-client";

interface RemediationPayload {
  refId: string;
  orderId: number | null;
  traceId: string;
  reason: string;
  status: "acked" | "resolved";
  outcome: string | null;
  owner: string;
  note: string | null;
  refundAmount: number | null;
  value: number | null;
}

interface ResponseLike {
  status?: number;
  body?: (t?: string) => unknown;
}

// Server-side (AppEngine) so it can ingest with the app's storage:events:write.
// Writes one orderxray.order.remediation bizevent into Grail.
export default async function (payload: RemediationPayload) {
  try {
    const res = await httpClient.send({
      url: "/platform/classic/environment-api/v2/bizevents/ingest",
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: {
        "event.provider": "order-xray-app",
        "event.type": "orderxray.order.remediation",
        "ref.id": payload.refId,
        "order.id": payload.orderId,
        "trace_id": payload.traceId,
        "remediation.reason": payload.reason,
        "remediation.status": payload.status,
        "remediation.outcome": payload.outcome,
        "remediation.owner": payload.owner,
        "remediation.note": payload.note,
        "remediation.refund_amount": payload.refundAmount,
        "order.value": payload.value,
      },
    });
    return { ok: true, status: res.status };
  } catch (e) {
    const err = e as { message?: string; response?: ResponseLike };
    let detail = err?.message ?? String(e);
    try {
      const b = err.response?.body?.("json") ?? err.response?.body?.("text");
      if (b) detail += ` — ${typeof b === "string" ? b : JSON.stringify(b)}`;
    } catch {
      /* ignore */
    }
    return { ok: false, status: err.response?.status ?? 0, detail };
  }
}
```

- [ ] **Step 3: Verify it bundles**

Run: `npm run build`
Expected: `Done.`; `dist/api/remediate.js` exists (`ls dist/api/`).

- [ ] **Step 4: Commit**

```bash
git add api/remediate.function.ts
git commit -m "feat: remediate app function ingests remediation bizevent"
```

---

### Task 5: Write helper

**Files:**
- Create: `ui/app/remediation.ts`

**Interfaces:**
- Consumes: `functions.call` from `@dynatrace-sdk/app-utils`.
- Produces: `RemediationWrite` type and `markRemediation(payload: RemediationWrite): Promise<void>` (throws on failure with the function's detail).

- [ ] **Step 1: Write the helper**

Create `ui/app/remediation.ts`:

```ts
import { functions } from "@dynatrace-sdk/app-utils";

export interface RemediationWrite {
  refId: string;
  orderId: number | null;
  traceId: string;
  reason: string;
  status: "acked" | "resolved";
  outcome: string | null;
  owner: string;
  note: string | null;
  refundAmount: number | null;
  value: number | null;
}

// Calls the server-side `remediate` function (which ingests the bizevent).
export async function markRemediation(payload: RemediationWrite): Promise<void> {
  const res = await functions.call("remediate", { data: payload });
  const result = (await res.json()) as { ok?: boolean; status?: number; detail?: string };
  if (!result?.ok) {
    throw new Error(result?.detail ?? `Remediation write failed (HTTP ${result?.status ?? res.status})`);
  }
}
```

- [ ] **Step 2: Type-check**

Run: `npm run build`
Expected: `Done.`

- [ ] **Step 3: Commit**

```bash
git add ui/app/remediation.ts
git commit -m "feat: markRemediation write helper"
```

---

### Task 6: useRemediation hook

**Files:**
- Create: `ui/app/hooks/useRemediation.ts`

**Interfaces:**
- Consumes: `useDqlQuery`; `failuresQueueQuery`, `declinesQueueQuery`, `remediationEventsQuery`; `parseQueue`, `stateByRef`, `mergeRemediation` and row types.
- Produces: `useRemediation(clause: string): { items: QueueItem[]; error: Error | null; isLoading: boolean; refetch: () => void }`.

- [ ] **Step 1: Write the hook**

Create `ui/app/hooks/useRemediation.ts`:

```ts
import { useMemo } from "react";
import { useDqlQuery } from "./useDqlQuery";
import {
  failuresQueueQuery,
  declinesQueueQuery,
  remediationEventsQuery,
} from "../queries/orders";
import {
  parseQueue,
  stateByRef,
  mergeRemediation,
  type FailureRow,
  type DeclineRow,
  type RemediationEventRow,
  type QueueItem,
} from "../utils/remediation";

export interface UseRemediationResult {
  items: QueueItem[];
  error: Error | null;
  isLoading: boolean;
  refetch: () => void;
}

export function useRemediation(clause: string): UseRemediationResult {
  const failQ = useDqlQuery<FailureRow>(failuresQueueQuery(clause));
  const decQ = useDqlQuery<DeclineRow>(declinesQueueQuery(clause));
  const evQ = useDqlQuery<RemediationEventRow>(remediationEventsQuery(clause));

  const items = useMemo(
    () => mergeRemediation(parseQueue(failQ.records, decQ.records), stateByRef(evQ.records)),
    [failQ.records, decQ.records, evQ.records],
  );

  return {
    items,
    error: failQ.error ?? decQ.error ?? evQ.error,
    isLoading: failQ.isLoading || decQ.isLoading || evQ.isLoading,
    refetch: () => {
      failQ.refetch();
      decQ.refetch();
      evQ.refetch();
    },
  };
}
```

- [ ] **Step 2: Type-check**

Run: `npm run build`
Expected: `Done.`

- [ ] **Step 3: Commit**

```bash
git add ui/app/hooks/useRemediation.ts
git commit -m "feat: useRemediation hook (queue + events merge)"
```

---

### Task 7: KPI strip component

**Files:**
- Create: `ui/app/components/RemediationKpis.tsx`

**Interfaces:**
- Consumes: `remediationKpis`, `QueueItem`, `SlaTarget` from `../utils/remediation`.
- Produces: `RemediationKpis` component — props `{ items: QueueItem[]; target: SlaTarget }`.

- [ ] **Step 1: Write the component**

Create `ui/app/components/RemediationKpis.tsx`:

```ts
import React from "react";
import { remediationKpis, type QueueItem, type SlaTarget } from "../utils/remediation";

const Card = ({ label, value, accent }: { label: string; value: string; accent?: string }) => (
  <div className="flex-1 min-w-[150px] rounded-lg border border-[#3a4254] px-3.5 py-2.5">
    <div className="text-xs text-[#8a96ab]">{label}</div>
    <div className={`text-[22px] font-semibold ${accent ?? ""}`}>{value}</div>
  </div>
);

const fmtAge = (ms: number): string => {
  if (ms <= 0) return "—";
  const min = Math.floor(ms / 60000);
  if (min < 60) return `${min}m`;
  return `${Math.floor(min / 60)}h ${min % 60}m`;
};

export const RemediationKpis = ({ items, target }: { items: QueueItem[]; target: SlaTarget }) => {
  const k = remediationKpis(items, target, Date.now());
  return (
    <div className="flex flex-wrap gap-3" data-testid="remediation-kpis">
      <Card
        label={`Resolve SLA (${target.pct}% < ${target.windowMin}m)`}
        value={`${k.slaPct.toFixed(0)}%`}
        accent={k.slaMet ? "text-[#2d7d46]" : "text-[#c4314b]"}
      />
      <Card label="Backlog (open)" value={String(k.backlogOpen)} />
      <Card label="Oldest open" value={fmtAge(k.oldestAgeMs)} />
      <Card
        label="Recovered $"
        value={`$${k.recoveredValue.toLocaleString(undefined, { maximumFractionDigits: 0 })}`}
        accent="text-[#5edc8a]"
      />
      <Card
        label="At-risk $"
        value={`$${k.atRiskValue.toLocaleString(undefined, { maximumFractionDigits: 0 })}`}
      />
    </div>
  );
};
```

- [ ] **Step 2: Type-check & commit**

Run: `npm run build` → Expected `Done.`

```bash
git add ui/app/components/RemediationKpis.tsx
git commit -m "feat: remediation KPI strip"
```

---

### Task 8: Queue table component

**Files:**
- Create: `ui/app/components/RemediationQueue.tsx`

**Interfaces:**
- Consumes: `DataTable` from `@dynatrace/strato-components-preview/tables`; `QueueItem`.
- Produces: `RemediationQueue` component — props `{ items: QueueItem[]; onSelect: (it: QueueItem) => void }`.

- [ ] **Step 1: Write the component**

Create `ui/app/components/RemediationQueue.tsx`:

```ts
import React from "react";
import { DataTable } from "@dynatrace/strato-components-preview/tables";
import type { QueueItem } from "../utils/remediation";

const ageMin = (iso: string): string => {
  const ms = Date.now() - Date.parse(iso);
  if (Number.isNaN(ms)) return "—";
  const m = Math.floor(ms / 60000);
  return m < 60 ? `${m}m` : `${Math.floor(m / 60)}h${m % 60}m`;
};

const statusLabel = (it: QueueItem): string =>
  it.status === "resolved" ? `resolved · ${it.outcome ?? ""}` : it.status;

const columns = [
  {
    id: "reason",
    header: "Reason",
    accessor: (r: QueueItem) => (r.reason === "failed_5xx" ? "5xx" : "declined"),
  },
  {
    id: "ref",
    header: "Order / Trace",
    accessor: (r: QueueItem) => (r.orderId !== null ? `#${r.orderId}` : r.traceId.slice(0, 10)),
  },
  {
    id: "value",
    header: "Value",
    accessor: (r: QueueItem) => (r.value === null ? "—" : `$${r.value.toFixed(2)}`),
  },
  { id: "customer", header: "Customer", accessor: (r: QueueItem) => r.customer ?? "—" },
  { id: "age", header: "Age", accessor: (r: QueueItem) => ageMin(r.failureTime) },
  { id: "status", header: "Status", accessor: statusLabel },
  { id: "owner", header: "Owner", accessor: (r: QueueItem) => r.owner ?? "—" },
];

export const RemediationQueue = ({
  items,
  onSelect,
}: {
  items: QueueItem[];
  onSelect: (it: QueueItem) => void;
}) => (
  <div data-testid="remediation-queue">
    <DataTable
      data={items}
      columns={columns}
      rowId={(r) => r.refId}
      interactiveRows
      onActiveRowChange={(activeRow) => {
        if (activeRow != null) {
          const it = items.find((i) => i.refId === activeRow);
          if (it) onSelect(it);
        }
      }}
    />
  </div>
);
```

- [ ] **Step 2: Type-check & commit**

Run: `npm run build` → Expected `Done.`

```bash
git add ui/app/components/RemediationQueue.tsx
git commit -m "feat: remediation queue table"
```

---

### Task 9: Detail panel with Ack / Resolve actions

**Files:**
- Create: `ui/app/components/RemediationDetail.tsx`

**Interfaces:**
- Consumes: `markRemediation`/`RemediationWrite` from `../remediation`; `showToast`; `QueueItem`, `RemediationOutcome`.
- Produces: `RemediationDetail` component — props `{ item: QueueItem; operator: string; onActed: (refId: string, patch: { status: "acked" | "resolved"; owner: string; outcome: RemediationOutcome | null }) => void }`.

- [ ] **Step 1: Write the component**

Create `ui/app/components/RemediationDetail.tsx`:

```ts
import React, { useState } from "react";
import { showToast } from "@dynatrace/strato-components-preview/notifications";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Heading, Paragraph, Text } from "@dynatrace/strato-components/typography";
import { markRemediation } from "../remediation";
import type { QueueItem, RemediationOutcome } from "../utils/remediation";

const linkBtn =
  "cursor-pointer rounded-md border border-[#3a4254] bg-[#1a2233] px-2.5 py-1.5 text-[#9bb4ff]";

const OUTCOMES: RemediationOutcome[] = ["resolved", "refunded", "escalated", "wontfix"];

const Row = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <Flex justifyContent="space-between" gap={16}>
    <Text>{label}</Text>
    {children}
  </Flex>
);

export const RemediationDetail = ({
  item,
  operator,
  onActed,
}: {
  item: QueueItem;
  operator: string;
  onActed: (
    refId: string,
    patch: { status: "acked" | "resolved"; owner: string; outcome: RemediationOutcome | null },
  ) => void;
}) => {
  const [note, setNote] = useState("");
  const [outcome, setOutcome] = useState<RemediationOutcome>("resolved");
  const [refund, setRefund] = useState("");
  const [busy, setBusy] = useState(false);

  const write = async (status: "acked" | "resolved", out: RemediationOutcome | null) => {
    setBusy(true);
    try {
      await markRemediation({
        refId: item.refId,
        orderId: item.orderId,
        traceId: item.traceId,
        reason: item.reason,
        status,
        outcome: out,
        owner: operator,
        note: note.trim() || null,
        refundAmount: out === "refunded" && refund ? Number(refund) : null,
        value: item.value,
      });
      onActed(item.refId, { status, owner: operator, outcome: out });
      showToast({
        title: status === "acked" ? "Acknowledged" : "Resolved",
        message: `${item.refId} written to Grail`,
        type: "success",
      });
    } catch (e) {
      showToast({
        title: "Write failed",
        message: e instanceof Error ? e.message : String(e),
        type: "critical",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-lg border border-[#3a4254] p-4" data-testid="remediation-detail">
      <Flex flexDirection="column" gap={12}>
        <Heading level={4}>
          {item.orderId !== null ? `Order ${item.orderId}` : `Trace ${item.traceId.slice(0, 12)}`}
        </Heading>
        <Flex flexDirection="column" gap={4}>
          <Row label="Reason"><Text>{item.reason === "failed_5xx" ? "Failed 5xx" : "Declined"}</Text></Row>
          <Row label="Value"><Text>{item.value === null ? "—" : `$${item.value.toFixed(2)}`}</Text></Row>
          <Row label="Customer"><Text>{item.customer ?? "—"}</Text></Row>
          <Row label="Status"><Text>{item.status}{item.owner ? ` · ${item.owner}` : ""}</Text></Row>
        </Flex>

        <textarea
          placeholder="Note (optional)…"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={2}
          style={{ background: "#1a2233", color: "#cdd7ea", border: "1px solid #3a4254", borderRadius: 6, padding: 8 }}
        />

        <Flex flexDirection="row" gap={8} alignItems="center">
          <button type="button" className={linkBtn} disabled={busy || item.status !== "new"} onClick={() => write("acked", null)}>
            Ack
          </button>
          <select
            value={outcome}
            onChange={(e) => setOutcome(e.target.value as RemediationOutcome)}
            style={{ background: "#1a2233", color: "#cdd7ea", border: "1px solid #3a4254", borderRadius: 6, padding: "5px 8px" }}
          >
            {OUTCOMES.map((o) => (
              <option key={o} value={o}>{o}</option>
            ))}
          </select>
          {outcome === "refunded" && (
            <input
              type="number"
              placeholder="refund $"
              value={refund}
              onChange={(e) => setRefund(e.target.value)}
              style={{ width: 90, background: "#1a2233", color: "#cdd7ea", border: "1px solid #3a4254", borderRadius: 6, padding: "5px 8px" }}
            />
          )}
          <button type="button" className={linkBtn} disabled={busy || item.status === "resolved"} onClick={() => write("resolved", outcome)}>
            Resolve
          </button>
        </Flex>
        {busy && <Paragraph style={{ color: "#8a96ab", fontSize: 12 }}>Writing…</Paragraph>}
      </Flex>
    </div>
  );
};
```

- [ ] **Step 2: Type-check & commit**

Run: `npm run build` → Expected `Done.`

```bash
git add ui/app/components/RemediationDetail.tsx
git commit -m "feat: remediation detail panel with Ack/Resolve actions"
```

---

### Task 10: Page, optimistic overlay, routing, nav

**Files:**
- Create: `ui/app/pages/RemediationPage.tsx`
- Modify: `ui/app/App.tsx` (import + route)
- Modify: `ui/app/components/Header.tsx` (nav link)

**Interfaces:**
- Consumes: `useRemediation`, `useTimeframe`, `usePreferences`, `RemediationKpis`, `RemediationQueue`, `RemediationDetail`, `QueryState`, `QueueItem`, `RemediationOutcome`, `SlaTarget`.
- Produces: `RemediationPage` (route `/remediation`).

- [ ] **Step 1: Write the page**

Create `ui/app/pages/RemediationPage.tsx`:

```ts
import React, { useMemo, useState } from "react";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Heading, Paragraph } from "@dynatrace/strato-components/typography";
import { QueryState } from "../components/QueryState";
import { RemediationKpis } from "../components/RemediationKpis";
import { RemediationQueue } from "../components/RemediationQueue";
import { RemediationDetail } from "../components/RemediationDetail";
import { useRemediation } from "../hooks/useRemediation";
import { usePreferences } from "../hooks/usePreferences";
import { useTimeframe } from "../timeframe";
import type { QueueItem, RemediationOutcome, SlaTarget } from "../utils/remediation";

type Override = { status: "acked" | "resolved"; owner: string; outcome: RemediationOutcome | null };

const fieldStyle: React.CSSProperties = {
  background: "#1a2233",
  color: "#cdd7ea",
  border: "1px solid #3a4254",
  borderRadius: 6,
  padding: "4px 8px",
};

export const RemediationPage = () => {
  const { tf } = useTimeframe();
  const { items, error, isLoading } = useRemediation(tf.clause);
  const { prefs, setPref } = usePreferences();
  const [selected, setSelected] = useState<QueueItem | null>(null);
  const [overrides, setOverrides] = useState<Map<string, Override>>(new Map());
  const [showResolved, setShowResolved] = useState(false);

  const operator = prefs.operator ?? "me";
  const target: SlaTarget = { pct: prefs.slaPct ?? 95, windowMin: prefs.slaWindowMin ?? 30 };

  const effective = useMemo(
    () =>
      items.map((it) => {
        const o = overrides.get(it.refId);
        return o
          ? { ...it, status: o.status, owner: o.owner, outcome: o.outcome, resolvedAt: o.status === "resolved" ? new Date().toISOString() : it.resolvedAt }
          : it;
      }),
    [items, overrides],
  );

  const visible = useMemo(
    () => (showResolved ? effective : effective.filter((i) => i.status !== "resolved")),
    [effective, showResolved],
  );

  const onActed = (refId: string, patch: Override) =>
    setOverrides((prev) => new Map(prev).set(refId, patch));

  return (
    <Flex flexDirection="column" padding={32} gap={16} data-testid="remediation-page">
      <Heading>Remediation Console</Heading>
      <Paragraph>
        Work the queue of failed (5xx) and declined orders ({tf.label.toLowerCase()}). Every Ack
        / Resolve writes an <code>orderxray.order.remediation</code> event to Grail; the KPIs are
        computed from those events.
      </Paragraph>

      <Flex flexDirection="row" gap={12} alignItems="center">
        <span style={{ color: "#8a96ab", fontSize: 12 }}>You</span>
        <input
          value={operator}
          onChange={(e) => setPref({ operator: e.target.value })}
          style={{ ...fieldStyle, width: 120 }}
        />
        <span style={{ color: "#8a96ab", fontSize: 12 }}>SLA</span>
        <input
          type="number"
          value={target.pct}
          onChange={(e) => setPref({ slaPct: Number(e.target.value) })}
          style={{ ...fieldStyle, width: 64 }}
        />
        <span style={{ color: "#8a96ab", fontSize: 12 }}>% within</span>
        <input
          type="number"
          value={target.windowMin}
          onChange={(e) => setPref({ slaWindowMin: Number(e.target.value) })}
          style={{ ...fieldStyle, width: 64 }}
        />
        <span style={{ color: "#8a96ab", fontSize: 12 }}>min</span>
        <label style={{ color: "#8a96ab", fontSize: 12, marginLeft: 12 }}>
          <input type="checkbox" checked={showResolved} onChange={(e) => setShowResolved(e.target.checked)} /> show resolved
        </label>
      </Flex>

      <QueryState isLoading={isLoading} error={error} records={visible} emptyMessage="Queue is clear — no open failures or declines in this window.">
        <RemediationKpis items={effective} target={target} />
        <div style={{ display: "flex", gap: 16, alignItems: "flex-start" }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <RemediationQueue items={visible} onSelect={setSelected} />
          </div>
          <div style={{ flex: "0 0 440px", position: "sticky", top: 16 }}>
            {selected ? (
              <RemediationDetail
                key={selected.refId}
                item={effective.find((i) => i.refId === selected.refId) ?? selected}
                operator={operator}
                onActed={onActed}
              />
            ) : (
              <div style={{ border: "1px dashed #3a4254", borderRadius: 8, padding: 16 }}>
                <Paragraph>Select a queue item to Ack or Resolve it.</Paragraph>
              </div>
            )}
          </div>
        </div>
      </QueryState>
    </Flex>
  );
};
```

- [ ] **Step 2: Add the route in `ui/app/App.tsx`**

Add the import next to the other page imports:

```ts
import { RemediationPage } from "./pages/RemediationPage";
```

Add the route inside `<Routes>` after the `/customers` route:

```tsx
            <Route path="/remediation" element={<RemediationPage />} />
```

- [ ] **Step 3: Add the nav link in `ui/app/components/Header.tsx`**

After the `Customers` nav item:

```tsx
        <AppHeader.NavItem as={Link} to="/remediation">
          Remediation
        </AppHeader.NavItem>
```

- [ ] **Step 4: Type-check**

Run: `npm run build`
Expected: `Done.` (fix any type errors — the page must use `const { items, error, isLoading } = useRemediation(tf.clause);`).

- [ ] **Step 5: Commit**

```bash
git add ui/app/pages/RemediationPage.tsx ui/app/App.tsx ui/app/components/Header.tsx
git commit -m "feat: Remediation Console page, route, and nav"
```

---

### Task 11: Bump version, deploy, verify end-to-end

**Files:**
- Modify: `app.config.json` (version)

- [ ] **Step 1: Bump the version**

In `app.config.json`, set `"version": "0.26.0"`.

- [ ] **Step 2: Run tests + build**

Run: `npm test` → Expected: all pass (incl. the new `remediation` suite).
Run: `npm run build` → Expected: `Done.`

- [ ] **Step 3: Deploy**

Run: `npm run deploy`
Expected: `Done.` and the deployed-app URL printed.

- [ ] **Step 4: Manual verification**

In the app (hard-refresh): open **Remediation**. Confirm the queue lists 5xx + declined items, KPIs render. Set "You" to your initials. Select an item → **Ack** (toast "Acknowledged", row flips to acked) → **Resolve** with an outcome (toast, row flips). Toggle "show resolved" to see it.

Then verify the event landed in Grail (Notebook or MCP):

```dql
fetch bizevents, from:now()-15m
| filter event.type == "orderxray.order.remediation"
| fields timestamp, `ref.id`, `remediation.status`, `remediation.outcome`, `remediation.owner`, `order.value`
| sort timestamp desc
```

After the ~seconds ingest latency, a hard-refresh should show the same state coming back from Grail (the override and the queried state agree). Confirm the SLA / Recovered-$ KPIs move when items resolve.

- [ ] **Step 5: Commit**

```bash
git add app.config.json
git commit -m "chore: deploy Remediation Console v0.26.0"
```

---

## Self-Review

**Spec coverage:** queue (5xx+declines, reason-tagged) → Tasks 2,6; event model + `ref.id` keying → Tasks 2,4; New/Acked/Resolved derivation → Task 1; owner/note/refund/value fields → Tasks 4,5,9; SLA(configurable)/backlog/recovered KPIs → Tasks 1,3,7,10; write path via function + optimistic overlay → Tasks 4,5,9,10; TDD transforms → Task 1; nav/route → Task 10; deploy+verify incl. Grail read-back → Task 11. All spec sections covered.

**Type consistency:** `QueueItem`, `RemediationState`, `SlaTarget`, `RemediationOutcome`, row types defined in Task 1 and consumed unchanged in Tasks 6–10. `markRemediation`/`RemediationWrite` (Task 5) field names match the function payload (Task 4) and the detail panel call (Task 9). `useRemediation` returns `{ items, error, isLoading, refetch }` (Task 6) and the page destructures exactly those (Task 10, clean line).

**Placeholder scan:** none — all steps contain full code. (Task 10 explicitly flags the one shim to remove and gives the clean replacement line.)
```
