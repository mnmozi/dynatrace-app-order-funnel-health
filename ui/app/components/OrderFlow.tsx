import React from "react";
import type { OrderFlowCounts } from "../utils/flow";

const COLORS = {
  attempted: "#4a5b7a",
  created: "#2d7d46",
  failed4xx: "#b65c00",
  failed5xx: "#c4314b",
  approved: "#2d7d46",
  declined: "#c4314b",
};

const W = 960;
const H = 380;
const PAD_T = 34;
const PAD_B = 20;
const NW = 18; // node bar width
const xA = 40;
const xB = 380;
const xC = 720;

interface Node {
  key: string;
  label: string;
  count: number;
  color: string;
  y: number;
  h: number;
}

const pct = (n: number, d: number): string => (d > 0 ? `${((n / d) * 100).toFixed(1)}%` : "0%");

// A smooth sankey ribbon from a source slice [s0,s1] at x0 to a dest slice
// [d0,d1] at x1, drawn with cubic beziers so it tapers between the two heights.
const ribbon = (
  x0: number,
  x1: number,
  s0: number,
  s1: number,
  d0: number,
  d1: number,
  color: string,
  key: string,
) => {
  const mx = (x0 + x1) / 2;
  const d = `M ${x0},${s0} C ${mx},${s0} ${mx},${d0} ${x1},${d0} L ${x1},${d1} C ${mx},${d1} ${mx},${s1} ${x0},${s1} Z`;
  return <path key={key} d={d} fill={color} opacity={0.2} />;
};

// Three-stage funnel: Attempted → Outcome → Payment (of created), as a sankey
// with proportional node bars and tapering ribbons. Counts are true-window.
export const OrderFlow = ({ counts: f }: { counts: OrderFlowCounts }) => {
  const maxH = H - PAD_T - PAD_B;
  const scale = maxH / Math.max(f.attempted, 1);

  const aNode = { y: PAD_T, h: f.attempted * scale };

  const bSegs = [
    { key: "created", label: "Created 201", count: f.created, color: COLORS.created },
    { key: "f4", label: "Failed 4xx", count: f.failed4xx, color: COLORS.failed4xx },
    { key: "f5", label: "Failed 5xx", count: f.failed5xx, color: COLORS.failed5xx },
  ].filter((s) => s.count > 0);
  let by = PAD_T;
  const bNodes: Node[] = bSegs.map((s) => {
    const h = s.count * scale;
    const n = { ...s, y: by, h };
    by += h;
    return n;
  });

  const createdNode = bNodes.find((n) => n.key === "created");
  const cTop = createdNode ? createdNode.y : PAD_T;
  const cSegs = [
    { key: "approved", label: "Approved", count: f.approved, color: COLORS.approved },
    { key: "declined", label: "Declined", count: f.declined, color: COLORS.declined },
  ].filter((s) => s.count > 0);
  let cy = cTop;
  const cNodes: Node[] = cSegs.map((s) => {
    const h = s.count * scale;
    const n = { ...s, y: cy, h };
    cy += h;
    return n;
  });

  let aCursor = PAD_T;
  const abRibbons = bNodes.map((n) => {
    const s0 = aCursor;
    const s1 = aCursor + n.h;
    aCursor = s1;
    return ribbon(xA + NW, xB, s0, s1, n.y, n.y + n.h, n.color, `ab-${n.key}`);
  });

  let cCursor = cTop;
  const bcRibbons = cNodes.map((n) => {
    const s0 = cCursor;
    const s1 = cCursor + n.h;
    cCursor = s1;
    return ribbon(xB + NW, xC, s0, s1, n.y, n.y + n.h, n.color, `bc-${n.key}`);
  });

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ maxWidth: W }} data-testid="order-flow">
      {abRibbons}
      {bcRibbons}

      <text x={xA} y={PAD_T - 12} fontSize={12} fill="#cdd7ea">
        Attempted · {f.attempted.toLocaleString()}
      </text>
      <rect x={xA} y={aNode.y} width={NW} height={Math.max(aNode.h, 1)} fill={COLORS.attempted} rx={2} />

      <text x={xB} y={PAD_T - 12} fontSize={12} fill="#8a96ab">
        Outcome
      </text>
      {bNodes.map((n) => (
        <g key={`b-${n.key}`}>
          <rect x={xB} y={n.y} width={NW} height={Math.max(n.h, 1)} fill={n.color} rx={2} />
          <text x={xB + NW + 8} y={n.y + n.h / 2 + 4} fontSize={11} fill="#cdd7ea">
            {n.label} · {n.count.toLocaleString()} ({pct(n.count, f.attempted)})
          </text>
        </g>
      ))}

      <text x={xC} y={PAD_T - 12} fontSize={12} fill="#8a96ab">
        Payment (of created)
      </text>
      {cNodes.map((n) => (
        <g key={`c-${n.key}`}>
          <rect x={xC} y={n.y} width={NW} height={Math.max(n.h, 1)} fill={n.color} rx={2} />
          <text x={xC + NW + 8} y={n.y + n.h / 2 + 4} fontSize={11} fill="#cdd7ea">
            {n.label} · {n.count.toLocaleString()} ({pct(n.count, f.created)})
          </text>
        </g>
      ))}
    </svg>
  );
};
