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
  overallConversion,
  type FunnelRouteRow,
  type FunnelStage,
} from "../utils/funnel";

interface FunnelRecord {
  route: string;
  attempts: number;
  failures: number;
}

export const OrderFunnelPage = () => {
  const { records, error, isLoading } = useDqlQuery<FunnelRecord>(funnelQuery());
  const stages = useMemo(() => {
    const rows: FunnelRouteRow[] = records.map((r) => ({
      route: String(r.route),
      attempts: Number(r.attempts),
      failures: Number(r.failures),
    }));
    return buildFunnel(rows);
  }, [records]);
  const conversion = overallConversion(stages);
  const [selected, setSelected] = useState<FunnelStage | null>(null);

  return (
    <Flex flexDirection="column" padding={32} gap={24} data-testid="order-funnel-page">
      <Heading>Order Funnel Health</Heading>
      <Paragraph data-testid="conversion-kpi">
        Checkout conversion: {conversion.toFixed(1)}%
      </Paragraph>
      <QueryState
        isLoading={isLoading}
        error={error}
        records={records}
        emptyMessage="No api-gateway traffic in this timeframe."
      >
        <FunnelChart stages={stages} />
        <StageTable stages={stages} onSelect={setSelected} />
        {selected && <StageDrillDown stage={selected} />}
      </QueryState>
    </Flex>
  );
};
