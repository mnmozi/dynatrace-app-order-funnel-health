import React, { useMemo, useState } from "react";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Heading, Paragraph } from "@dynatrace/strato-components/typography";
import { useDqlQuery } from "../hooks/useDqlQuery";
import { QueryState } from "../components/QueryState";
import { FunnelChart } from "../components/FunnelChart";
import { StageTable } from "../components/StageTable";
import { StageDrillDown } from "../components/StageDrillDown";
import { funnelQuery } from "../queries/funnel";
import {
  buildFunnel,
  conversionRate,
  EMPTY_FUNNEL_ROW,
  type OrderFunnelRow,
  type FunnelStage,
} from "../utils/funnel";

// The funnel DQL returns a single summarized row.
interface FunnelRecord {
  attempted: number | string;
  created: number | string;
  failed_4xx: number | string;
  failed_5xx: number | string;
}

export const OrderFunnelPage = () => {
  const { records, error, isLoading } = useDqlQuery<FunnelRecord>(funnelQuery());
  const row = useMemo<OrderFunnelRow>(() => {
    const r = records[0];
    if (!r) return EMPTY_FUNNEL_ROW;
    return {
      attempted: Number(r.attempted),
      created: Number(r.created),
      failed_4xx: Number(r.failed_4xx),
      failed_5xx: Number(r.failed_5xx),
    };
  }, [records]);
  const stages = useMemo<FunnelStage[]>(() => buildFunnel(row), [row]);
  const conversion = conversionRate(row);
  const [selected, setSelected] = useState<FunnelStage | null>(null);

  return (
    <Flex flexDirection="column" padding={32} gap={24} data-testid="order-funnel-page">
      <Heading>Order Funnel Health</Heading>
      <Paragraph data-testid="conversion-kpi">
        Order conversion (created / attempted): {conversion.toFixed(1)}% ·{" "}
        {row.attempted.toLocaleString()} attempts
      </Paragraph>
      <QueryState
        isLoading={isLoading}
        error={error}
        records={row.attempted > 0 ? records : []}
        emptyMessage="No order.attempt business events in this timeframe."
      >
        <FunnelChart stages={stages} />
        <StageTable stages={stages} onSelect={setSelected} />
        {selected && <StageDrillDown stage={selected} />}
      </QueryState>
    </Flex>
  );
};
