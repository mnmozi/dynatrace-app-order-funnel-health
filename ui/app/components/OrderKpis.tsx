import React from "react";
import { orderKpis, type OrderRecord } from "../utils/orders";

const Card = ({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: string;
}) => (
  <div
    style={{
      flex: 1,
      minWidth: 120,
      border: "1px solid #3a4254",
      borderRadius: 8,
      padding: "10px 14px",
    }}
  >
    <div style={{ fontSize: 12, color: "#8a96ab" }}>{label}</div>
    <div style={{ fontSize: 22, fontWeight: 600, color: accent ?? "inherit" }}>{value}</div>
  </div>
);

export const OrderKpis = ({ orders }: { orders: OrderRecord[] }) => {
  const k = orderKpis(orders);
  return (
    <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }} data-testid="order-kpis">
      <Card label="Orders" value={String(k.total)} />
      <Card
        label="Success rate"
        value={`${k.successRate.toFixed(1)}%`}
        accent={k.successRate >= 95 ? "#2d7d46" : "#c4314b"}
      />
      <Card
        label="Decline rate"
        value={`${k.declineRate.toFixed(1)}%`}
        accent={k.declineRate > 10 ? "#c4314b" : undefined}
      />
      <Card label="p95 latency" value={`${k.p95DurationMs} ms`} />
    </div>
  );
};
