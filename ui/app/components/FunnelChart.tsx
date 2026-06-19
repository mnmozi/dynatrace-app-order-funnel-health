import React from "react";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Text } from "@dynatrace/strato-components/typography";
import type { FunnelStage, StageKind } from "../utils/funnel";

const colorForKind = (kind: StageKind): string => {
  if (kind === "success") return "#2d7d46";
  if (kind === "fail") return "#c4314b";
  return "#4a5b7a"; // attempted (baseline)
};

export const FunnelChart = ({ stages }: { stages: FunnelStage[] }) => {
  const max = Math.max(1, ...stages.map((s) => s.count));
  return (
    <Flex flexDirection="column" gap={8} data-testid="funnel-chart">
      {stages.map((s) => (
        <Flex key={s.key} flexDirection="column" gap={4}>
          <Text>
            {s.label} — {s.count.toLocaleString()} · {s.pctOfAttempted.toFixed(0)}% of attempted
          </Text>
          <div
            style={{
              width: `${(s.count / max) * 100}%`,
              minWidth: 2,
              height: 16,
              background: colorForKind(s.kind),
              borderRadius: 3,
            }}
          />
        </Flex>
      ))}
    </Flex>
  );
};
