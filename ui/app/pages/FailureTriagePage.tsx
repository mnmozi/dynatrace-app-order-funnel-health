import React, { useMemo, useState } from "react";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Heading, Paragraph } from "@dynatrace/strato-components/typography";
import { DataTable } from "@dynatrace/strato-components-preview/tables";
import { useDqlQuery } from "../hooks/useDqlQuery";
import { QueryState } from "../components/QueryState";
import { OrderTable } from "../components/OrderTable";
import { OrderDrillDown } from "../components/OrderDrillDown";
import { ordersQuery, errorReasonsQuery, ERROR_WINDOW_MINUTES } from "../queries/orders";
import { parseOrders, isFailure, type RawOrderRow, type OrderRecord } from "../utils/orders";

interface ReasonRow {
  "k8s.container.name": string;
  reason: string;
  cnt: number | string;
}

interface ReasonDisplay {
  container: string;
  reason: string;
  count: number;
}

const reasonColumns = [
  { id: "container", header: "Service", accessor: "container" as keyof ReasonDisplay },
  { id: "reason", header: "Root-cause reason", accessor: "reason" as keyof ReasonDisplay },
  { id: "count", header: "Count", accessor: (r: ReasonDisplay) => String(r.count) },
];

export const FailureTriagePage = () => {
  const ordersQ = useDqlQuery<RawOrderRow>(ordersQuery());
  const reasonsQ = useDqlQuery<ReasonRow>(errorReasonsQuery());

  const failed = useMemo(
    () => parseOrders(ordersQ.records).filter(isFailure),
    [ordersQ.records],
  );
  const reasons = useMemo<ReasonDisplay[]>(
    () =>
      reasonsQ.records.map((r) => ({
        container: String(r["k8s.container.name"] ?? "—"),
        reason: String(r.reason ?? "—"),
        count: Number(r.cnt),
      })),
    [reasonsQ.records],
  );
  const [selected, setSelected] = useState<OrderRecord | null>(null);

  return (
    <Flex flexDirection="column" padding={32} gap={24} data-testid="failure-triage-page">
      <Heading>Failure Triage</Heading>

      <Flex flexDirection="column" gap={8}>
        <Heading level={3}>Top failure reasons (last {ERROR_WINDOW_MINUTES}m)</Heading>
        <Paragraph>
          The &quot;why&quot; behind failures, mined from ERROR logs across services.
        </Paragraph>
        <QueryState
          isLoading={reasonsQ.isLoading}
          error={reasonsQ.error}
          records={reasonsQ.records}
          emptyMessage="No errors in this window."
        >
          <DataTable
            data={reasons}
            columns={reasonColumns}
            rowId={(r) => `${r.container}:${r.reason}`}
          />
        </QueryState>
      </Flex>

      <Flex flexDirection="column" gap={8}>
        <Heading level={3}>Failed orders</Heading>
        <QueryState
          isLoading={ordersQ.isLoading}
          error={ordersQ.error}
          records={ordersQ.records}
          emptyMessage="No orders in this window."
        >
          {failed.length ? (
            <>
              <OrderTable orders={failed} onSelect={setSelected} />
              {selected && <OrderDrillDown order={selected} />}
            </>
          ) : (
            <Paragraph>No failed orders in this window. 🎉</Paragraph>
          )}
        </QueryState>
      </Flex>
    </Flex>
  );
};
