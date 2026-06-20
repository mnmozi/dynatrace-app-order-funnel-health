import React, { useMemo } from "react";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Heading, Paragraph } from "@dynatrace/strato-components/typography";
import { useDqlQuery } from "../hooks/useDqlQuery";
import { QueryState } from "../components/QueryState";
import { OrderExplorer } from "../components/OrderExplorer";
import { ordersQuery, ORDER_WINDOW_MINUTES } from "../queries/orders";
import { parseOrders, bySlowest, type RawOrderRow } from "../utils/orders";

const TOP_N = 50;

export const SlowOrdersPage = () => {
  const { records, error, isLoading } = useDqlQuery<RawOrderRow>(ordersQuery());
  const slow = useMemo(() => bySlowest(parseOrders(records)).slice(0, TOP_N), [records]);

  return (
    <Flex flexDirection="column" padding={32} gap={16} data-testid="slow-orders-page">
      <Heading>Slow Orders</Heading>
      <Paragraph>
        Top {TOP_N} orders by request duration (last {ORDER_WINDOW_MINUTES}m). Click to
        inspect the lifecycle on the right.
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
