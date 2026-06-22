import React, { useMemo } from "react";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Heading, Paragraph } from "@dynatrace/strato-components/typography";
import { QueryState } from "../components/QueryState";
import { TrendChart, type TrendBucket } from "../components/TrendChart";
import { useDqlQuery } from "../hooks/useDqlQuery";
import { trendQuery } from "../queries/orders";
import { useTimeframe } from "../timeframe";
import { toNum } from "../utils/orders";

// Bucket size per preset so we get a readable number of bars in each window.
const BIN_BY_LABEL: Record<string, string> = {
  "Last 15 minutes": "1m",
  "Last 1 hour": "5m",
  "Last 3 hours": "15m",
  "Last 6 hours": "15m",
  "Last 12 hours": "30m",
  "Last 24 hours": "1h",
};

interface TrendRow {
  t: string;
  orders: number | string;
  revenue: number | string;
  declined: number | string;
}

const Kpi = ({ label, value, accent }: { label: string; value: string; accent?: string }) => (
  <div className="flex-1 min-w-[140px] rounded-lg border border-[#3a4254] px-3.5 py-2.5">
    <div className="text-xs text-[#8a96ab]">{label}</div>
    <div className={`text-[22px] font-semibold ${accent ?? ""}`}>{value}</div>
  </div>
);

export const TrendsPage = () => {
  const { tf } = useTimeframe();
  const bin = BIN_BY_LABEL[tf.label] ?? "15m";
  const { records, error, isLoading } = useDqlQuery<TrendRow>(trendQuery(tf.clause, bin));

  const buckets = useMemo<TrendBucket[]>(
    () =>
      records.map((r) => ({
        t: String(r.t),
        orders: toNum(r.orders) ?? 0,
        revenue: toNum(r.revenue) ?? 0,
        declined: toNum(r.declined) ?? 0,
      })),
    [records],
  );

  const totals = useMemo(
    () =>
      buckets.reduce(
        (a, b) => ({
          orders: a.orders + b.orders,
          revenue: a.revenue + b.revenue,
          declined: a.declined + b.declined,
        }),
        { orders: 0, revenue: 0, declined: 0 },
      ),
    [buckets],
  );

  return (
    <Flex flexDirection="column" padding={32} gap={16} data-testid="trends-page">
      <Heading>Trends</Heading>
      <Paragraph>
        Order volume, revenue, and declines over the full window ({tf.label.toLowerCase()}),
        aggregated server-side in Grail — the whole window, not the 200-row table sample the
        other tabs draw from.
      </Paragraph>
      <QueryState
        isLoading={isLoading}
        error={error}
        records={records}
        emptyMessage="No orders in this window."
      >
        <div className="flex flex-wrap gap-3">
          <Kpi label="Orders (window)" value={totals.orders.toLocaleString()} />
          <Kpi
            label="Revenue (window)"
            value={`$${totals.revenue.toLocaleString(undefined, { maximumFractionDigits: 0 })}`}
            accent="text-[#5edc8a]"
          />
          <Kpi label="Declined" value={totals.declined.toLocaleString()} accent="text-[#c4314b]" />
          <Kpi
            label="Decline rate"
            value={`${totals.orders > 0 ? ((totals.declined / totals.orders) * 100).toFixed(1) : "0.0"}%`}
          />
          <Kpi label="Buckets" value={String(buckets.length)} />
        </div>
        <TrendChart buckets={buckets} />
        <Paragraph style={{ color: "#8a96ab", fontSize: 12 }}>
          Green = revenue per {bin} bucket; the red base = the declined share. Hover a bar for
          exact counts.
        </Paragraph>
      </QueryState>
    </Flex>
  );
};
