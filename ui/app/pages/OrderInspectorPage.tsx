import React, { useMemo, useState } from "react";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Heading, Paragraph } from "@dynatrace/strato-components/typography";
import { useDqlQuery } from "../hooks/useDqlQuery";
import { QueryState } from "../components/QueryState";
import { OrderExplorer } from "../components/OrderExplorer";
import { ordersQuery, ORDER_WINDOW_MINUTES } from "../queries/orders";
import { parseOrders, type RawOrderRow } from "../utils/orders";

const LIVE_MS = 5000;

const toggleStyle = (live: boolean): React.CSSProperties => ({
  alignSelf: "flex-start",
  cursor: "pointer",
  borderRadius: 6,
  padding: "6px 12px",
  border: "1px solid #3a4254",
  background: live ? "#143d22" : "#1a2233",
  color: live ? "#5edc8a" : "#9bb4ff",
});

export const OrderInspectorPage = () => {
  const [live, setLive] = useState(false);
  const { records, error, isLoading } = useDqlQuery<RawOrderRow>(
    ordersQuery(),
    live ? LIVE_MS : 0,
  );
  const orders = useMemo(() => parseOrders(records), [records]);

  return (
    <Flex flexDirection="column" padding={32} gap={16} data-testid="order-inspector-page">
      <Heading>Order Inspector</Heading>
      <Paragraph>
        Individual orders reconstructed from api-gateway logs (last{" "}
        {ORDER_WINDOW_MINUTES}m). Click an order — heatmap cell or row — to inspect its
        lifecycle on the right.
      </Paragraph>
      <button
        type="button"
        onClick={() => setLive((l) => !l)}
        style={toggleStyle(live)}
      >
        {live ? "● Live (5s) — click to pause" : "○ Go live (5s refresh)"}
      </button>
      <QueryState
        isLoading={isLoading && records.length === 0}
        error={error}
        records={records}
        emptyMessage="No orders in this window."
      >
        <OrderExplorer orders={orders} />
      </QueryState>
    </Flex>
  );
};
