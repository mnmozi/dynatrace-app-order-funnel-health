import React from "react";
import { buildGantt, type RawSpan } from "../utils/spans";

const COLORS = ["#5b8def", "#2d7d46", "#b65c00", "#8a5cf0", "#3aa6a6", "#5a6b87", "#c98a2b"];

const colorFor = (svc: string): string => {
  let h = 0;
  for (let i = 0; i < svc.length; i += 1) h = (h * 31 + svc.charCodeAt(i)) >>> 0;
  return COLORS[h % COLORS.length];
};

const fmtMs = (ms: number): string =>
  ms >= 1000 ? `${(ms / 1000).toFixed(2)}s` : `${ms.toFixed(ms < 10 ? 1 : 0)}ms`;

// Waterfall: one row per span, indented by hierarchy depth, bar positioned by
// start offset and sized by duration over the trace's total span.
export const SpanGantt = ({ spans }: { spans: RawSpan[] }) => {
  const { rows, totalMs } = buildGantt(spans);
  if (rows.length === 0) return null;
  return (
    <div className="flex flex-col gap-1" data-testid="span-gantt">
      <div className="flex items-center justify-between text-xs text-[#8a96ab]">
        <span>{rows.length} spans</span>
        <span>total {fmtMs(totalMs)}</span>
      </div>
      {rows.map((r) => {
        const left = (r.offsetMs / totalMs) * 100;
        const width = Math.max(0.4, (r.durMs / totalMs) * 100);
        const color = r.failed ? "#c4314b" : colorFor(r.svc);
        return (
          <div key={r.sid} className="flex items-center gap-2 text-xs">
            <div
              className="w-64 shrink-0 truncate"
              style={{ paddingLeft: r.depth * 12, color: "#cdd7ea" }}
              title={`${r.svc} · ${r.name}`}
            >
              <span style={{ color: "#8a96ab" }}>{r.svc}</span> {r.name}
            </div>
            <div className="relative h-4 flex-1 rounded bg-[#1a2233]">
              <div
                className="absolute top-0 h-4 rounded"
                style={{ left: `${left}%`, width: `${width}%`, background: color }}
                title={`${r.name} · ${fmtMs(r.durMs)}`}
              />
            </div>
            <div className="w-16 shrink-0 text-right text-[#8a96ab]">{fmtMs(r.durMs)}</div>
          </div>
        );
      })}
    </div>
  );
};
