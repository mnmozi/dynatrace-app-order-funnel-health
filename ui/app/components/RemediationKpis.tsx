import React from "react";
import { remediationKpis, type QueueItem, type SlaTarget } from "../utils/remediation";

const Card = ({ label, value, accent }: { label: string; value: string; accent?: string }) => (
  <div className="flex-1 min-w-[150px] rounded-lg border border-[#3a4254] px-3.5 py-2.5">
    <div className="text-xs text-[#8a96ab]">{label}</div>
    <div className={`text-[22px] font-semibold ${accent ?? ""}`}>{value}</div>
  </div>
);

const fmtAge = (ms: number): string => {
  if (ms <= 0) return "—";
  const min = Math.floor(ms / 60000);
  if (min < 60) return `${min}m`;
  return `${Math.floor(min / 60)}h ${min % 60}m`;
};

export const RemediationKpis = ({ items, target }: { items: QueueItem[]; target: SlaTarget }) => {
  const k = remediationKpis(items, target, Date.now());
  return (
    <div className="flex flex-wrap gap-3" data-testid="remediation-kpis">
      <Card
        label={`Resolve SLA (${target.pct}% < ${target.windowMin}m)`}
        value={`${k.slaPct.toFixed(0)}%`}
        accent={k.slaMet ? "text-[#2d7d46]" : "text-[#c4314b]"}
      />
      <Card label="Backlog (open)" value={String(k.backlogOpen)} />
      <Card label="Oldest open" value={fmtAge(k.oldestAgeMs)} />
      <Card
        label="Recovered $"
        value={`$${k.recoveredValue.toLocaleString(undefined, { maximumFractionDigits: 0 })}`}
        accent="text-[#5edc8a]"
      />
      <Card
        label="At-risk $"
        value={`$${k.atRiskValue.toLocaleString(undefined, { maximumFractionDigits: 0 })}`}
      />
    </div>
  );
};
