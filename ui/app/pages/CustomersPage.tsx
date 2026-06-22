import React, { useMemo } from "react";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Heading, Paragraph } from "@dynatrace/strato-components/typography";
import { DataTable } from "@dynatrace/strato-components-preview/tables";
import { QueryState } from "../components/QueryState";
import { useDqlQuery } from "../hooks/useDqlQuery";
import { customersQuery } from "../queries/orders";
import { useTimeframe } from "../timeframe";
import { toNum } from "../utils/orders";

interface CustomerRow {
  user: string;
  orders: number | string;
  failed: number | string;
  failureRate: number | string;
  p95: number | string;
}
interface Customer {
  user: string;
  orders: number;
  failed: number;
  failureRate: number;
  p95: number;
}

const columns = [
  { id: "user", header: "Customer", accessor: (r: Customer) => r.user },
  { id: "orders", header: "Orders", accessor: (r: Customer) => String(r.orders) },
  { id: "failed", header: "Failed", accessor: (r: Customer) => String(r.failed) },
  {
    id: "failureRate",
    header: "Failure %",
    accessor: (r: Customer) => `${r.failureRate.toFixed(1)}%`,
  },
  { id: "p95", header: "p95 latency", accessor: (r: Customer) => `${r.p95} ms` },
];

export const CustomersPage = () => {
  const { tf } = useTimeframe();
  const { records, error, isLoading } = useDqlQuery<CustomerRow>(customersQuery(tf.clause));

  const customers = useMemo<Customer[]>(
    () =>
      records.map((r) => ({
        user: String(r.user),
        orders: toNum(r.orders) ?? 0,
        failed: toNum(r.failed) ?? 0,
        failureRate: toNum(r.failureRate) ?? 0,
        p95: toNum(r.p95) ?? 0,
      })),
    [records],
  );

  return (
    <Flex flexDirection="column" padding={32} gap={16} data-testid="customers-page">
      <Heading>Customers</Heading>
      <Paragraph>
        Orders by customer (user_id from the gateway logs), {tf.label.toLowerCase()} — volume,
        failures, failure rate, and p95 latency per user.
      </Paragraph>
      <QueryState
        isLoading={isLoading}
        error={error}
        records={records}
        emptyMessage="No customers in this window."
      >
        <DataTable data={customers} columns={columns} rowId={(r) => r.user}>
          <DataTable.Pagination defaultPageSize={25} />
        </DataTable>
      </QueryState>
    </Flex>
  );
};
