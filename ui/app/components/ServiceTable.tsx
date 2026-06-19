import React from "react";
import { DataTable } from "@dynatrace/strato-components-preview/tables";
import type { ServiceHealth } from "../utils/services";

const HEALTH_LABEL: Record<ServiceHealth["health"], string> = {
  ok: "● OK",
  warn: "▲ Warn",
  critical: "✖ Critical",
};

const columns = [
  { id: "service", header: "Service", accessor: "service" as keyof ServiceHealth },
  {
    id: "reqPerMin",
    header: "Req/min",
    accessor: (row: ServiceHealth) => row.reqPerMin.toFixed(1),
  },
  {
    id: "failureRate",
    header: "Failure %",
    accessor: (row: ServiceHealth) => `${row.failureRate.toFixed(1)}%`,
  },
  {
    id: "responseMs",
    header: "Resp (ms)",
    accessor: (row: ServiceHealth) => row.responseMs.toFixed(0),
  },
  {
    id: "health",
    header: "Health",
    accessor: (row: ServiceHealth) => HEALTH_LABEL[row.health],
  },
];

export const ServiceTable = ({ services }: { services: ServiceHealth[] }) => (
  <div data-testid="service-table">
    <DataTable data={services} columns={columns} rowId={(row) => row.service} />
  </div>
);
