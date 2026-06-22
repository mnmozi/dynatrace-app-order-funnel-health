import React, { useMemo } from "react";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Heading, Paragraph } from "@dynatrace/strato-components/typography";
import { QueryState } from "../components/QueryState";
import { OrderFlow } from "../components/OrderFlow";
import { useDqlQuery } from "../hooks/useDqlQuery";
import { flowOutcomesQuery, flowPaymentsQuery } from "../queries/orders";
import { useTimeframe } from "../timeframe";
import { toNum } from "../utils/orders";
import type { OrderFlowCounts } from "../utils/flow";

interface OutRow {
  created: number | string;
  failed4xx: number | string;
  failed5xx: number | string;
}
interface PayRow {
  approved: number | string;
  declined: number | string;
}

export const OrderFlowPage = () => {
  const { tf } = useTimeframe();
  const outQ = useDqlQuery<OutRow>(flowOutcomesQuery(tf.clause));
  const payQ = useDqlQuery<PayRow>(flowPaymentsQuery(tf.clause));

  const counts = useMemo<OrderFlowCounts>(() => {
    const o = outQ.records[0];
    const p = payQ.records[0];
    const created = toNum(o?.created) ?? 0;
    const failed4xx = toNum(o?.failed4xx) ?? 0;
    const failed5xx = toNum(o?.failed5xx) ?? 0;
    const approved = toNum(p?.approved) ?? 0;
    const declined = toNum(p?.declined) ?? 0;
    return {
      attempted: created + failed4xx + failed5xx,
      created,
      failed4xx,
      failed5xx,
      pending: 0,
      approved,
      declined,
      paymentOther: Math.max(0, created - approved - declined),
    };
  }, [outQ.records, payQ.records]);

  return (
    <Flex flexDirection="column" padding={32} gap={16} data-testid="order-flow-page">
      <Heading>Order Flow</Heading>
      <Paragraph>
        How orders flow from attempt → outcome → payment ({tf.label.toLowerCase()}), aggregated
        server-side over the whole window (not the 200-row sample). Band width is proportional to
        volume.
      </Paragraph>
      <QueryState
        isLoading={outQ.isLoading || payQ.isLoading}
        error={outQ.error ?? payQ.error}
        records={outQ.records}
        emptyMessage="No orders in this window."
      >
        <OrderFlow counts={counts} />
      </QueryState>
    </Flex>
  );
};
