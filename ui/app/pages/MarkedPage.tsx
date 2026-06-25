import React, { useMemo } from "react";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Heading, Paragraph } from "@dynatrace/strato-components/typography";
import { DataTable } from "@dynatrace/strato-components-preview/tables";
import { QueryState } from "../components/QueryState";
import { useDqlQuery } from "../hooks/useDqlQuery";
import { annotationsQuery } from "../queries/orders";

interface AnnotationRow {
  timestamp: string;
  eid: string;
  kind: string;
  orderId: number | string | null;
  refId: string | null;
  owner: string | null;
  note: string | null;
  outcome: string | null;
}

const fmtTime = (iso: string): string =>
  iso.length >= 19 ? `${iso.slice(0, 10)} ${iso.slice(11, 19)}` : iso;

const refOf = (r: AnnotationRow): string =>
  r.orderId !== null && r.orderId !== undefined
    ? `#${Math.trunc(Number(r.orderId))}`
    : (r.refId ?? "—");

const actionOf = (r: AnnotationRow): string =>
  r.kind === "resolved" && r.outcome ? `resolved · ${r.outcome}` : r.kind;

const columns = [
  { id: "time", header: "When", accessor: (r: AnnotationRow) => fmtTime(String(r.timestamp)) },
  { id: "ref", header: "Order / Trace", accessor: refOf },
  { id: "action", header: "Action", accessor: actionOf },
  { id: "by", header: "By", accessor: (r: AnnotationRow) => r.owner ?? "—" },
  { id: "note", header: "Comment", accessor: (r: AnnotationRow) => r.note ?? "—" },
];

// Audit of all orders the team marked investigated or commented on (remediation).
// Built entirely from the bizevents the app itself writes — read-back of the
// write-to-Grail actions.
export const MarkedPage = () => {
  const { records, error, isLoading } = useDqlQuery<AnnotationRow>(annotationsQuery());
  const withComments = useMemo(() => records.filter((r) => r.note).length, [records]);

  return (
    <Flex flexDirection="column" padding={32} gap={16} data-testid="marked-page">
      <Heading>Marked &amp; Commented Orders</Heading>
      <Paragraph>
        Every order the team marked investigated or wrote a remediation comment on (last 30 days,
        independent of the timeframe picker). {records.length} action
        {records.length === 1 ? "" : "s"} · {withComments} with a comment.
      </Paragraph>
      <QueryState
        isLoading={isLoading}
        error={error}
        records={records}
        emptyMessage="Nobody has marked or commented on an order yet."
      >
        <DataTable data={records} columns={columns} rowId={(r) => r.eid}>
          <DataTable.Pagination defaultPageSize={25} />
        </DataTable>
      </QueryState>
    </Flex>
  );
};
