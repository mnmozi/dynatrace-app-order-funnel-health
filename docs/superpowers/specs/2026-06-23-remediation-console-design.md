# Order Remediation Console — Design

**Date:** 2026-06-23
**App:** Order X-Ray (`my.order.funnel.health`), tenant `asn8731h.sprint`
**Status:** Approved design, pending implementation plan

## Purpose

Turn Order X-Ray from *inspect* into *operate*. When orders fail (5xx) or
payments decline, an operator works them through a triage queue; every action is
written back into Grail as a business event. The team's own remediation behavior
becomes first-class telemetry, so we can put a **resolve-time SLA**, a **backlog**
view, and a **recovered-revenue** number on top of it — all computed from the
events the app itself writes. Grail is the entire backend: telemetry in,
decisions in, KPIs out. No second datastore.

This is the showcase for "a custom AppEngine app where Grail is the database,"
building directly on the working write-back (`orderxray.order.investigated`).

## Scope

- **In queue:** server errors (HTTP 5xx) **and** declined payments, each tagged
  with a `reason` (`failed_5xx` | `declined`).
- **Out of scope:** mutable ticket records, multi-tenant assignment routing,
  notifications/paging, anything stored outside Grail/app-state.

## Architecture — pure event-sourced on Grail

Every remediation action is one immutable `orderxray.order.remediation` bizevent.
An item's **current state is derived** as the latest remediation event for its
`ref.id` (`summarize …, by:{ref.id}` taking the max-timestamp row). `ref.id` is a
generic entity key — `order:<id>` for declines, `trace:<tid>` for 5xx — because
**5xx orders have no order id** (verified: 0 of 421 5xx lines carry one; they
fail before an order id is assigned), while declines come from bizevents with a
different trace context. There is no mutable "ticket" store. Ingest latency (~seconds) is hidden with the same
optimistic client-side overlay already used for "Mark investigated."

```
queue (read)            action (write)                derive + measure (read)
5xx + declined   ─►  operator Ack/Resolve  ─►  ingest orderxray.order.remediation
   from Grail            in the app             ─► latest-event-per-order = state
                                                ─► SLA / backlog / recovered-$ (DQL)
```

## Event model

Bizevent type `orderxray.order.remediation`, ingested by an app function with
`storage:events:write` (already granted). One event **per transition**.

| field | type | when | meaning |
|---|---|---|---|
| `event.type` | string | always | `"orderxray.order.remediation"` |
| `event.provider` | string | always | `"order-xray-app"` |
| `ref.id` | string | always | entity key state is summarized by: `order:<id>` (declines) or `trace:<tid>` (5xx) |
| `order.id` | long | declines | order id; **null for 5xx** (no id assigned before failure) |
| `trace_id` | string | always | gateway trace; deep-link + the 5xx key |
| `remediation.status` | string | always | `"acked"` \| `"resolved"` |
| `remediation.reason` | string | always | `"failed_5xx"` \| `"declined"` |
| `remediation.outcome` | string | on resolve | `"resolved"` \| `"refunded"` \| `"escalated"` \| `"wontfix"` |
| `remediation.owner` | string | always | acting user (auto from login) |
| `remediation.note` | string | optional | free text |
| `remediation.refund_amount` | double | optional | only on `refunded` |
| `order.value` | double | always | $ at risk (decline amount / order total); may be null for 5xx with no payment |

### State machine

- **New** — order is in the failure/decline queue and has **no** remediation event.
- **Acked** — latest event `status = "acked"`.
- **Resolved** — latest event `status = "resolved"` (closed, with an `outcome`).

Transitions that write an event:
- **Ack:** `status=acked` (+ owner, optional note).
- **Resolve:** `status=resolved` (+ outcome, owner, optional note, optional refund_amount).

Re-opening or correcting is just another event; history is preserved.

### Reason asymmetry (declines vs 5xx)

`Refunded` and the recovered-revenue metric apply to items with a value — in
practice **declines**. **5xx** items typically have no payment yet, so they close
as `Resolved` / `Escalated` and contribute 0 to recovered-$. The `reason` tag +
nullable `order.value` handle this; no separate flow.

## Read path & queue

`useRemediation(clause)`:
1. **Queue queries (two sources, different tables)** — 5xx failures come from the
   gateway **logs**; declined payments come from **bizevents** (`payment.attempt`).
   These are two separate DQL queries, each normalized to a common queue-item
   shape (`ref.id`, `reason`, `order.id`?, `order.value`?, `customer`/user_id?,
   `failureTime`, `trace_id`) and concatenated client-side into one queue list.
   `ref.id` = `order:<order_id_req>` for declines, `trace:<trace_id>` for 5xx.
2. **Remediation-state query** — latest `orderxray.order.remediation` event per
   `ref.id` (`summarize` taking the max-timestamp row's `status`, `owner`,
   `outcome`, `resolvedAt`, …, `by:{ref.id}`).
3. **Merge** client-side on `ref.id` → queue items with derived
   `status` (New/Acked/Resolved), `owner`, `resolvedAt`.
4. **Optimistic overlay** for items acted on this session (instant row update
   before the event is queryable).

Default view: **open** items (New + Acked), sorted oldest-first; toggle to
include Resolved.

## Metrics (pure transforms over merged data)

- **Resolve-time** = `resolvedAt − failureTime` per resolved item.
- **SLA** = % of resolved items with resolve-time < target window. Target
  (% and window) is **configurable**, stored in per-user app-state via the
  existing `usePreferences` hook; a small control edits it live.
- **Backlog** = count of open items + age of the oldest (`now − failureTime`).
- **Recovered revenue** = Σ `order.value` of Resolved/Refunded items ÷ Σ
  `order.value` of all queued items (value at risk).

## UI — new "Remediation" tab

- **KPI strip:** Resolve-time SLA (with target), Backlog (open + oldest age),
  Recovered revenue ($ recovered / $ at risk).
- **Queue table:** reason · order · value · customer · age · status · owner;
  row click opens a detail panel.
- **Detail panel:** order context (reuse OrderDetail-style lifecycle) + actions:
  **Ack** (note) and **Resolve** (outcome dropdown, note, refund amount shown
  only for Refunded). Each action writes an event and optimistically updates.
- **SLA target control** near the KPI strip.
- Nav: add `Remediation` to the header; route `/remediation`.

## Components / files (follows existing structure)

- `api/remediate.function.ts` — new app function; ingests the remediation event
  (mirrors `ingest-investigation`), returns `{ok, detail}`.
- `ui/app/remediation.ts` — `markRemediation(payload)` → `functions.call("remediate", …)`.
- `ui/app/queries/orders.ts` — add `failuresQueueQuery(clause)` (5xx from logs),
  `declinesQueueQuery(clause)` (from `payment.attempt` bizevents), and
  `remediationEventsQuery(clause)` (latest event per `order.id`).
- `ui/app/utils/remediation.ts` — **pure, TDD-tested**: `deriveStatus(events)`,
  `mergeQueue(queue, events)`, `resolveTimeMs`, `remediationKpis(items, target)`.
- `ui/app/hooks/useRemediation.ts` — runs both queries, merges, exposes refetch.
- `ui/app/components/RemediationQueue.tsx`, `RemediationKpis.tsx`,
  `RemediationDetail.tsx`; `ui/app/pages/RemediationPage.tsx`.
- `App.tsx` route + `Header.tsx` nav entry.

## Testing

- Pure transforms in `utils/remediation.ts` covered by vitest (TDD): state
  derivation from event sequences, merge, resolve-time, KPI/SLA math (incl.
  empty/edge cases, declines-vs-5xx).
- Both new DQL queries validated against the live tenant before wiring.
- Build + deploy + manual verify (write an Ack/Resolve, confirm the event lands
  in Grail and the row + KPIs update).

## Risks / open details

- **Logged-in user for `owner`** — pull from the platform user context
  (`@dynatrace-sdk/app-environment` or the user-info SDK). If not cleanly
  available, fall back to a short "me"/initials identifier. Confirm the exact API
  during implementation.
- **Resolve-time needs the failure time** — taken from the queue source row, not
  a written event; verify both queries expose a comparable timestamp.
- **Ingest latency** — mitigated by the optimistic overlay; the authoritative
  state still comes from Grail on the next refresh.

## Out of scope (YAGNI)

Assignment to *other* users, SLA breach alerting/paging, bulk actions,
notifications, and any mutable per-ticket document. These can layer on later as
additional event types or app-state without changing this model.
