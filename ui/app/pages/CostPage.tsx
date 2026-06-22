import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Heading, Paragraph } from "@dynatrace/strato-components/typography";
import { useDqlQuery } from "../hooks/useDqlQuery";
import { usePreferences } from "../hooks/usePreferences";
import { useTimeframe } from "../timeframe";
import { fmtBytes } from "../components/RemediationLogs";
import {
  ordersQuery,
  orderBizQuery,
  paymentBizQuery,
  investigatedQuery,
  trendQuery,
  topItemsQuery,
  customersQuery,
  flowOutcomesQuery,
  failuresQueueQuery,
  declinesQueueQuery,
  remediationEventsQuery,
  errorReasonsQuery,
} from "../queries/orders";

interface CostInfo {
  bytes: number;
  records: number;
}

const cell: React.CSSProperties = { padding: "6px 8px" };
const cellR: React.CSSProperties = { ...cell, textAlign: "right" };

const Kpi = ({ label, value, accent }: { label: string; value: string; accent?: string }) => (
  <div className="flex-1 min-w-[150px] rounded-lg border border-[#3a4254] px-3.5 py-2.5">
    <div className="text-xs text-[#8a96ab]">{label}</div>
    <div className={`text-[22px] font-semibold ${accent ?? ""}`}>{value}</div>
  </div>
);

const CostRow = ({
  label,
  query,
  dduPerGb,
  onCost,
}: {
  label: string;
  query: string;
  dduPerGb: number;
  onCost: (label: string, info: CostInfo) => void;
}) => {
  const { cost, isLoading } = useDqlQuery(query);
  useEffect(() => {
    onCost(label, { bytes: cost.scannedBytes, records: cost.scannedRecords });
  }, [cost.scannedBytes, cost.scannedRecords, label, onCost]);
  const ddu = (cost.scannedBytes / 1e9) * dduPerGb;
  return (
    <tr style={{ borderBottom: "1px solid #2a3346" }}>
      <td style={{ ...cell, color: "#cdd7ea" }}>{label}</td>
      <td style={{ ...cellR, color: "#8a96ab" }}>{isLoading ? "…" : fmtBytes(cost.scannedBytes)}</td>
      <td style={{ ...cellR, color: "#8a96ab" }}>
        {isLoading ? "…" : cost.scannedRecords.toLocaleString()}
      </td>
      <td style={{ ...cellR, color: "#5edc8a" }}>{isLoading ? "…" : ddu.toFixed(4)}</td>
    </tr>
  );
};

export const CostPage = () => {
  const { tf } = useTimeframe();
  const { prefs, setPref } = usePreferences();
  const dduPerGb = prefs.dduPerGb ?? 0.0035;
  const [costs, setCosts] = useState<Map<string, CostInfo>>(new Map());

  const onCost = useCallback((label: string, info: CostInfo) => {
    setCosts((prev) => {
      const next = new Map(prev);
      next.set(label, info);
      return next;
    });
  }, []);

  const rows = useMemo(
    () => [
      { label: "Orders (gateway logs)", query: ordersQuery(tf.clause) },
      { label: "order.attempt bizevents", query: orderBizQuery(tf.clause) },
      { label: "payment.attempt bizevents", query: paymentBizQuery(tf.clause) },
      { label: "Investigated events", query: investigatedQuery(tf.clause) },
      { label: "Trends timeseries", query: trendQuery(tf.clause, "15m") },
      { label: "Top items (cart expand)", query: topItemsQuery(tf.clause) },
      { label: "Customers", query: customersQuery(tf.clause) },
      { label: "Flow outcomes", query: flowOutcomesQuery(tf.clause) },
      { label: "Failures queue", query: failuresQueueQuery(tf.clause) },
      { label: "Declines queue", query: declinesQueueQuery(tf.clause) },
      { label: "Remediation events", query: remediationEventsQuery(tf.clause) },
      { label: "Error reasons", query: errorReasonsQuery(tf.clause) },
    ],
    [tf.clause],
  );

  const totalBytes = Array.from(costs.values()).reduce((s, c) => s + c.bytes, 0);
  const totalRecords = Array.from(costs.values()).reduce((s, c) => s + c.records, 0);
  const totalDdu = (totalBytes / 1e9) * dduPerGb;

  return (
    <Flex flexDirection="column" padding={32} gap={16} data-testid="cost-page">
      <Heading>Query Cost</Heading>
      <Paragraph>
        What one full load of every view costs against Grail, {tf.label.toLowerCase()}. Grail bills
        queries by <strong>bytes scanned</strong> (read live from each query&apos;s
        <code> metadata.grail</code>); the DDU figure uses your editable rate. Ironically, this page
        runs all of them at once — so it&apos;s the single most expensive tab.
      </Paragraph>

      <Flex flexDirection="row" gap={8} alignItems="center">
        <span style={{ color: "#8a96ab", fontSize: 12 }}>DDU per GB scanned</span>
        <input
          type="number"
          step="0.0001"
          value={dduPerGb}
          onChange={(e) => setPref({ dduPerGb: Number(e.target.value) })}
          style={{
            width: 100,
            background: "#1a2233",
            color: "#cdd7ea",
            border: "1px solid #3a4254",
            borderRadius: 6,
            padding: "4px 8px",
          }}
        />
        <span style={{ color: "#8a96ab", fontSize: 12 }}>
          (estimate — set your tenant&apos;s Grail query rate)
        </span>
      </Flex>

      <div className="flex flex-wrap gap-3">
        <Kpi label="Total scanned / load" value={fmtBytes(totalBytes)} />
        <Kpi label="Total records" value={totalRecords.toLocaleString()} />
        <Kpi label="Est. DDU / load" value={totalDdu.toFixed(4)} accent="text-[#5edc8a]" />
      </div>

      <table
        style={{ width: "100%", maxWidth: 720, borderCollapse: "collapse", fontSize: 13 }}
        data-testid="cost-table"
      >
        <thead>
          <tr style={{ color: "#8a96ab" }}>
            <th style={{ ...cell, textAlign: "left" }}>Query</th>
            <th style={cellR}>Scanned</th>
            <th style={cellR}>Records</th>
            <th style={cellR}>Est. DDU</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <CostRow
              key={r.label}
              label={r.label}
              query={r.query}
              dduPerGb={dduPerGb}
              onCost={onCost}
            />
          ))}
        </tbody>
      </table>
    </Flex>
  );
};
