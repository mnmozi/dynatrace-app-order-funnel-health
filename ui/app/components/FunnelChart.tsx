import React from "react";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Text } from "@dynatrace/strato-components/typography";
import type { FunnelStage } from "../utils/funnel";

export const FunnelChart = ({ stages }: { stages: FunnelStage[] }) => {
  const max = Math.max(1, ...stages.map((s) => s.attempts));
  return (
    <Flex flexDirection="column" gap={8} data-testid="funnel-chart">
      {stages.map((s) => (
        <Flex key={s.key} flexDirection="column" gap={4}>
          <Text>
            {s.label} — {s.attempts.toLocaleString()} attempts · {s.successRate.toFixed(0)}%
          </Text>
          <div
            style={{
              width: `${(s.attempts / max) * 100}%`,
              minWidth: 2,
              height: 16,
              background: s.successRate > 0 ? "#2d7d46" : "#c4314b",
              borderRadius: 3,
            }}
          />
        </Flex>
      ))}
    </Flex>
  );
};
