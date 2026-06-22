import React from "react";
import type { OrderRecord } from "../utils/orders";

const cellColor = (o: OrderRecord): string => {
  if (o.outcome === "created") return "#2d7d46";
  if (o.outcome === "server_error") return "#c4314b";
  if (o.outcome === "client_error") return "#b65c00";
  return "#5a6b87";
};

// Dense glanceable grid: one cell per order, colored by outcome, click to select.
export const OrderHeatmap = ({
  orders,
  onSelect,
}: {
  orders: OrderRecord[];
  onSelect: (order: OrderRecord) => void;
}) => (
  <div
    data-testid="order-heatmap"
    style={{ display: "flex", flexWrap: "wrap", gap: 3 }}
  >
    {orders.map((o) => (
      <button
        key={o.traceId}
        title={`Order ${o.orderId ?? "—"} · ${o.status ?? "—"} · ${o.payment ?? "—"} · ${
          o.durationMs === null ? "—" : `${o.durationMs}ms`
        }`}
        onClick={() => onSelect(o)}
        aria-label={`Order ${o.orderId ?? "unknown"}${o.investigated ? " (investigated)" : ""}`}
        style={{
          width: 14,
          height: 14,
          borderRadius: 3,
          border: o.investigated ? "2px solid #f5d90a" : "none",
          boxShadow: o.investigated ? "0 0 0 1px #f5d90a" : "none",
          padding: 0,
          cursor: "pointer",
          background: cellColor(o),
        }}
      />
    ))}
  </div>
);
