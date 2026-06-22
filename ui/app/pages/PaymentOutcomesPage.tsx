import React, { useMemo } from "react";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Heading, Paragraph } from "@dynatrace/strato-components/typography";
import { QueryState } from "../components/QueryState";
import { OrderExplorer } from "../components/OrderExplorer";
import { DeclineBands } from "../components/DeclineBands";
import { useOrders } from "../hooks/useOrders";
import { paymentSummary } from "../utils/orders";
import { useTimeframe } from "../timeframe";

export const PaymentOutcomesPage = () => {
  const { tf } = useTimeframe();
  const { orders, records, error, isLoading } = useOrders(tf.clause);
  const withPayment = useMemo(
    () => orders.filter((o) => o.payment === "approved" || o.payment === "declined"),
    [orders],
  );
  const summary = useMemo(() => paymentSummary(withPayment), [withPayment]);

  return (
    <Flex flexDirection="column" padding={32} gap={16} data-testid="payment-outcomes-page">
      <Heading>Payment Outcomes</Heading>
      <Paragraph>Approved vs declined ({tf.label.toLowerCase()}).</Paragraph>
      <QueryState
        isLoading={isLoading}
        error={error}
        records={records}
        emptyMessage="No orders in this window."
      >
        <Paragraph data-testid="payment-summary">
          Approved: {summary.approved} · Declined: {summary.declined} · Decline rate:{" "}
          {summary.declineRate.toFixed(1)}% &nbsp;·&nbsp; type “declined” in the filter to isolate
          failures.
        </Paragraph>
        <DeclineBands clause={tf.clause} />
        {withPayment.length ? (
          <OrderExplorer orders={withPayment} />
        ) : (
          <Paragraph>No orders with a payment outcome in this window.</Paragraph>
        )}
      </QueryState>
    </Flex>
  );
};
