import React, { useMemo } from "react";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Heading, Paragraph } from "@dynatrace/strato-components/typography";
import { QueryState } from "../components/QueryState";
import { OrderExplorer } from "../components/OrderExplorer";
import { useOrders } from "../hooks/useOrders";
import { bySlowest } from "../utils/orders";
import { useTimeframe } from "../timeframe";

const TOP_N = 50;

export const SlowOrdersPage = () => {
  const { tf } = useTimeframe();
  const { orders, records, error, isLoading } = useOrders(tf.clause);
  const slow = useMemo(() => bySlowest(orders).slice(0, TOP_N), [orders]);

  return (
    <Flex flexDirection="column" padding={32} gap={16} data-testid="slow-orders-page">
      <Heading>Slow Orders</Heading>
      <Paragraph>
        Top {TOP_N} orders by request duration ({tf.label.toLowerCase()}). Click to inspect
        the lifecycle on the right.
      </Paragraph>
      <QueryState
        isLoading={isLoading}
        error={error}
        records={records}
        emptyMessage="No orders in this window."
      >
        <OrderExplorer orders={slow} />
      </QueryState>
    </Flex>
  );
};
