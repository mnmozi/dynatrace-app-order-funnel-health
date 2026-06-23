import React from "react";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Heading, Paragraph } from "@dynatrace/strato-components/typography";
import { useDqlQuery } from "../hooks/useDqlQuery";
import { traceSpansQuery } from "../queries/orders";
import { QueryState } from "./QueryState";
import { SpanGantt } from "./SpanGantt";
import { fmtBytes } from "./RemediationLogs";
import type { RawSpan } from "../utils/spans";

// The order's distributed trace (spans), linked via the payment.attempt bizevent
// trace id (which matches the OTel spans via toString — direct == on the typed
// trace.id field silently fails). Tight ±10min window around the order time.
export const OrderSpans = ({ traceId, around }: { traceId: string; around: string }) => {
  const startMs = Date.parse(around);
  const base = Number.isNaN(startMs) ? Date.now() : startMs;
  const fromIso = new Date(base - 10 * 60000).toISOString();
  const toIso = new Date(base + 10 * 60000).toISOString();
  const { records, error, isLoading, cost } = useDqlQuery<RawSpan>(
    traceSpansQuery(traceId, fromIso, toIso),
  );
  return (
    <Flex flexDirection="column" gap={4}>
      <Heading level={6}>Trace spans ({records.length})</Heading>
      <QueryState
        isLoading={isLoading}
        error={error}
        records={records}
        emptyMessage="No spans found for this order's trace in its window."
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
