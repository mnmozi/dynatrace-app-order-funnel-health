import React, { useMemo, useState } from "react";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Heading, Paragraph } from "@dynatrace/strato-components/typography";
import { DataTable } from "@dynatrace/strato-components-preview/tables";
import { QueryState } from "../components/QueryState";
import { SpanGantt } from "../components/SpanGantt";
import { fmtBytes } from "../components/RemediationLogs";
import { useDqlQuery } from "../hooks/useDqlQuery";
import { traceListQuery, traceSpansQuery } from "../queries/orders";
import { useTimeframe } from "../timeframe";
import { toNum } from "../utils/orders";
import type { RawSpan } from "../utils/spans";

interface RawTraceRow {
  sid: string;
  traceId: string;
  name: string;
  svc: string | null;
  durMs: number | string;
  failed: boolean | string | null;
  start_time: string;
}

interface TraceRow {
  sid: string;
  traceId: string;
  name: string;
  svc: string;
  durMs: number;
  failed: boolean;
  start_time: string;
}

const fmtMs = (ms: number): string => (ms >= 1000 ? `${(ms / 1000).toFixed(2)}s` : `${ms.toFixed(0)}ms`);

const columns = [
  { id: "time", header: "Time", accessor: (r: TraceRow) => r.start_time.slice(11, 19) },
  { id: "svc", header: "Service", accessor: (r: TraceRow) => r.svc },
  { id: "op", header: "Operation", accessor: (r: TraceRow) => r.name },
  { id: "dur", header: "Duration", accessor: (r: TraceRow) => fmtMs(r.durMs) },
  { id: "failed", header: "", accessor: (r: TraceRow) => (r.failed ? "⚠" : ""), autoWidth: true },
];

const TraceDetail = ({ trace }: { trace: TraceRow }) => {
  const startMs = Date.parse(trace.start_time);
  const fromIso = new Date(startMs - 1000).toISOString();
  const toIso = new Date(startMs + trace.durMs + 2000).toISOString();
  const { records, error, isLoading, cost } = useDqlQuery<RawSpan>(
    traceSpansQuery(trace.traceId, fromIso, toIso),
  );
  return (
    <Flex flexDirection="column" gap={8}>
      <Heading level={5}>
        {trace.svc} · {trace.name} — trace {trace.traceId.slice(0, 16)}…
      </Heading>
      <QueryState
        isLoading={isLoading}
        error={error}
        records={records}
        emptyMessage="No spans for this trace in its window."
      >
        <SpanGantt spans={records} />
      </QueryState>
      <Paragraph style={{ color: "#8a96ab", fontSize: 11 }}>
        Grail cost: {fmtBytes(cost.scannedBytes)} · {cost.scannedRecords.toLocaleString()} records
        scanned
      </Paragraph>
    </Flex>
  );
};

export const TracesPage = () => {
  const { tf } = useTimeframe();
  const [ordersOnly, setOrdersOnly] = useState(true);
  const { records, error, isLoading } = useDqlQuery<RawTraceRow>(
    traceListQuery(tf.clause, ordersOnly),
  );
  const [selected, setSelected] = useState<TraceRow | null>(null);

  const traces = useMemo<TraceRow[]>(
    () =>
      records.map((r) => ({
        sid: String(r.sid),
        traceId: String(r.traceId),
        name: String(r.name),
        svc: r.svc ?? "—",
        durMs: toNum(r.durMs) ?? 0,
        failed: r.failed === true || r.failed === "true",
        start_time: String(r.start_time),
      })),
    [records],
  );

  return (
    <Flex flexDirection="column" padding={32} gap={16} data-testid="traces-page">
      <Heading>Traces</Heading>
      <Paragraph>
        Distributed traces rendered from Grail <code>spans</code> ({tf.label.toLowerCase()}). Click
        a trace to see its span waterfall — or open an order in the Order Inspector and use its
        “Trace spans” section to jump straight to that order&apos;s trace.
      </Paragraph>
      <label style={{ color: "#8a96ab", fontSize: 13 }}>
        <input
          type="checkbox"
          checked={ordersOnly}
          onChange={(e) => setOrdersOnly(e.target.checked)}
        />{" "}
        Orders only (POST /api/orders &amp; /payments)
      </label>
      <QueryState
        isLoading={isLoading}
        error={error}
        records={traces}
        emptyMessage="No traces in this window (the demo's data may be stale — try a custom range over a window with data)."
      >
        <DataTable
          data={traces}
          columns={columns}
          rowId={(r) => r.sid}
          interactiveRows
          onActiveRowChange={(active) => {
            if (active != null) {
              const t = traces.find((x) => x.sid === active);
              if (t) setSelected(t);
            }
          }}
        >
          <DataTable.Pagination defaultPageSize={15} />
        </DataTable>
        {selected && <TraceDetail key={selected.sid} trace={selected} />}
      </QueryState>
    </Flex>
  );
};
