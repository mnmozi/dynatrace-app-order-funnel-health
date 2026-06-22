import React from "react";
import { DataTable } from "@dynatrace/strato-components-preview/tables";
import type { OrderRecord } from "../utils/orders";

const fmtTime = (iso: string) => (iso.length >= 19 ? iso.slice(11, 19) : iso);
const fmtDuration = (ms: number | null) => (ms === null ? "—" : `${ms} ms`);

const columns = [
  { id: "time", header: "Time", accessor: (r: OrderRecord) => fmtTime(r.start) },
  {
    id: "orderId",
    header: "Order",
    accessor: (r: OrderRecord) => (r.orderId === null ? "—" : String(r.orderId)),
  },
  { id: "path", header: "Route", accessor: (r: OrderRecord) => r.path ?? "—" },
  {
    id: "status",
    header: "Status",
    accessor: (r: OrderRecord) => (r.status === null ? "—" : String(r.status)),
  },
  { id: "payment", header: "Payment", accessor: (r: OrderRecord) => r.payment ?? "—" },
  { id: "duration", header: "Duration", accessor: (r: OrderRecord) => fmtDuration(r.durationMs) },
];

const PAGE_SIZE = 25;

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
    >
      <DataTable.Pagination defaultPageSize={PAGE_SIZE} />
    </DataTable>
  </div>
);
