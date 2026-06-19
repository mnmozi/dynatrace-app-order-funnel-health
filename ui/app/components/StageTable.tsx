import React from "react";
import { DataTable } from "@dynatrace/strato-components-preview/tables";
import type { FunnelStage } from "../utils/funnel";

const columns = [
  { id: "label", header: "Stage", accessor: "label" as keyof FunnelStage },
  { id: "key", header: "Route", accessor: "key" as keyof FunnelStage },
  { id: "attempts", header: "Attempts", accessor: "attempts" as keyof FunnelStage },
  { id: "failures", header: "404s", accessor: "failures" as keyof FunnelStage },
  {
    id: "successRate",
    header: "Success %",
    accessor: (row: FunnelStage) => `${row.successRate.toFixed(0)}%`,
  },
];

export const StageTable = ({
  stages,
  onSelect,
}: {
  stages: FunnelStage[];
  onSelect?: (stage: FunnelStage) => void;
}) => (
  <div data-testid="stage-table">
    <DataTable
      data={stages}
      columns={columns}
      rowId={(row) => row.key}
      interactiveRows={!!onSelect}
      onActiveRowChange={
        onSelect
          ? (activeRow) => {
              if (activeRow != null) {
                const stage = stages.find((s) => s.key === activeRow);
                if (stage) onSelect(stage);
              }
            }
          : undefined
      }
    />
  </div>
);
