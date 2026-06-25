import React, { useMemo, useState } from "react";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Heading, Paragraph, Text } from "@dynatrace/strato-components/typography";
import { DataTable } from "@dynatrace/strato-components-preview/tables";
import { QueryState } from "../components/QueryState";
import { CartItems } from "../components/CartItems";
import { useDqlQuery } from "../hooks/useDqlQuery";
import { annotationsQuery, orderActivityQuery, orderByIdQuery } from "../queries/orders";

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

interface ActivityRow {
  timestamp: string;
  kind: string;
  owner: string | null;
  note: string | null;
  outcome: string | null;
  value: number | string | null;
}

interface OrderByIdRow {
  oid: number | string;
  start: string;
  status: number | string | null;
  payment: string | null;
  itemCount: number | string | null;
  cartId: string | null;
  durationMs: number | string | null;
  user: string | null;
}

const linkBtn =
  "cursor-pointer rounded-md border border-[#3a4254] bg-[#1a2233] px-2.5 py-1.5 text-[#9bb4ff]";

const fmtTime = (iso: string): string =>
  iso.length >= 19 ? `${iso.slice(0, 10)} ${iso.slice(11, 19)}` : iso;

const orderIdOf = (r: { orderId: number | string | null }): number | null =>
  r.orderId !== null && r.orderId !== undefined ? Math.trunc(Number(r.orderId)) : null;

const refOf = (r: AnnotationRow): string => {
  const oid = orderIdOf(r);
  return oid !== null ? `#${oid}` : (r.refId ?? "—");
};

const actionOf = (kind: string, outcome: string | null): string =>
  kind === "resolved" && outcome ? `resolved · ${outcome}` : kind;

const columns = [
  { id: "time", header: "When", accessor: (r: AnnotationRow) => fmtTime(String(r.timestamp)) },
  { id: "ref", header: "Order / Trace", accessor: refOf },
  { id: "action", header: "Action", accessor: (r: AnnotationRow) => actionOf(r.kind, r.outcome) },
  { id: "by", header: "By", accessor: (r: AnnotationRow) => r.owner ?? "—" },
  { id: "note", header: "Comment", accessor: (r: AnnotationRow) => r.note ?? "—" },
];

const Row = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <Flex justifyContent="space-between" gap={16}>
    <Text>{label}</Text>
    {children}
  </Flex>
);

// Reveals the order's gateway record (details) and/or its cart line items, both
// looked up by order id and windowed around the order's OWN timestamp.
const OrderById = ({
  orderId,
  showDetails,
  showItems,
}: {
  orderId: number;
  showDetails: boolean;
  showItems: boolean;
}) => {
  const { records, error, isLoading } = useDqlQuery<OrderByIdRow>(orderByIdQuery(orderId));
  const o = records[0];
  return (
    <QueryState
      isLoading={isLoading}
      error={error}
      records={records}
      emptyMessage="No order record found (looked back 7 days)."
    >
      {o && (
        <Flex flexDirection="column" gap={8}>
          {showDetails && (
            <Flex flexDirection="column" gap={4}>
              <Row label="Status">
                <Text>
                  {o.status ?? "—"} · {o.payment ?? "—"}
                </Text>
              </Row>
              <Row label="Items">
                <Text>{o.itemCount ?? "—"}</Text>
              </Row>
              {o.durationMs !== null && o.durationMs !== undefined && (
                <Row label="Duration">
                  <Text>{o.durationMs} ms</Text>
                </Row>
              )}
              {o.user && (
                <Row label="Customer">
                  <Text>{o.user}</Text>
                </Row>
              )}
              <Row label="Order time">
                <Text>{fmtTime(String(o.start))}</Text>
              </Row>
            </Flex>
          )}
          {showItems &&
            (o.cartId ? (
              <CartItems cartId={String(o.cartId)} around={String(o.start)} />
            ) : (
              <Paragraph style={{ color: "#8a96ab" }}>No cart for this order.</Paragraph>
            ))}
        </Flex>
      )}
    </QueryState>
  );
};

// Detail panel: per-order activity timeline + reveal buttons for order data / items.
const MarkedDetail = ({ row }: { row: AnnotationRow }) => {
  const oid = orderIdOf(row);
  const [showDetails, setShowDetails] = useState(false);
  const [showItems, setShowItems] = useState(false);
  const { records, error, isLoading, cost } = useDqlQuery<ActivityRow>(
    orderActivityQuery(oid, row.refId),
  );
  const value = records.map((r) => r.value).find((v) => v !== null && v !== undefined);

  return (
    <div className="rounded-lg border border-[#3a4254] p-4" data-testid="marked-detail">
      <Flex flexDirection="column" gap={12}>
        <Heading level={4}>{oid !== null ? `Order #${oid}` : (row.refId ?? "—")}</Heading>
        <Flex flexDirection="column" gap={4}>
          <Row label="Latest action">
            <Text>{actionOf(row.kind, row.outcome)}</Text>
          </Row>
          {value !== null && value !== undefined && (
            <Row label="Order value">
              <Text>${Number(value).toFixed(2)}</Text>
            </Row>
          )}
          <Row label="Total actions">
            <Text>{records.length}</Text>
          </Row>
        </Flex>

        {oid !== null ? (
          <Flex flexDirection="row" gap={8}>
            <button type="button" className={linkBtn} onClick={() => setShowDetails((v) => !v)}>
              {showDetails ? "Hide details" : "Order details"}
            </button>
            <button type="button" className={linkBtn} onClick={() => setShowItems((v) => !v)}>
              {showItems ? "Hide items" : "Items"}
            </button>
          </Flex>
        ) : (
          <Paragraph style={{ color: "#8a96ab", fontSize: 12 }}>
            Order details/items are only available for order-id marks (not trace refs).
          </Paragraph>
        )}
        {oid !== null && (showDetails || showItems) && (
          <OrderById orderId={oid} showDetails={showDetails} showItems={showItems} />
        )}

        <Heading level={6}>Activity timeline</Heading>
        <QueryState
          isLoading={isLoading}
          error={error}
          records={records}
          emptyMessage="No activity found for this order."
        >
          <Flex flexDirection="column" gap={6}>
            {records.map((r, i) => (
              <div key={i} style={{ borderLeft: "2px solid #3a4254", paddingLeft: 10 }}>
                <Paragraph>
                  {fmtTime(String(r.timestamp))} — {actionOf(r.kind, r.outcome)}
                  {r.owner ? ` · ${r.owner}` : ""}
                </Paragraph>
                {r.note && (
                  <Paragraph style={{ color: "#cdd7ea", fontStyle: "italic" }}>“{r.note}”</Paragraph>
                )}
              </div>
            ))}
          </Flex>
        </QueryState>

        <Paragraph style={{ color: "#8a96ab", fontSize: 11 }}>
          Grail cost: {cost.scannedBytes.toLocaleString()} B · {cost.scannedRecords.toLocaleString()}{" "}
          records scanned
        </Paragraph>
      </Flex>
    </div>
  );
};

// Audit of all orders the team marked investigated or commented on (remediation).
// Click a row to see that order's activity, and buttons to reveal its data + items.
export const MarkedPage = () => {
  const { records, error, isLoading } = useDqlQuery<AnnotationRow>(annotationsQuery());
  const [selected, setSelected] = useState<AnnotationRow | null>(null);
  const withComments = useMemo(() => records.filter((r) => r.note).length, [records]);

  return (
    <Flex flexDirection="column" padding={32} gap={16} data-testid="marked-page">
      <Heading>Marked &amp; Commented Orders</Heading>
      <Paragraph>
        Every order the team marked investigated or wrote a remediation comment on (last 30 days,
        independent of the timeframe picker). {records.length} action
        {records.length === 1 ? "" : "s"} · {withComments} with a comment. Click a row for the
        order&apos;s activity, details, and items.
      </Paragraph>
      <QueryState
        isLoading={isLoading}
        error={error}
        records={records}
        emptyMessage="Nobody has marked or commented on an order yet."
      >
        <div style={{ display: "flex", gap: 16, alignItems: "flex-start" }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <DataTable
              data={records}
              columns={columns}
              rowId={(r) => r.eid}
              interactiveRows
              onActiveRowChange={(active) => {
                if (active != null) {
                  const r = records.find((x) => x.eid === active);
                  if (r) setSelected(r);
                }
              }}
            >
              <DataTable.Pagination defaultPageSize={25} />
            </DataTable>
          </div>
          <div style={{ flex: "0 0 400px", position: "sticky", top: 16 }}>
            {selected ? (
              <MarkedDetail key={selected.eid} row={selected} />
            ) : (
              <div style={{ border: "1px dashed #3a4254", borderRadius: 8, padding: 16 }}>
                <Paragraph>Select a row to see that order&apos;s full activity.</Paragraph>
              </div>
            )}
          </div>
        </div>
      </QueryState>
    </Flex>
  );
};
