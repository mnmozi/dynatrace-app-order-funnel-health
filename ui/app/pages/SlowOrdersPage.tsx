import React, { useMemo, useState } from "react";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Heading, Paragraph } from "@dynatrace/strato-components/typography";
import { useDqlQuery } from "../hooks/useDqlQuery";
import { QueryState } from "../components/QueryState";
import { OrderTable } from "../components/OrderTable";
import { OrderDrillDown } from "../components/OrderDrillDown";
import { ordersQuery, ORDER_WINDOW_MINUTES } from "../queries/orders";
import { parseOrders, bySlowest, type RawOrderRow, type OrderRecord } from "../utils/orders";

const TOP_N = 50;

export const SlowOrdersPage = () => {
  const { records, error, isLoading } = useDqlQuery<RawOrderRow>(ordersQuery());
  const slow = useMemo(() => bySlowest(parseOrders(records)).slice(0, TOP_N), [records]);
  const [selected, setSelected] = useState<OrderRecord | null>(null);

  return (
    <Flex flexDirection="column" padding={32} gap={16} data-testid="slow-orders-page">
      <Heading>Slow Orders</Heading>
      <Paragraph>
        Top {TOP_N} orders by request duration (last {ORDER_WINDOW_MINUTES}m). Click to
        inspect the lifecycle.
      </Paragraph>
      <QueryState
        isLoading={isLoading}
        error={error}
        records={records}
        emptyMessage="No orders in this window."
      >
        <OrderTable orders={slow} onSelect={setSelected} />
        {selected && <OrderDrillDown order={selected} />}
      </QueryState>
    </Flex>
  );
};
