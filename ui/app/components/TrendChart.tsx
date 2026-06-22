import React from "react";

export interface TrendBucket {
  t: string;
  orders: number;
  revenue: number;
  declined: number;
}

const W = 960;
const H = 300;
const PADX = 48;
const PADT = 16;
const PADB = 40;

const fmtMoney = (n: number): string =>
  n >= 1000 ? `$${(n / 1000).toFixed(1)}k` : `$${n.toFixed(0)}`;
const hhmm = (iso: string): string => (iso.length >= 16 ? iso.slice(11, 16) : iso);

// Revenue per time bucket as bars (green), with the declined share overlaid in
// red at the base of each bar. Custom SVG to match the heatmap/flow style.
export const TrendChart = ({ buckets }: { buckets: TrendBucket[] }) => {
  if (buckets.length === 0) return null;

  const maxRev = Math.max(...buckets.map((b) => b.revenue), 1);
  const n = buckets.length;
  const slot = (W - PADX * 2) / n;
  const barW = Math.max(2, slot * 0.68);
  const chartH = H - PADT - PADB;
  const labelEvery = Math.max(1, Math.ceil(n / 8));

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ maxWidth: W }} data-testid="trend-chart">
      {[0, 0.5, 1].map((g) => {
        const y = PADT + chartH * (1 - g);
        return (
          <g key={g}>
            <line x1={PADX} y1={y} x2={W - PADX} y2={y} stroke="#2a3346" strokeWidth={1} />
            <text x={PADX - 8} y={y + 3} fill="#8a96ab" fontSize={10} textAnchor="end">
              {fmtMoney(maxRev * g)}
            </text>
          </g>
        );
      })}

      {buckets.map((b, i) => {
        const x = PADX + i * slot + (slot - barW) / 2;
        const h = (b.revenue / maxRev) * chartH;
        const y = PADT + chartH - h;
        const declRate = b.orders > 0 ? b.declined / b.orders : 0;
        const declH = h * declRate;
        return (
          <g key={b.t}>
            <title>
              {`${hhmm(b.t)} — ${b.orders} orders · $${b.revenue.toFixed(2)} · ${b.declined} declined`}
            </title>
            <rect x={x} y={y} width={barW} height={Math.max(h, 1)} fill="#2d7d46" rx={1} />
            {declH > 0 && (
              <rect
                x={x}
                y={PADT + chartH - declH}
                width={barW}
                height={declH}
                fill="#c4314b"
                rx={1}
              />
            )}
            {i % labelEvery === 0 && (
              <text
                x={x + barW / 2}
                y={H - PADB + 16}
                fill="#8a96ab"
                fontSize={10}
                textAnchor="middle"
              >
                {hhmm(b.t)}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
};
