import React, { useState } from "react";
import { sendIntent } from "@dynatrace-sdk/navigation";
import { showToast } from "@dynatrace/strato-components-preview/notifications";
import { Modal } from "@dynatrace/strato-components-preview/overlays";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Heading, Paragraph, Text } from "@dynatrace/strato-components/typography";
import { useDqlQuery, type QueryCost } from "../hooks/useDqlQuery";
import { QueryState } from "./QueryState";
import { CartItems } from "./CartItems";
import { OrderSpans } from "./OrderSpans";
import { orderLogsQuery } from "../queries/orders";
import { markOrderInvestigated } from "../ingest";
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

const linkBtn =
  "cursor-pointer rounded-md border border-[#3a4254] bg-[#1a2233] px-2.5 py-1.5 text-[#9bb4ff]";

const fmtBytes = (n: number): string =>
  n >= 1048576
    ? `${(n / 1048576).toFixed(1)} MB`
    : n >= 1024
      ? `${(n / 1024).toFixed(1)} KB`
      : `${n} B`;

export const OrderDetail = ({
  order,
  onInvestigated,
}: {
  order: OrderRecord;
  onInvestigated?: (orderId: number) => void;
}) => {
  const { records, error, isLoading, cost } = useDqlQuery<LifecycleRow>(
    orderLogsQuery(order.traceId, order.start),
  );
  const [expanded, setExpanded] = useState(false);
  const [cartCost, setCartCost] = useState<QueryCost | null>(null);
  const [investigating, setInvestigating] = useState(false);
  const [doneLocal, setDoneLocal] = useState(false);
  const investigated = order.investigated || doneLocal;

  const onInvestigate = async () => {
    setInvestigating(true);
    try {
      await markOrderInvestigated(order.orderId, order.traceId);
      setDoneLocal(true);
      if (order.orderId !== null) onInvestigated?.(order.orderId);
      showToast({
        title: "Order marked investigated",
        message: `orderxray.order.investigated written to Grail for #${order.orderId ?? "?"}`,
        type: "success",
      });
    } catch (e) {
      showToast({
        title: "Write failed",
        message: e instanceof Error ? e.message : String(e),
        type: "critical",
      });
    } finally {
      setInvestigating(false);
    }
  };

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
    <div data-testid="order-detail" className="rounded-lg border border-[#3a4254] p-4">
      <Flex flexDirection="column" gap={12}>
        <Flex justifyContent="space-between" alignItems="center" gap={8}>
          <Heading level={4}>Order {order.orderId ?? "(no id)"}</Heading>
          {investigated && (
            <span className="rounded-md border border-[#6b5d0a] bg-[#2a2607] px-2 py-0.5 text-[#f5d90a]">
              ✓ Investigated
            </span>
          )}
        </Flex>
        <Flex flexDirection="column" gap={4}>
          <Row label="Item">
            <Text>
              {order.item
                ? `${order.item}${order.quantity ? ` × ${order.quantity}` : ""}`
                : order.cartItemCount !== null
                  ? `Cart · ${order.cartItemCount} items`
                  : "—"}
            </Text>
          </Row>
          <Row label="Total">
            <Text>{order.total === null ? "—" : `$${order.total.toFixed(2)}`}</Text>
          </Row>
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
          {order.paymentId !== null && (
            <Row label="Payment record">
              <Text>
                #{order.paymentId}
                {order.paymentAmount !== null ? ` · $${order.paymentAmount.toFixed(2)}` : ""}
              </Text>
            </Row>
          )}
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
          <button type="button" onClick={() => setExpanded(true)} className={linkBtn}>
            Expand ⤢
          </button>
          <button type="button" onClick={openInNotebook} className={linkBtn}>
            Open logs ↗
          </button>
          <button
            type="button"
            onClick={onInvestigate}
            disabled={investigating || investigated}
            className={linkBtn}
          >
            {investigating ? "Writing…" : investigated ? "Investigated ✓" : "Mark investigated ✓"}
          </button>
        </Flex>

        {order.cartId && (
          <CartItems cartId={order.cartId} around={order.start} onCost={setCartCost} />
        )}

        <Heading level={6}>Lifecycle</Heading>
        {lifecycle}

        {order.bizTraceId && <OrderSpans traceId={order.bizTraceId} around={order.start} />}

        <Paragraph style={{ color: "#8a96ab", fontSize: 12 }}>
          Query cost: {fmtBytes(cost.scannedBytes + (cartCost?.scannedBytes ?? 0))} ·{" "}
          {(cost.scannedRecords + (cartCost?.scannedRecords ?? 0)).toLocaleString()} records
          scanned ({order.cartId ? "2 queries" : "1 query"})
        </Paragraph>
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
            {order.total === null ? "" : `$${order.total.toFixed(2)} · `}
            {order.durationMs === null ? "—" : `${order.durationMs} ms`}
          </Paragraph>
          {lifecycle}
        </Flex>
      </Modal>
    </div>
  );
};
