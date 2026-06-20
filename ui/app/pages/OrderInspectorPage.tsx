import React, { useMemo } from "react";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Heading, Paragraph } from "@dynatrace/strato-components/typography";
import { useDqlQuery } from "../hooks/useDqlQuery";
import { QueryState } from "../components/QueryState";
import { OrderExplorer } from "../components/OrderExplorer";
import { ordersQuery, ORDER_WINDOW_MINUTES } from "../queries/orders";
import { parseOrders, type RawOrderRow } from "../utils/orders";

export const OrderInspectorPage = () => {
  const { records, error, isLoading } = useDqlQuery<RawOrderRow>(ordersQuery());
  const orders = useMemo(() => parseOrders(records), [records]);

  return (
    <Flex flexDirection="column" padding={32} gap={16} data-testid="order-inspector-page">
      <Heading>Order Inspector</Heading>
      <Paragraph>
        Individual orders reconstructed from api-gateway logs (last{" "}
        {ORDER_WINDOW_MINUTES}m). Click an order to inspect its lifecycle on the right.
      </Paragraph>
      <QueryState
        isLoading={isLoading}
        error={error}
        records={records}
        emptyMessage="No orders in this window."
      >
        <OrderExplorer orders={orders} />
      </QueryState>
    </Flex>
  );
};
