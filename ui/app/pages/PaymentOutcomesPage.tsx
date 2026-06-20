import React, { useMemo, useState } from "react";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Heading, Paragraph } from "@dynatrace/strato-components/typography";
import { useDqlQuery } from "../hooks/useDqlQuery";
import { QueryState } from "../components/QueryState";
import { OrderTable } from "../components/OrderTable";
import { OrderDrillDown } from "../components/OrderDrillDown";
import { ordersQuery, ORDER_WINDOW_MINUTES } from "../queries/orders";
import { parseOrders, paymentSummary, type RawOrderRow, type OrderRecord } from "../utils/orders";

export const PaymentOutcomesPage = () => {
  const { records, error, isLoading } = useDqlQuery<RawOrderRow>(ordersQuery());
  const orders = useMemo(() => parseOrders(records), [records]);
  const summary = useMemo(() => paymentSummary(orders), [orders]);
  const declined = useMemo(() => orders.filter((o) => o.payment === "declined"), [orders]);
  const [selected, setSelected] = useState<OrderRecord | null>(null);

  return (
    <Flex flexDirection="column" padding={32} gap={16} data-testid="payment-outcomes-page">
      <Heading>Payment Outcomes</Heading>
      <Paragraph>
        Approved vs declined, mined from the gateway logs (last {ORDER_WINDOW_MINUTES}m).
      </Paragraph>
      <QueryState
        isLoading={isLoading}
        error={error}
        records={records}
        emptyMessage="No orders in this window."
      >
        <Paragraph data-testid="payment-summary">
          Approved: {summary.approved} · Declined: {summary.declined} · Decline rate:{" "}
          {summary.declineRate.toFixed(1)}%
        </Paragraph>
        <Heading level={3}>Declined orders</Heading>
        {declined.length ? (
          <>
            <OrderTable orders={declined} onSelect={setSelected} />
            {selected && <OrderDrillDown order={selected} />}
          </>
        ) : (
          <Paragraph>No declined payments in this window.</Paragraph>
        )}
      </QueryState>
    </Flex>
  );
};
