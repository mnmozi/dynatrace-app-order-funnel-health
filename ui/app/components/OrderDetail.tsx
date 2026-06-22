import React, { useState } from "react";
import { sendIntent } from "@dynatrace-sdk/navigation";
import { Modal } from "@dynatrace/strato-components-preview/overlays";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Heading, Paragraph, Text } from "@dynatrace/strato-components/typography";
import { useDqlQuery } from "../hooks/useDqlQuery";
import { QueryState } from "./QueryState";
import { OrderItems } from "./OrderItems";
import { orderLogsQuery } from "../queries/orders";
import type { OrderRecord } from "../utils/orders";

interface LifecycleRow {
  timestamp: string;
  event: string | null;
  msg: string | null;
  status: number | string | null;
}

const statusColor = (o: OrderRecord): string => {
  if (o.outcome === "created") return "#2d7d46";
  if (o.outcome === "server_error") return "#c4314b";
  if (o.outcome === "client_error") return "#b65c00";
  return "#5a6b87";
};
const paymentColor = (p: string | null): string =>
  p === "approved" ? "#2d7d46" : p === "declined" ? "#c4314b" : "#5a6b87";

const Row = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <Flex justifyContent="space-between" gap={16}>
    <Text>{label}</Text>
    {children}
  </Flex>
);

const linkButtonStyle: React.CSSProperties = {
  cursor: "pointer",
  background: "#1a2233",
  color: "#9bb4ff",
  border: "1px solid #3a4254",
  borderRadius: 6,
  padding: "6px 10px",
};

export const OrderDetail = ({ order }: { order: OrderRecord }) => {
  const { records, error, isLoading } = useDqlQuery<LifecycleRow>(
    orderLogsQuery(order.traceId),
  );
  const [showItems, setShowItems] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const openInNotebook = () => {
    sendIntent({
      "dt.query": `fetch logs | filter trace_id == "${order.traceId}" | sort timestamp asc`,
    });
  };

  const lifecycle = (
    <QueryState
      isLoading={isLoading}
      error={error}
      records={records}
      emptyMessage="No lifecycle log lines for this trace."
    >
      <Flex flexDirection="column" gap={2}>
        {records.map((r, i) => {
          const t = String(r.timestamp);
          const time = t.length >= 23 ? t.slice(11, 23) : t;
          const label = String(r.msg ?? r.event ?? "");
          return (
            <Paragraph key={i}>
              {time} — {label}
              {r.status ? ` [${r.status}]` : ""}
            </Paragraph>
          );
        })}
      </Flex>
    </QueryState>
  );

  return (
    <div
      data-testid="order-detail"
      style={{ border: "1px solid #3a4254", borderRadius: 8, padding: 16 }}
    >
      <Flex flexDirection="column" gap={12}>
        <Heading level={4}>Order {order.orderId ?? "(no id)"}</Heading>
        <Flex flexDirection="column" gap={4}>
          <Row label="Status">
            <Text style={{ color: statusColor(order) }}>
              {order.status ?? "—"} ({order.outcome})
            </Text>
          </Row>
          <Row label="Payment">
            <Text style={{ color: paymentColor(order.payment) }}>
              {order.payment ?? "—"}
            </Text>
          </Row>
          <Row label="Duration">
            <Text>{order.durationMs === null ? "—" : `${order.durationMs} ms`}</Text>
          </Row>
          <Row label="Route">
            <Text>{order.path ?? "—"}</Text>
          </Row>
          <Row label="Time">
            <Text>{order.start.length >= 19 ? order.start.slice(11, 19) : order.start}</Text>
          </Row>
        </Flex>

        <Flex flexDirection="row" gap={8}>
          <button type="button" onClick={() => setShowItems((s) => !s)} style={linkButtonStyle}>
            {showItems ? "Hide items" : "Show items"}
          </button>
          <button type="button" onClick={() => setExpanded(true)} style={linkButtonStyle}>
            Expand ⤢
          </button>
          <button type="button" onClick={openInNotebook} style={linkButtonStyle}>
            Open logs ↗
          </button>
        </Flex>

        {showItems &&
          (order.requestId ? (
            <OrderItems requestId={order.requestId} />
          ) : (
            <Paragraph>No request id captured for this order.</Paragraph>
          ))}

        <Heading level={6}>Lifecycle</Heading>
        {lifecycle}
      </Flex>

      <Modal
        title={`Order ${order.orderId ?? "(no id)"} — full lifecycle`}
        show={expanded}
        onDismiss={() => setExpanded(false)}
        dismissible
      >
        <Flex flexDirection="column" gap={8}>
          <Paragraph>
            Trace {order.traceId} · {order.outcome} ·{" "}
            {order.durationMs === null ? "—" : `${order.durationMs} ms`}
          </Paragraph>
          {lifecycle}
        </Flex>
      </Modal>
    </div>
  );
};
