import React, { useMemo, useState } from "react";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Heading, Paragraph } from "@dynatrace/strato-components/typography";
import { useDqlQuery } from "../hooks/useDqlQuery";
import { QueryState } from "../components/QueryState";
import { OrderTable } from "../components/OrderTable";
import { OrderDrillDown } from "../components/OrderDrillDown";
import { ordersQuery, ORDER_WINDOW_MINUTES } from "../queries/orders";
import { parseOrders, type RawOrderRow, type OrderRecord } from "../utils/orders";

export const OrderInspectorPage = () => {
  const { records, error, isLoading } = useDqlQuery<RawOrderRow>(ordersQuery());
  const orders = useMemo(() => parseOrders(records), [records]);
  const [selected, setSelected] = useState<OrderRecord | null>(null);

  return (
    <Flex flexDirection="column" padding={32} gap={16} data-testid="order-inspector-page">
      <Heading>Order Inspector</Heading>
      <Paragraph>
        Individual orders reconstructed from api-gateway logs (last{" "}
        {ORDER_WINDOW_MINUTES}m). Click an order to see its full lifecycle.
      </Paragraph>
      <QueryState
        isLoading={isLoading}
        error={error}
        records={records}
        emptyMessage="No orders in this window."
      >
        <OrderTable orders={orders} onSelect={setSelected} />
        {selected && <OrderDrillDown order={selected} />}
      </QueryState>
    </Flex>
  );
};
