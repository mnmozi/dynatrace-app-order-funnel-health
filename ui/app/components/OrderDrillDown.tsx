import React from "react";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Heading, Paragraph } from "@dynatrace/strato-components/typography";
import { useDqlQuery } from "../hooks/useDqlQuery";
import { QueryState } from "./QueryState";
import { orderLogsQuery } from "../queries/orders";
import type { OrderRecord } from "../utils/orders";

interface LifecycleRow {
  timestamp: string;
  event: string | null;
  msg: string | null;
  status: number | string | null;
}

export const OrderDrillDown = ({ order }: { order: OrderRecord }) => {
  const { records, error, isLoading } = useDqlQuery<LifecycleRow>(
    orderLogsQuery(order.traceId),
  );
  return (
    <Flex flexDirection="column" gap={8} data-testid="order-drilldown">
      <Heading level={4}>
        Order {order.orderId ?? "(no id)"} — lifecycle · trace {order.traceId.slice(0, 8)}…
      </Heading>
      <QueryState
        isLoading={isLoading}
        error={error}
        records={records}
        emptyMessage="No lifecycle log lines for this trace."
      >
        <Flex flexDirection="column" gap={2}>
          {records.map((r, i) => {
            const t = String(r.timestamp);
            const time = t.length >= 23 ? t.slice(11, 23) : t;
            const label = String(r.msg ?? r.event ?? "");
            const status = r.status ? ` [${r.status}]` : "";
            return (
              <Paragraph key={i}>
                {time} — {label}
                {status}
              </Paragraph>
            );
          })}
        </Flex>
      </QueryState>
    </Flex>
  );
};
