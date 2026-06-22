import React, { useMemo } from "react";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Heading, Paragraph } from "@dynatrace/strato-components/typography";
import { QueryState } from "../components/QueryState";
import { useDqlQuery } from "../hooks/useDqlQuery";
import { topItemsQuery } from "../queries/orders";
import { useTimeframe } from "../timeframe";
import { toNum } from "../utils/orders";

interface ItemRow {
  item: string;
  qty: number | string;
  revenue: number | string;
  lines: number | string;
}

export const TopItemsPage = () => {
  const { tf } = useTimeframe();
  const { records, error, isLoading } = useDqlQuery<ItemRow>(topItemsQuery(tf.clause));

  const items = useMemo(
    () =>
      records.map((r) => ({
        item: String(r.item),
        qty: toNum(r.qty) ?? 0,
        revenue: toNum(r.revenue) ?? 0,
      })),
    [records],
  );
  const maxRev = Math.max(...items.map((i) => i.revenue), 1);
  const totalRev = items.reduce((s, i) => s + i.revenue, 0);

  return (
    <Flex flexDirection="column" padding={32} gap={16} data-testid="top-items-page">
      <Heading>Top Items</Heading>
      <Paragraph>
        Best-selling products by revenue ({tf.label.toLowerCase()}), aggregated from every
        order’s cart line items (cart.items_json) expanded and summed server-side in Grail.
      </Paragraph>
      <QueryState
        isLoading={isLoading}
        error={error}
        records={records}
        emptyMessage="No items in this window."
      >
        <Flex flexDirection="column" gap={6}>
          {items.map((it) => (
            <div key={it.item} className="flex items-center gap-3">
              <div className="w-24 shrink-0 text-right text-[#cdd7ea]">{it.item}</div>
              <div className="relative h-6 flex-1 rounded bg-[#1a2233]">
                <div
                  className="absolute inset-y-0 left-0 rounded bg-[#2d7d46]"
                  style={{ width: `${(it.revenue / maxRev) * 100}%` }}
                />
              </div>
              <div className="w-48 shrink-0 text-xs text-[#8a96ab]">
                ${it.revenue.toLocaleString(undefined, { maximumFractionDigits: 0 })} ·{" "}
                {it.qty.toLocaleString()} sold
              </div>
            </div>
          ))}
        </Flex>
        <Paragraph style={{ color: "#8a96ab", fontSize: 12 }}>
          {items.length} distinct items · $
          {totalRev.toLocaleString(undefined, { maximumFractionDigits: 0 })} total line-item
          revenue in window.
        </Paragraph>
      </QueryState>
    </Flex>
  );
};
