import React from "react";
import { DataTable } from "@dynatrace/strato-components-preview/tables";
import type { FunnelStage } from "../utils/funnel";

const columns = [
  { id: "label", header: "Stage", accessor: "label" as keyof FunnelStage },
  { id: "count", header: "Count", accessor: "count" as keyof FunnelStage },
  {
    id: "pctOfAttempted",
    header: "% of attempted",
    accessor: (row: FunnelStage) => `${row.pctOfAttempted.toFixed(1)}%`,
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
