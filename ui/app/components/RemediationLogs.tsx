import React from "react";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Heading, Paragraph } from "@dynatrace/strato-components/typography";
import { useDqlQuery } from "../hooks/useDqlQuery";
import {
  declineOrderLogsQuery,
  trace5xxLogsQuery,
  errorReasonsQuery,
} from "../queries/orders";
import { QueryState } from "./QueryState";
import type { QueueItem } from "../utils/remediation";

const time = (iso: string): string => (iso.length >= 19 ? iso.slice(11, 19) : iso);

export const fmtBytes = (n: number): string =>
  n >= 1048576
    ? `${(n / 1048576).toFixed(1)} MB`
    : n >= 1024
      ? `${(n / 1024).toFixed(1)} KB`
      : `${n} B`;

const costStyle: React.CSSProperties = { color: "#8a96ab", fontSize: 11 };

const DeclineLogs = ({ orderId, around }: { orderId: number; around: string }) => {
  const { records, error, isLoading, cost } = useDqlQuery<{
    timestamp: string;
    msg: string | null;
    pay: string | null;
  }>(declineOrderLogsQuery(orderId, around));
  return (
    <Flex flexDirection="column" gap={4}>
      <Heading level={6}>Order log ({records.length})</Heading>
      <QueryState
        isLoading={isLoading}
        error={error}
        records={records}
        emptyMessage="No gateway logs for this order in the last 6h."
      >
        <Flex flexDirection="column" gap={2}>
          {records.map((r, i) => (
            <Paragraph key={i}>
              {time(String(r.timestamp))} — {r.msg ?? ""}
              {r.pay ? ` [${r.pay}]` : ""}
            </Paragraph>
          ))}
        </Flex>
      </QueryState>
      <Paragraph style={costStyle}>
        Grail cost: {fmtBytes(cost.scannedBytes)} · {cost.scannedRecords.toLocaleString()} records
        scanned
      </Paragraph>
    </Flex>
  );
};

const FailureLogs = ({ traceId, around }: { traceId: string; around: string }) => {
  const trace = useDqlQuery<{
    timestamp: string;
    svc: string;
    msg: string | null;
    st: number | string | null;
  }>(trace5xxLogsQuery(traceId, around));
  const causes = useDqlQuery<{ "k8s.container.name": string; reason: string; cnt: number | string }>(
    errorReasonsQuery("from:now()-30m"),
  );
  return (
    <Flex flexDirection="column" gap={8}>
      <Flex flexDirection="column" gap={4}>
        <Heading level={6}>Gateway log</Heading>
        <QueryState
          isLoading={trace.isLoading}
          error={trace.error}
          records={trace.records}
          emptyMessage="No log lines for this trace."
        >
          <Flex flexDirection="column" gap={2}>
            {trace.records.map((r, i) => (
              <Paragraph key={i}>
                {time(String(r.timestamp))} — {r.svc}: {r.msg ?? ""}
                {r.st ? ` [${r.st}]` : ""}
              </Paragraph>
            ))}
          </Flex>
        </QueryState>
      </Flex>
      <Flex flexDirection="column" gap={4}>
        <Heading level={6}>Likely causes</Heading>
        <Paragraph style={{ color: "#8a96ab", fontSize: 12 }}>
          The 5xx logs no per-request detail, so these are the most common backend errors right
          now — context, not a confirmed link.
        </Paragraph>
        <QueryState
          isLoading={causes.isLoading}
          error={causes.error}
          records={causes.records}
          emptyMessage="No backend errors recently."
        >
          <Flex flexDirection="column" gap={2}>
            {causes.records.slice(0, 5).map((r, i) => (
              <Paragraph key={i}>
                {r["k8s.container.name"]} · {r.reason} ({String(r.cnt)})
              </Paragraph>
            ))}
          </Flex>
        </QueryState>
      </Flex>
      <Paragraph style={costStyle}>
        Grail cost:{" "}
        {fmtBytes(trace.cost.scannedBytes + causes.cost.scannedBytes)} ·{" "}
        {(trace.cost.scannedRecords + causes.cost.scannedRecords).toLocaleString()} records scanned
        (2 queries)
      </Paragraph>
    </Flex>
  );
};

// Lazy log drill-down for a selected queue item: rich order lifecycle for
// declines (by order id), the sparse trace line + aggregate likely-causes for 5xx.
export const RemediationLogs = ({ item }: { item: QueueItem }) => {
  if (item.reason === "declined" && item.orderId !== null) {
    return <DeclineLogs orderId={item.orderId} around={item.failureTime} />;
  }
  return <FailureLogs traceId={item.traceId} around={item.failureTime} />;
};
