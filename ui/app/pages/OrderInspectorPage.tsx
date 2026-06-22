import React, { useEffect, useMemo, useRef, useState } from "react";
import { showToast } from "@dynatrace/strato-components-preview/notifications";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Heading, Paragraph } from "@dynatrace/strato-components/typography";
import { useDqlQuery } from "../hooks/useDqlQuery";
import { QueryState } from "../components/QueryState";
import { OrderExplorer } from "../components/OrderExplorer";
import { OrderKpis } from "../components/OrderKpis";
import { ordersQuery } from "../queries/orders";
import { parseOrders, isFailure, type RawOrderRow } from "../utils/orders";
import { useTimeframe } from "../timeframe";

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
  const { tf } = useTimeframe();
  const [live, setLive] = useState(false);
  const { records, error, isLoading } = useDqlQuery<RawOrderRow>(
    ordersQuery(tf.clause),
    live ? LIVE_MS : 0,
  );
  const orders = useMemo(() => parseOrders(records), [records]);

  // Toast when a new failed order appears while Live is on.
  const seenFailures = useRef<Set<string>>(new Set());
  const primed = useRef(false);
  useEffect(() => {
    const failed = orders.filter(isFailure);
    const fresh = failed.filter((o) => !seenFailures.current.has(o.traceId));
    if (live && primed.current && fresh.length > 0) {
      showToast({
        title: `${fresh.length} new failed order${fresh.length > 1 ? "s" : ""}`,
        message: fresh
          .slice(0, 3)
          .map((o) => `#${o.orderId ?? "?"} · ${o.status ?? "?"}`)
          .join("   "),
        type: "critical",
      });
    }
    failed.forEach((o) => seenFailures.current.add(o.traceId));
    if (orders.length > 0) primed.current = true;
  }, [orders, live]);

  return (
    <Flex flexDirection="column" padding={32} gap={16} data-testid="order-inspector-page">
      <Heading>Order Inspector</Heading>
      <Paragraph>
        Individual orders reconstructed from api-gateway logs ({tf.label.toLowerCase()}).
        Click an order — heatmap cell or row — to inspect it.
      </Paragraph>
      <button type="button" onClick={() => setLive((l) => !l)} style={toggleStyle(live)}>
        {live ? "● Live (5s) — click to pause" : "○ Go live (5s refresh)"}
      </button>
      <QueryState
        isLoading={isLoading && records.length === 0}
        error={error}
        records={records}
        emptyMessage="No orders in this window."
      >
        <OrderKpis orders={orders} />
        <OrderExplorer orders={orders} />
      </QueryState>
    </Flex>
  );
};
