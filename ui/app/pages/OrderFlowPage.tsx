import React from "react";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Heading, Paragraph } from "@dynatrace/strato-components/typography";
import { QueryState } from "../components/QueryState";
import { OrderFlow } from "../components/OrderFlow";
import { useOrders } from "../hooks/useOrders";
import { useTimeframe } from "../timeframe";

export const OrderFlowPage = () => {
  const { tf } = useTimeframe();
  const { orders, records, error, isLoading } = useOrders(tf.clause);

  return (
    <Flex flexDirection="column" padding={32} gap={16} data-testid="order-flow-page">
      <Heading>Order Flow</Heading>
      <Paragraph>
        How orders flow from attempt → outcome → payment ({tf.label.toLowerCase()}). Band
        width is proportional to volume.
      </Paragraph>
      <QueryState
        isLoading={isLoading}
        error={error}
        records={records}
        emptyMessage="No orders in this window."
      >
        <OrderFlow orders={orders} />
      </QueryState>
    </Flex>
  );
};
