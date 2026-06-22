import React from "react";
import { DataTable } from "@dynatrace/strato-components-preview/tables";
import type { OrderRecord } from "../utils/orders";

const fmtTime = (iso: string) => (iso.length >= 19 ? iso.slice(11, 19) : iso);
const fmtDuration = (ms: number | null) => (ms === null ? "—" : `${ms} ms`);
const fmtItem = (r: OrderRecord) =>
  r.item
    ? `${r.item}${r.quantity ? ` ×${r.quantity}` : ""}`
    : r.cartItemCount !== null
      ? `Cart · ${r.cartItemCount} items`
      : "—";
const fmtTotal = (t: number | null) => (t === null ? "—" : `$${t.toFixed(2)}`);

const columns = [
  {
    id: "investigated",
    header: "🔎",
    accessor: (r: OrderRecord) => (r.investigated ? "✓" : ""),
    autoWidth: true,
  },
  { id: "time", header: "Time", accessor: (r: OrderRecord) => fmtTime(r.start) },
  {
    id: "orderId",
    header: "Order",
    accessor: (r: OrderRecord) =>
      r.orderId === null ? "—" : `${r.investigated ? "✓ " : ""}${r.orderId}`,
  },
  { id: "item", header: "Item", accessor: fmtItem },
  { id: "total", header: "Total", accessor: (r: OrderRecord) => fmtTotal(r.total) },
  {
    id: "status",
    header: "Status",
    accessor: (r: OrderRecord) => (r.status === null ? "—" : String(r.status)),
  },
  { id: "payment", header: "Payment", accessor: (r: OrderRecord) => r.payment ?? "—" },
  { id: "duration", header: "Duration", accessor: (r: OrderRecord) => fmtDuration(r.durationMs) },
];

// Pure table for the rows it's handed — pagination is owned by OrderExplorer so
// the "showing X of Y" count and rows-per-page stay in sync with the summary.
export const OrderTable = ({
  orders,
  onSelect,
}: {
  orders: OrderRecord[];
  onSelect?: (order: OrderRecord) => void;
}) => (
  <div data-testid="order-table">
    <DataTable
      data={orders}
      columns={columns}
      rowId={(r) => r.traceId}
      interactiveRows={!!onSelect}
      onActiveRowChange={
        onSelect
          ? (activeRow) => {
              if (activeRow != null) {
                const order = orders.find((o) => o.traceId === activeRow);
                if (order) onSelect(order);
              }
            }
          : undefined
      }
    />
  </div>
);
