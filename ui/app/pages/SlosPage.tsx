import React, { useMemo } from "react";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Heading, Paragraph, Text } from "@dynatrace/strato-components/typography";
import { useDqlQuery } from "../hooks/useDqlQuery";
import { QueryState } from "../components/QueryState";
import {
  orderSuccessSliQuery,
  orderLatencySliQuery,
  SUCCESS_TARGET_PCT,
  LATENCY_TARGET_MS,
  SLO_WINDOW_HOURS,
} from "../queries/slos";
import { successRateSlo, latencySlo } from "../utils/slos";

interface SuccessRow {
  total: number | string;
  good: number | string;
}
interface LatencyRow {
  p95ms: number | string;
}

const statusLabel = (met: boolean) => (met ? "✓ Met" : "✖ Breached");
const statusColor = (met: boolean) => (met ? "#2d7d46" : "#c4314b");

export const SlosPage = () => {
  const successQ = useDqlQuery<SuccessRow>(orderSuccessSliQuery());
  const latencyQ = useDqlQuery<LatencyRow>(orderLatencySliQuery());

  const success = useMemo(() => {
    const r = successQ.records[0];
    return r ? successRateSlo(Number(r.good), Number(r.total), SUCCESS_TARGET_PCT) : null;
  }, [successQ.records]);
  const latency = useMemo(() => {
    const r = latencyQ.records[0];
    return r ? latencySlo(Number(r.p95ms), LATENCY_TARGET_MS) : null;
  }, [latencyQ.records]);

  return (
    <Flex flexDirection="column" padding={32} gap={24} data-testid="slos-page">
      <Heading>SLOs</Heading>
      <Paragraph>Evaluated over the last {SLO_WINDOW_HOURS}h.</Paragraph>

      <Flex flexDirection="column" gap={8}>
        <Heading level={3}>Order success rate</Heading>
        <QueryState
          isLoading={successQ.isLoading}
          error={successQ.error}
          records={successQ.records}
          emptyMessage="No order events in this window."
        >
          {success && (
            <Flex flexDirection="column" gap={4} data-testid="slo-success">
              <Text>
                Attainment: {success.attainment.toFixed(2)}% (target ≥ {SUCCESS_TARGET_PCT}
                %)
              </Text>
              <Text>Error budget remaining: {success.budgetRemainingPct.toFixed(0)}%</Text>
              <Text style={{ color: statusColor(success.met) }}>
                {statusLabel(success.met)}
              </Text>
            </Flex>
          )}
        </QueryState>
      </Flex>

      <Flex flexDirection="column" gap={8}>
        <Heading level={3}>Order latency p95</Heading>
        <QueryState
          isLoading={latencyQ.isLoading}
          error={latencyQ.error}
          records={latencyQ.records}
          emptyMessage="No latency data in this window."
        >
          {latency && (
            <Flex flexDirection="column" gap={4} data-testid="slo-latency">
              <Text>
                p95: {latency.p95Ms.toFixed(0)} ms (target &lt; {LATENCY_TARGET_MS} ms)
              </Text>
              <Text style={{ color: statusColor(latency.met) }}>
                {statusLabel(latency.met)}
              </Text>
            </Flex>
          )}
        </QueryState>
      </Flex>
    </Flex>
  );
};
