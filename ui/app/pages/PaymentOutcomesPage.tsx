import React, { useMemo } from "react";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Heading, Paragraph } from "@dynatrace/strato-components/typography";
import { useDqlQuery } from "../hooks/useDqlQuery";
import { QueryState } from "../components/QueryState";
import { OrderExplorer } from "../components/OrderExplorer";
import { ordersQuery } from "../queries/orders";
import { parseOrders, paymentSummary, type RawOrderRow } from "../utils/orders";
import { useTimeframe } from "../timeframe";

export const PaymentOutcomesPage = () => {
  const { tf } = useTimeframe();
  const { records, error, isLoading } = useDqlQuery<RawOrderRow>(ordersQuery(tf.clause));
  const orders = useMemo(() => parseOrders(records), [records]);
  const summary = useMemo(() => paymentSummary(orders), [orders]);
  const declined = useMemo(() => orders.filter((o) => o.payment === "declined"), [orders]);

  return (
    <Flex flexDirection="column" padding={32} gap={16} data-testid="payment-outcomes-page">
      <Heading>Payment Outcomes</Heading>
      <Paragraph>
        Approved vs declined, mined from the gateway logs ({tf.label.toLowerCase()}).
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
          <OrderExplorer orders={declined} />
        ) : (
          <Paragraph>No declined payments in this window.</Paragraph>
        )}
      </QueryState>
    </Flex>
  );
};
