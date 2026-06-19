import React from "react";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Heading, Paragraph } from "@dynatrace/strato-components/typography";
import { useDqlQuery } from "../hooks/useDqlQuery";
import { QueryState } from "./QueryState";
import { stageEventsQuery } from "../queries/stageEvents";
import type { FunnelStage } from "../utils/funnel";

interface EventRecord {
  timestamp: string;
  "http.status_code": number | string;
}

export const StageDrillDown = ({ stage }: { stage: FunnelStage }) => {
  const { records, error, isLoading } = useDqlQuery<EventRecord>(
    stageEventsQuery(stage.key),
  );
  return (
    <Flex flexDirection="column" gap={8} data-testid="stage-drilldown">
      <Heading level={4}>
        Recent order attempts — {stage.label}
      </Heading>
      <QueryState
        isLoading={isLoading}
        error={error}
        records={records}
        emptyMessage="No matching order attempts in this timeframe."
      >
        <Flex flexDirection="column" gap={4}>
          {records.map((r, i) => (
            <Paragraph key={i}>
              {String(r.timestamp)} — HTTP {String(r["http.status_code"])}
            </Paragraph>
          ))}
        </Flex>
      </QueryState>
    </Flex>
  );
};
