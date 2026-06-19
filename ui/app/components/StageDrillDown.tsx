import React from "react";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Heading, Paragraph } from "@dynatrace/strato-components/typography";
import { useDqlQuery } from "../hooks/useDqlQuery";
import { QueryState } from "./QueryState";
import { stageFailuresQuery } from "../queries/stageFailures";
import type { FunnelStage } from "../utils/funnel";

interface FailureRecord {
  timestamp: string;
  content: string;
}

export const StageDrillDown = ({ stage }: { stage: FunnelStage }) => {
  const { records, error, isLoading } = useDqlQuery<FailureRecord>(
    stageFailuresQuery(stage.key),
  );
  return (
    <Flex flexDirection="column" gap={8} data-testid="stage-drilldown">
      <Heading level={4}>
        Recent failures — {stage.label} ({stage.key})
      </Heading>
      <QueryState
        isLoading={isLoading}
        error={error}
        records={records}
        emptyMessage="No recent failures."
      >
        <Flex flexDirection="column" gap={4}>
          {records.map((r, i) => (
            <Paragraph key={i}>
              {String(r.timestamp)} — {String(r.content)}
            </Paragraph>
          ))}
        </Flex>
      </QueryState>
    </Flex>
  );
};
