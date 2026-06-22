import React from "react";
import { DataTable } from "@dynatrace/strato-components-preview/tables";
import type { QueueItem } from "../utils/remediation";

const ageMin = (iso: string): string => {
  const ms = Date.now() - Date.parse(iso);
  if (Number.isNaN(ms)) return "—";
  const m = Math.floor(ms / 60000);
  return m < 60 ? `${m}m` : `${Math.floor(m / 60)}h${m % 60}m`;
};

const statusLabel = (it: QueueItem): string =>
  it.status === "resolved" ? `resolved · ${it.outcome ?? ""}` : it.status;

const columns = [
  {
    id: "reason",
    header: "Reason",
    accessor: (r: QueueItem) => (r.reason === "failed_5xx" ? "5xx" : "declined"),
  },
  {
    id: "ref",
    header: "Order / Trace",
    accessor: (r: QueueItem) => (r.orderId !== null ? `#${r.orderId}` : r.traceId.slice(0, 10)),
  },
  {
    id: "value",
    header: "Value",
    accessor: (r: QueueItem) => (r.value === null ? "—" : `$${r.value.toFixed(2)}`),
  },
  { id: "customer", header: "Customer", accessor: (r: QueueItem) => r.customer ?? "—" },
  { id: "age", header: "Age", accessor: (r: QueueItem) => ageMin(r.failureTime) },
  { id: "status", header: "Status", accessor: statusLabel },
  { id: "owner", header: "Owner", accessor: (r: QueueItem) => r.owner ?? "—" },
];

export const RemediationQueue = ({
  items,
  onSelect,
}: {
  items: QueueItem[];
  onSelect: (it: QueueItem) => void;
}) => (
  <div data-testid="remediation-queue">
    <DataTable
      data={items}
      columns={columns}
      rowId={(r) => r.refId}
      interactiveRows
      onActiveRowChange={(activeRow) => {
        if (activeRow != null) {
          const it = items.find((i) => i.refId === activeRow);
          if (it) onSelect(it);
        }
      }}
    />
  </div>
);
