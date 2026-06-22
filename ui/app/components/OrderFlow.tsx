import React from "react";
import type { OrderFlowCounts } from "../utils/flow";

interface Seg {
  key: string;
  label: string;
  count: number;
  color: string;
}

const pct = (n: number, d: number): string => (d > 0 ? `${((n / d) * 100).toFixed(1)}%` : "0%");

// One funnel stage: a full-width bar whose colored segments are sized by each
// count relative to `total` (= attempted), so later stages visibly narrow.
// Trailing empty space shows the drop-off. Legend underneath spells out counts.
const Stage = ({
  title,
  note,
  segs,
  total,
}: {
  title: string;
  note?: string;
  segs: Seg[];
  total: number;
}) => {
  const shown = segs.filter((s) => s.count > 0);
  const sum = shown.reduce((a, s) => a + s.count, 0);
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between">
        <span className="text-sm font-medium text-[#cdd7ea]">{title}</span>
        {note && <span className="text-xs text-[#8a96ab]">{note}</span>}
      </div>
      <div className="flex h-10 w-full gap-1">
        {shown.map((s) => (
          <div
            key={s.key}
            title={`${s.label}: ${s.count.toLocaleString()} (${pct(s.count, total)})`}
            className="flex items-center overflow-hidden whitespace-nowrap rounded px-2 text-xs text-white"
            style={{ width: `${(s.count / total) * 100}%`, background: s.color, minWidth: 3 }}
          >
            {s.count / total > 0.08 ? `${s.label} · ${s.count.toLocaleString()}` : ""}
          </div>
        ))}
        {sum < total && <div style={{ width: `${((total - sum) / total) * 100}%` }} />}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#8a96ab]">
        {shown.map((s) => (
          <span key={s.key}>
            <span style={{ color: s.color }}>■</span> {s.label} · {s.count.toLocaleString()} (
            {pct(s.count, total)})
          </span>
        ))}
      </div>
    </div>
  );
};

// Three-stage funnel: Attempted → Outcome → Payment (of created). All bars are
// scaled to "attempted", so the funnel narrows as orders drop off.
export const OrderFlow = ({ counts: f }: { counts: OrderFlowCounts }) => (
  <div className="flex max-w-[940px] flex-col gap-5" data-testid="order-flow">
    <Stage
      title={`Attempted · ${f.attempted.toLocaleString()}`}
      segs={[{ key: "att", label: "Attempted", count: f.attempted, color: "#4a5b7a" }]}
      total={f.attempted}
    />
    <Stage
      title="Outcome"
      note="% of attempted"
      segs={[
        { key: "created", label: "Created 201", count: f.created, color: "#2d7d46" },
        { key: "f4", label: "Failed 4xx", count: f.failed4xx, color: "#b65c00" },
        { key: "f5", label: "Failed 5xx", count: f.failed5xx, color: "#c4314b" },
      ]}
      total={f.attempted}
    />
    <Stage
      title="Payment"
      note="of created orders · width = % of attempted"
      segs={[
        { key: "approved", label: "Approved", count: f.approved, color: "#2d7d46" },
        { key: "declined", label: "Declined", count: f.declined, color: "#c4314b" },
      ]}
      total={f.attempted}
    />
  </div>
);
