import React from "react";
import { orderFlow } from "../utils/flow";
import type { OrderRecord } from "../utils/orders";

const C = {
  attempted: "#4a5b7a",
  created: "#2d7d46",
  failed4xx: "#b65c00",
  failed5xx: "#c4314b",
  pending: "#5a6b87",
  approved: "#2d7d46",
  declined: "#c4314b",
  paymentOther: "#5a6b87",
};

interface Seg {
  key: string;
  label: string;
  count: number;
  color: string;
}
interface Laid extends Seg {
  y: number;
  h: number;
}

const W = 940;
const H = 360;
const TOP = 28;
const COL_W = 110;
const AX = 20;
const BX = 290;
const CX = 560;

export const OrderFlow = ({ orders }: { orders: OrderRecord[] }) => {
  const f = orderFlow(orders);
  const unit = (H - TOP - 40) / Math.max(f.attempted, 1);
  const pct = (n: number, d: number) => (d > 0 ? `${((n / d) * 100).toFixed(0)}%` : "0%");

  const lay = (segs: Seg[]): Laid[] => {
    let y = TOP;
    return segs
      .filter((s) => s.count > 0)
      .map((s) => {
        const h = s.count * unit;
        const out = { ...s, y, h };
        y += h;
        return out;
      });
  };

  const bLayout = lay([
    { key: "created", label: "Created 201", count: f.created, color: C.created },
    { key: "f4", label: "Failed 4xx", count: f.failed4xx, color: C.failed4xx },
    { key: "f5", label: "Failed 5xx", count: f.failed5xx, color: C.failed5xx },
    { key: "pending", label: "Pending", count: f.pending, color: C.pending },
  ]);

  // Payment segments flow out of the "Created" block, so they start at TOP too.
  const cLayout = lay([
    { key: "approved", label: "Approved", count: f.approved, color: C.approved },
    { key: "declined", label: "Declined", count: f.declined, color: C.declined },
    { key: "pother", label: "No payment", count: f.paymentOther, color: C.paymentOther },
  ]);

  const band = (x1: number, x2: number, s: Laid, k: string) => (
    <polygon
      key={k}
      points={`${x1},${s.y} ${x2},${s.y} ${x2},${s.y + s.h} ${x1},${s.y + s.h}`}
      fill={s.color}
      opacity={0.16}
    />
  );

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" data-testid="order-flow" style={{ maxWidth: W }}>
      {bLayout.map((s) => band(AX + COL_W, BX, s, `ab-${s.key}`))}
      {cLayout.map((s) => band(BX + COL_W, CX, s, `bc-${s.key}`))}

      <rect x={AX} y={TOP} width={COL_W} height={Math.max(f.attempted * unit, 1)} fill={C.attempted} rx={3} />
      <text x={AX + COL_W / 2} y={TOP - 10} fill="#cdd7ea" fontSize={12} textAnchor="middle">
        Attempted {f.attempted}
      </text>

      {bLayout.map((s) => (
        <g key={`b-${s.key}`}>
          <rect x={BX} y={s.y} width={COL_W} height={Math.max(s.h, 1)} fill={s.color} rx={3} />
          <text x={BX + COL_W + 8} y={s.y + s.h / 2 + 4} fill="#cdd7ea" fontSize={11}>
            {s.label} · {s.count} ({pct(s.count, f.attempted)})
          </text>
        </g>
      ))}

      {cLayout.map((s) => (
        <g key={`c-${s.key}`}>
          <rect x={CX} y={s.y} width={COL_W} height={Math.max(s.h, 1)} fill={s.color} rx={3} />
          <text x={CX + COL_W + 8} y={s.y + s.h / 2 + 4} fill="#cdd7ea" fontSize={11}>
            {s.label} · {s.count} ({pct(s.count, f.created)})
          </text>
        </g>
      ))}

      <text x={BX + COL_W / 2} y={H - 6} fill="#8a96ab" fontSize={11} textAnchor="middle">
        Outcome
      </text>
      <text x={CX + COL_W / 2} y={H - 6} fill="#8a96ab" fontSize={11} textAnchor="middle">
        Payment (of created)
      </text>
    </svg>
  );
};
